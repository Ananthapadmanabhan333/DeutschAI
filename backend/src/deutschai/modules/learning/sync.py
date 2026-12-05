"""Applying learning events made offline (ADR-014, docs/OFFLINE.md).

Devices queue events while offline and upload them in batches. Each event is applied once,
in the order it happened, through the same services as online learning, so the server's
scoring stays the one that counts: the device's offline feedback is a preview. Uploading an
event again returns its stored outcome.

Event types (version 1), with their payloads:

- ``exercise.submitted``: {exercise_id, responses: [{question_id, response}]}: an exercise
  answered offline, scored now as one attempt;
- ``lesson.completed``: {lesson_id}: completed once its exercises are passed;
- ``review.answered``: {card_id, rating?, article?}: a vocabulary review, scheduled from the
  time it happened.
"""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.models import Article
from deutschai.modules.learning.models import Rating, SyncEvent
from deutschai.modules.learning.repository import LearningRepository
from deutschai.modules.learning.review import ReviewRepository
from deutschai.modules.learning.schemas import ResponseIn
from deutschai.modules.learning.service import LearningService
from deutschai.platform.errors import AppError

MAX_BATCH = 100


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ExerciseSubmitted(_Strict):
    exercise_id: uuid.UUID
    responses: list[ResponseIn] = Field(max_length=200)


class LessonCompleted(_Strict):
    lesson_id: uuid.UUID


class ReviewAnswered(_Strict):
    card_id: uuid.UUID
    rating: Rating | None = None
    article: Article | None = None


PAYLOADS: dict[str, type[BaseModel]] = {
    "exercise.submitted": ExerciseSubmitted,
    "lesson.completed": LessonCompleted,
    "review.answered": ReviewAnswered,
}
EventType = Literal["exercise.submitted", "lesson.completed", "review.answered"]


class EventIn(_Strict):
    id: uuid.UUID
    type: EventType
    occurred_at: datetime
    payload: dict[str, Any]


class EventsIn(_Strict):
    events: Annotated[list[EventIn], Field(min_length=1, max_length=MAX_BATCH)]


class EventOutcome(BaseModel):
    id: uuid.UUID
    status: Literal["applied", "skipped", "rejected"]
    # For exercises, the server's score: {"attempt_id", "score_percent", "passed"};
    # for reviews, the card's next due time; for rejections and skips, a code and a reason.
    result: dict[str, Any]


class EventsOut(BaseModel):
    outcomes: list[EventOutcome]
    synced_at: datetime


# Codes that mean "nothing to do": the event's effect is already there or no longer applies.
SKIP_CODES = {"card_not_due"}


class SyncService:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID, now: datetime | None = None):
        self.session = session
        self.user_id = user_id
        self.now = now or datetime.now(UTC)

    async def apply(self, batch: EventsIn) -> EventsOut:
        ids = [e.id for e in batch.events]
        known = {
            row.id: row
            for row in (
                await self.session.scalars(select(SyncEvent).where(SyncEvent.id.in_(ids)))
            ).all()
        }
        outcomes: dict[uuid.UUID, EventOutcome] = {}
        for event in sorted(batch.events, key=lambda e: (e.occurred_at, str(e.id))):
            if event.id in outcomes:
                continue  # the same event twice in one batch
            stored = known.get(event.id)
            if stored is not None:
                if stored.user_id != self.user_id:
                    outcome = EventOutcome(
                        id=event.id,
                        status="rejected",
                        result={"code": "event_id_taken", "detail": "Use a new event id."},
                    )
                else:
                    outcome = EventOutcome.model_validate(
                        {"id": event.id, "status": stored.status, "result": stored.result}
                    )
                outcomes[event.id] = outcome
                continue
            outcome = await self._apply_one(event)
            self.session.add(
                SyncEvent(
                    id=event.id,
                    user_id=self.user_id,
                    type=event.type,
                    occurred_at=min(event.occurred_at, self.now),
                    status=outcome.status,
                    result=outcome.result,
                )
            )
            await self.session.commit()
            outcomes[event.id] = outcome
        return EventsOut(outcomes=[outcomes[i] for i in ids if i in outcomes], synced_at=self.now)

    async def _apply_one(self, event: EventIn) -> EventOutcome:
        occurred = min(event.occurred_at, self.now)
        try:
            payload = TypeAdapter(PAYLOADS[event.type]).validate_python(event.payload)
        except ValidationError as exc:
            return EventOutcome(
                id=event.id,
                status="rejected",
                result={"code": "invalid_payload", "detail": str(exc.errors()[0]["msg"])},
            )
        savepoint = await self.session.begin_nested()
        try:
            result = await self._dispatch(payload, occurred)
        except AppError as exc:
            await savepoint.rollback()
            status: Literal["skipped", "rejected"] = (
                "skipped" if exc.code in SKIP_CODES else "rejected"
            )
            return EventOutcome(
                id=event.id, status=status, result={"code": exc.code, "detail": exc.title}
            )
        await savepoint.commit()
        return EventOutcome(id=event.id, status="applied", result=result)

    async def _dispatch(self, payload: BaseModel, occurred: datetime) -> dict[str, Any]:
        if isinstance(payload, ExerciseSubmitted):
            repo = LearningRepository(self.session, self.user_id)
            service = LearningService(repo)
            attempt, created = await service.start_attempt(payload.exercise_id, None)
            responses = payload.responses
            if not created:
                # An attempt started online is finished with the device's other answers; the
                # answers already given online stand.
                answered = {r.question_id for r in await repo.responses(attempt.id)}
                responses = [r for r in responses if r.question_id not in answered]
            out = await service.submit(attempt.id, responses, at=occurred)
            return {
                "attempt_id": str(out.id),
                "score_percent": float(out.score_percent)
                if out.score_percent is not None
                else None,
                "passed": out.passed,
            }
        if isinstance(payload, LessonCompleted):
            service = LearningService(LearningRepository(self.session, self.user_id))
            done = await service.complete_lesson(payload.lesson_id, at=occurred)
            return {"status": done.progress.status, "review_cards_added": done.review_cards_added}
        assert isinstance(payload, ReviewAnswered)  # noqa: S101 (the three payload types)
        card = await ReviewRepository(self.session, self.user_id).answer(
            payload.card_id,
            payload.rating,
            payload.article.value if payload.article else None,
            now=occurred,
        )
        return {"due_at": card.card.due_at.isoformat(), "rating": card.rating}
