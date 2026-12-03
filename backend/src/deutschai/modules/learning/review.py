"""Vocabulary review (spaced repetition), word collections and the learner's history.

Every query is scoped to one learner (``user_id``), like the rest of the learning module.
"""

import uuid
from collections import Counter
from datetime import UTC, date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import delete, func, select, union
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content import public as content
from deutschai.modules.learning.models import (
    AttemptStatus,
    CardKind,
    CollectionItem,
    ExerciseAttempt,
    LessonProgress,
    ProgressStatus,
    Rating,
    ReviewCard,
    ReviewLog,
    VocabularyCollection,
)
from deutschai.modules.learning.schemas import (
    CardOut,
    CardResult,
    CollectionDetail,
    CollectionOut,
    History,
    HistoryDay,
    HistoryEvent,
    ReviewStats,
)
from deutschai.modules.learning.srs import CardState, schedule
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.ids import uuid7


class ReviewRepository:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def add_cards(
        self, vocabulary_item_ids: list[uuid.UUID], now: datetime | None = None
    ) -> int:
        """Adds published words to the learner's reviews: a meaning card for every word and an
        article card for every noun. Words already being reviewed are left as they are."""
        words = await content.words(self.session, list(dict.fromkeys(vocabulary_item_ids)))
        due = now or datetime.now(UTC)
        values = []
        for word in words.values():
            values.append({"kind": CardKind.MEANING, "vocabulary_item_id": word.id})
            if content.has_article(word):
                values.append({"kind": CardKind.ARTICLE, "vocabulary_item_id": word.id})
        if not values:
            return 0
        stmt = (
            insert(ReviewCard)
            .values([{"id": uuid7(), "user_id": self.user_id, "due_at": due, **v} for v in values])
            .on_conflict_do_nothing(index_elements=["user_id", "vocabulary_item_id", "kind"])
            .returning(ReviewCard.id)
        )
        added = (await self.session.execute(stmt)).scalars().all()
        return len(added)

    async def _card_views(self, cards: list[ReviewCard]) -> list[CardOut]:
        words = await content.words(self.session, [c.vocabulary_item_id for c in cards])
        return [
            CardOut(
                id=c.id,
                kind=c.kind,
                due_at=c.due_at,
                interval_minutes=c.interval_minutes,
                repetitions=c.repetitions,
                lapses=c.lapses,
                last_reviewed_at=c.last_reviewed_at,
                word=words[c.vocabulary_item_id],
            )
            for c in cards
            if c.vocabulary_item_id in words  # an archived word is no longer reviewed
        ]

    async def due(
        self, limit: int, kind: CardKind | None, now: datetime | None = None
    ) -> list[CardOut]:
        """Cards due now, oldest first."""
        stmt = (
            select(ReviewCard)
            .where(
                ReviewCard.user_id == self.user_id,
                ReviewCard.due_at <= (now or datetime.now(UTC)),
                # Cards for archived words can't be answered; leave them out before LIMIT.
                ReviewCard.vocabulary_item_id.in_(content.published_word_ids()),
            )
            .order_by(ReviewCard.due_at, ReviewCard.id)
            .limit(limit)
        )
        if kind:
            stmt = stmt.where(ReviewCard.kind == kind)
        return await self._card_views(list((await self.session.scalars(stmt)).all()))

    async def cards_for_words(self, vocabulary_item_ids: list[uuid.UUID]) -> list[CardOut]:
        rows = await self.session.scalars(
            select(ReviewCard).where(
                ReviewCard.user_id == self.user_id,
                ReviewCard.vocabulary_item_id.in_(vocabulary_item_ids),
            )
        )
        return await self._card_views(list(rows.all()))

    async def answer(
        self,
        card_id: uuid.UUID,
        rating: Rating | None,
        article: str | None,
        now: datetime | None = None,
    ) -> CardResult:
        """Records one review and schedules the card's next appearance (see learning.srs)."""
        card = await self.session.scalar(
            select(ReviewCard)
            .where(ReviewCard.id == card_id, ReviewCard.user_id == self.user_id)
            .with_for_update()
        )
        if card is None:
            raise not_found("Card")
        words = await content.words(self.session, [card.vocabulary_item_id])
        word = words.get(card.vocabulary_item_id)
        if word is None:
            raise conflict("word_unavailable", "This word is no longer available")
        reviewed_at = now or datetime.now(UTC)
        if card.due_at > reviewed_at:
            # Reviewing early would push the card out without the spacing that makes it stick.
            raise conflict("card_not_due", "This card isn't due yet")
        correct: bool | None = None
        if card.kind is CardKind.ARTICLE:
            if article is None:
                raise AppError(status=400, code="article_required", title="Choose der, die or das")
            correct = article == word.article
            rating = Rating.GOOD if correct else Rating.AGAIN
        elif rating is None:
            raise AppError(status=400, code="rating_required", title="Rate how well you remembered")

        before = CardState(card.interval_minutes, card.ease_permille, card.repetitions, card.lapses)
        result = schedule(before, rating, reviewed_at)
        card.interval_minutes = result.state.interval_minutes
        card.ease_permille = result.state.ease_permille
        card.repetitions = result.state.repetitions
        card.lapses = result.state.lapses
        card.due_at = result.due_at
        card.last_reviewed_at = reviewed_at
        self.session.add(
            ReviewLog(
                card_id=card.id,
                user_id=self.user_id,
                rating=rating,
                answer=article,
                interval_before_minutes=before.interval_minutes,
                interval_after_minutes=result.state.interval_minutes,
                reviewed_at=reviewed_at,
            )
        )
        await self.session.flush()
        (view,) = await self._card_views([card])
        return CardResult(
            card=view,
            rating=rating,
            correct=correct,
            correct_article=word.article if card.kind is CardKind.ARTICLE else None,
        )

    async def remove_card(self, card_id: uuid.UUID) -> bool:
        result = await self.session.execute(
            delete(ReviewCard).where(ReviewCard.id == card_id, ReviewCard.user_id == self.user_id)
        )
        return bool(result.rowcount)  # type: ignore[attr-defined]

    async def stats(self, tz: ZoneInfo, now: datetime | None = None) -> ReviewStats:
        moment = now or datetime.now(UTC)
        local = moment.astimezone(tz)
        start_of_day = local.replace(hour=0, minute=0, second=0, microsecond=0)
        end_of_day = start_of_day + timedelta(days=1)
        mine = (ReviewCard.user_id == self.user_id) & ReviewCard.vocabulary_item_id.in_(
            content.published_word_ids()
        )

        async def count(*conditions: object) -> int:
            stmt = select(func.count()).select_from(ReviewCard).where(mine, *conditions)  # type: ignore[arg-type]
            return int(await self.session.scalar(stmt) or 0)

        reviewed = await self.session.scalar(
            select(func.count())
            .select_from(ReviewLog)
            .where(ReviewLog.user_id == self.user_id, ReviewLog.reviewed_at >= start_of_day)
        )
        return ReviewStats(
            due_now=await count(ReviewCard.due_at <= moment),
            due_today=await count(ReviewCard.due_at < end_of_day),
            total_cards=await count(),
            new_cards=await count(ReviewCard.last_reviewed_at.is_(None)),
            reviewed_today=int(reviewed or 0),
        )


