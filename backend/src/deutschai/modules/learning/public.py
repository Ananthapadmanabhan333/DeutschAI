"""What other modules may use from the learning module (ADR-001)."""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.public import exercise_for_attempt, published_word_ids
from deutschai.modules.learning.models import (
    AttemptStatus,
    ExerciseAttempt,
    LearnerMistake,
    LessonProgress,
    ProgressStatus,
    QuestionResponse,
    Rating,
    ReviewCard,
    ReviewLog,
)
from deutschai.modules.learning.review import HistoryRepository, ReviewRepository
from deutschai.modules.learning.schemas import ReviewStats

__all__ = [
    "AnswerEvidence",
    "CardEvidence",
    "ReviewStats",
    "answer_evidence",
    "card_evidence",
    "completed_lessons",
    "due_card_counts",
    "graded_question_texts",
    "review_stats",
    "streak_days",
    "submitted_exercise_ids",
    "unresolved_mistake_categories",
]


async def graded_question_texts(
    session: AsyncSession, user_id: uuid.UUID, *, started_since: datetime
) -> list[tuple[str, ...]]:
    """The learner-visible content of every question in the learner's graded attempts that
    are still in progress, one tuple per question (its gap text or word tokens, else its prompt).

    The tutor uses this to keep its scaffolding rule: it does not answer graded questions
    while the learner is still answering them. Attempts started before ``started_since`` are
    treated as abandoned.
    """
    exercise_ids = await session.scalars(
        select(ExerciseAttempt.exercise_id)
        .where(
            ExerciseAttempt.user_id == user_id,
            ExerciseAttempt.status == AttemptStatus.IN_PROGRESS,
            ExerciseAttempt.started_at >= started_since,
        )
        .distinct()
    )
    texts: list[tuple[str, ...]] = []
    for exercise_id in exercise_ids.all():
        exercise = await exercise_for_attempt(session, exercise_id)
        if exercise is None:
            continue
        for question in exercise.questions:
            # Gap-fill and word-order prompts are generic instructions ("Fill the gap."); their
            # content is the gap text or the tokens. Other questions carry it in the prompt.
            parts: list[str] = []
            gap_text = question.payload.get("text")
            if isinstance(gap_text, str):
                parts.append(gap_text)
            tokens = question.payload.get("tokens")
            if isinstance(tokens, list):
                parts.append(" ".join(str(t) for t in tokens))
            texts.append(tuple(parts) if parts else (question.prompt,))
    return texts


# --- evidence for the learner model (insights) ------------------------------------------------
# Only results the server checked: scored answers, card reviews and completed lessons.


@dataclass(frozen=True)
class AnswerEvidence:
    question_id: uuid.UUID
    exercise_id: uuid.UUID
    attempt_id: uuid.UUID
    is_correct: bool
    answered_at: datetime


async def answer_evidence(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime | None = None
) -> list[AnswerEvidence]:
    """Every automatically scored answer the learner gave in graded exercises, oldest first.
    Questions left unanswered and answers awaiting a person are not evidence."""
    stmt = (
        select(QuestionResponse, ExerciseAttempt.exercise_id)
        .join(ExerciseAttempt, ExerciseAttempt.id == QuestionResponse.attempt_id)
        .where(
            QuestionResponse.user_id == user_id,
            QuestionResponse.is_correct.is_not(None),
            QuestionResponse.response.is_not(None),
        )
        .order_by(QuestionResponse.created_at, QuestionResponse.id)
    )
    if since is not None:
        stmt = stmt.where(QuestionResponse.created_at >= since)
    rows = await session.execute(stmt)
    return [
        AnswerEvidence(r.question_id, exercise_id, r.attempt_id, bool(r.is_correct), r.created_at)
        for r, exercise_id in rows.all()
    ]


async def submitted_exercise_ids(session: AsyncSession, user_id: uuid.UUID) -> set[uuid.UUID]:
    rows = await session.scalars(
        select(ExerciseAttempt.exercise_id).where(
            ExerciseAttempt.user_id == user_id,
            ExerciseAttempt.status == AttemptStatus.SUBMITTED,
        )
    )
    return set(rows.all())


@dataclass(frozen=True)
class CardEvidence:
    card_id: uuid.UUID
    vocabulary_item_id: uuid.UUID
    kind: str
    repetitions: int
    lapses: int
    ease_permille: int
    interval_minutes: int
    due_at: datetime
    last_reviewed_at: datetime | None
    recent_ratings: tuple[Rating, ...]  # newest first, at most five


async def card_evidence(session: AsyncSession, user_id: uuid.UUID) -> list[CardEvidence]:
    """The learner's review cards for published words, with their latest ratings."""
    cards = list(
        (
            await session.scalars(
                select(ReviewCard).where(
                    ReviewCard.user_id == user_id,
                    ReviewCard.vocabulary_item_id.in_(published_word_ids()),
                )
            )
        ).all()
    )
    ratings: dict[uuid.UUID, list[Rating]] = defaultdict(list)
    if cards:
        logs = await session.scalars(
            select(ReviewLog)
            .where(ReviewLog.user_id == user_id, ReviewLog.card_id.in_([c.id for c in cards]))
            .order_by(ReviewLog.reviewed_at.desc())
        )
        for log in logs.all():
            if len(ratings[log.card_id]) < 5:
                ratings[log.card_id].append(log.rating)
    return [
        CardEvidence(
            card_id=c.id,
            vocabulary_item_id=c.vocabulary_item_id,
            kind=c.kind.value,
            repetitions=c.repetitions,
            lapses=c.lapses,
            ease_permille=c.ease_permille,
            interval_minutes=c.interval_minutes,
            due_at=c.due_at,
            last_reviewed_at=c.last_reviewed_at,
            recent_ratings=tuple(ratings[c.id]),
        )
        for c in cards
    ]


async def completed_lessons(
    session: AsyncSession, user_id: uuid.UUID
) -> list[tuple[uuid.UUID, datetime]]:
    rows = await session.execute(
        select(LessonProgress.lesson_id, LessonProgress.completed_at).where(
            LessonProgress.user_id == user_id,
            LessonProgress.status == ProgressStatus.COMPLETED,
        )
    )
    return [(lesson_id, done) for lesson_id, done in rows.all() if done is not None]


async def unresolved_mistake_categories(
    session: AsyncSession, user_id: uuid.UUID
) -> dict[str, int]:
    rows = await session.scalars(
        select(LearnerMistake.category).where(
            LearnerMistake.user_id == user_id, LearnerMistake.resolved_at.is_(None)
        )
    )
    counts: dict[str, int] = defaultdict(int)
    for category in rows.all():
        counts[category.value] += 1
    return dict(counts)


async def review_stats(
    session: AsyncSession, user_id: uuid.UUID, tz: ZoneInfo, now: datetime | None = None
) -> ReviewStats:
    return await ReviewRepository(session, user_id).stats(tz, now)


async def streak_days(
    session: AsyncSession, user_id: uuid.UUID, tz: ZoneInfo, now: datetime | None = None
) -> int:
    return (await HistoryRepository(session, user_id).history(tz, days=1, now=now)).streak_days


async def due_card_counts(session: AsyncSession, now: datetime) -> dict[uuid.UUID, int]:
    """Learners with review cards due, and how many (for reminders)."""
    from sqlalchemy import func

    rows = await session.execute(
        select(ReviewCard.user_id, func.count())
        .where(ReviewCard.due_at <= now)
        .group_by(ReviewCard.user_id)
    )
    return {user_id: int(count) for user_id, count in rows.all()}