class CollectionRepository:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def _get(self, collection_id: uuid.UUID) -> VocabularyCollection:
        row = await self.session.scalar(
            select(VocabularyCollection).where(
                VocabularyCollection.id == collection_id,
                VocabularyCollection.user_id == self.user_id,
            )
        )
        if row is None:
            raise not_found("Collection")
        return row

    async def _counts(self, ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
        if not ids:
            return {}
        rows = await self.session.execute(
            select(CollectionItem.collection_id, func.count())
            .where(CollectionItem.collection_id.in_(ids), CollectionItem.user_id == self.user_id)
            .group_by(CollectionItem.collection_id)
        )
        return {r[0]: int(r[1]) for r in rows}

    def _out(self, row: VocabularyCollection, count: int) -> CollectionOut:
        return CollectionOut(
            id=row.id,
            name=row.name,
            word_count=count,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    async def all(self) -> list[CollectionOut]:
        rows = list(
            (
                await self.session.scalars(
                    select(VocabularyCollection)
                    .where(VocabularyCollection.user_id == self.user_id)
                    .order_by(VocabularyCollection.name)
                )
            ).all()
        )
        counts = await self._counts([r.id for r in rows])
        return [self._out(r, counts.get(r.id, 0)) for r in rows]

    async def _name_taken(self, name: str, except_id: uuid.UUID | None = None) -> bool:
        stmt = select(VocabularyCollection.id).where(
            VocabularyCollection.user_id == self.user_id,
            func.lower(VocabularyCollection.name) == name.lower(),
        )
        if except_id:
            stmt = stmt.where(VocabularyCollection.id != except_id)
        return await self.session.scalar(stmt) is not None

    async def create(self, name: str) -> CollectionOut:
        if await self._name_taken(name):
            raise conflict("collection_exists", "You already have a collection with this name")
        row = VocabularyCollection(user_id=self.user_id, name=name)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return self._out(row, 0)

    async def rename(self, collection_id: uuid.UUID, name: str) -> CollectionOut:
        row = await self._get(collection_id)
        if await self._name_taken(name, except_id=row.id):
            raise conflict("collection_exists", "You already have a collection with this name")
        row.name = name
        await self.session.flush()
        await self.session.refresh(row)
        return self._out(row, (await self._counts([row.id])).get(row.id, 0))

    async def delete(self, collection_id: uuid.UUID) -> None:
        await self.session.delete(await self._get(collection_id))
        await self.session.flush()

    async def detail(self, collection_id: uuid.UUID) -> CollectionDetail:
        row = await self._get(collection_id)
        ids = list(
            (
                await self.session.scalars(
                    select(CollectionItem.vocabulary_item_id)
                    .where(
                        CollectionItem.collection_id == row.id,
                        CollectionItem.user_id == self.user_id,
                    )
                    .order_by(CollectionItem.added_at)
                )
            ).all()
        )
        words = await content.words(self.session, ids)
        out = self._out(row, len(ids))
        return CollectionDetail(**out.model_dump(), words=[words[i] for i in ids if i in words])

    async def add_words(
        self, collection_id: uuid.UUID, vocabulary_item_ids: list[uuid.UUID]
    ) -> CollectionDetail:
        row = await self._get(collection_id)
        words = await content.words(self.session, vocabulary_item_ids)
        missing = set(vocabulary_item_ids) - set(words)
        if missing:
            raise AppError(
                status=422, code="invalid_reference", title="One or more words do not exist"
            )
        await self.session.execute(
            insert(CollectionItem)
            .values(
                [
                    {"collection_id": row.id, "user_id": self.user_id, "vocabulary_item_id": w}
                    for w in dict.fromkeys(vocabulary_item_ids)
                ]
            )
            .on_conflict_do_nothing()
        )
        row.updated_at = datetime.now(UTC)
        await self.session.flush()
        return await self.detail(row.id)

    async def remove_word(self, collection_id: uuid.UUID, vocabulary_item_id: uuid.UUID) -> None:
        row = await self._get(collection_id)
        await self.session.execute(
            delete(CollectionItem).where(
                CollectionItem.collection_id == row.id,
                CollectionItem.user_id == self.user_id,
                CollectionItem.vocabulary_item_id == vocabulary_item_id,
            )
        )
        await self.session.flush()


class HistoryRepository:
    """What the learner did, day by day, in their own time zone."""

    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def _active_days(self, tz: ZoneInfo) -> set[date]:
        """Every local date on which the learner completed a lesson, submitted an exercise or
        reviewed a card."""

        def local_date(column: Any) -> Any:
            return func.date(func.timezone(tz.key, column))

        stmt = union(
            select(local_date(LessonProgress.completed_at)).where(
                LessonProgress.user_id == self.user_id,
                LessonProgress.completed_at.is_not(None),
            ),
            select(local_date(ExerciseAttempt.submitted_at)).where(
                ExerciseAttempt.user_id == self.user_id,
                ExerciseAttempt.submitted_at.is_not(None),
            ),
            select(local_date(ReviewLog.reviewed_at)).where(ReviewLog.user_id == self.user_id),
        )
        return set((await self.session.scalars(stmt)).all())

    async def history(self, tz: ZoneInfo, days: int, now: datetime | None = None) -> History:
        moment = now or datetime.now(UTC)
        today = moment.astimezone(tz).date()
        since = datetime.combine(today - timedelta(days=days - 1), datetime.min.time(), tz)

        completed = list(
            (
                await self.session.scalars(
                    select(LessonProgress).where(
                        LessonProgress.user_id == self.user_id,
                        LessonProgress.status == ProgressStatus.COMPLETED,
                        LessonProgress.completed_at >= since,
                    )
                )
            ).all()
        )
        attempts = list(
            (
                await self.session.scalars(
                    select(ExerciseAttempt).where(
                        ExerciseAttempt.user_id == self.user_id,
                        ExerciseAttempt.status == AttemptStatus.SUBMITTED,
                        ExerciseAttempt.submitted_at >= since,
                    )
                )
            ).all()
        )
        review_times = list(
            (
                await self.session.scalars(
                    select(ReviewLog.reviewed_at).where(
                        ReviewLog.user_id == self.user_id, ReviewLog.reviewed_at >= since
                    )
                )
            ).all()
        )

        def day(ts: datetime) -> date:
            return ts.astimezone(tz).date()

        lessons_by_day = Counter(day(p.completed_at) for p in completed if p.completed_at)
        attempts_by_day = Counter(day(a.submitted_at) for a in attempts if a.submitted_at)
        reviews_by_day = Counter(day(t) for t in review_times)
        active = sorted(
            set(lessons_by_day) | set(attempts_by_day) | set(reviews_by_day), reverse=True
        )

        titles = await content.titles(
            self.session,
            lesson_ids=[p.lesson_id for p in completed],
            exercise_ids=[a.exercise_id for a in attempts],
        )
        events = [
            HistoryEvent(
                type="lesson_completed",
                at=p.completed_at,
                title=titles.get(p.lesson_id, "Lesson"),
                lesson_id=p.lesson_id,
            )
            for p in completed
            if p.completed_at
        ] + [
            HistoryEvent(
                type="exercise_submitted",
                at=a.submitted_at,
                title=titles.get(a.exercise_id, "Exercise"),
                exercise_id=a.exercise_id,
                score_percent=a.score_percent,
                passed=a.passed,
            )
            for a in attempts
            if a.submitted_at
        ]
        events.sort(key=lambda e: e.at, reverse=True)

        # The streak can be longer than the window shown, so it has its own query.
        all_active = await self._active_days(tz)
        streak = 0
        cursor = today if today in all_active else today - timedelta(days=1)
        while cursor in all_active:
            streak += 1
            cursor -= timedelta(days=1)

        lessons_total = await self.session.scalar(
            select(func.count())
            .select_from(LessonProgress)
            .where(
                LessonProgress.user_id == self.user_id,
                LessonProgress.status == ProgressStatus.COMPLETED,
            )
        )
        reviews_total = await self.session.scalar(
            select(func.count()).select_from(ReviewLog).where(ReviewLog.user_id == self.user_id)
        )
        return History(
            days=[
                HistoryDay(
                    date=d,
                    lessons_completed=lessons_by_day[d],
                    exercises_submitted=attempts_by_day[d],
                    cards_reviewed=reviews_by_day[d],
                )
                for d in active
            ],
            events=events[:50],
            streak_days=streak,
            lessons_completed_total=int(lessons_total or 0),
            cards_reviewed_total=int(reviews_total or 0),
        )
