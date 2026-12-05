"""What other modules may use from the learning module (ADR-001)."""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.public import (
    exercise_for_attempt,
    published_word_ids,
    unit_test_exercise_ids,
)
from deutschai.modules.learning.models import (
    AttemptStatus,
    AudioProgress,
    CardKind,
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
from deutschai.platform.activity import DayCounts, UserDays, add, local_day, since_clause, user_days

__all__ = [
    "AnswerEvidence",
    "CardEvidence",
    "ReviewStats",
    "active_user_days",
    "answer_evidence",
    "card_evidence",
    "completed_lessons",
    "daily_activity",
    "due_card_counts",
    "graded_question_texts",
    "learner_totals",
    "lesson_completions",
    "mastered_nouns",
    "mistake_counts",
    "recently_active",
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


async def daily_activity(
    session: AsyncSession, user_id: uuid.UUID, tz: str, since: datetime | None = None
) -> DayCounts:
    """What the learner did per local day: lessons, answered questions, passed exercises and
    unit tests, reviews, resolved mistakes and finished recordings (docs/MOTIVATION.md)."""
    out: DayCounts = {}
    done = local_day(LessonProgress.completed_at, tz)
    add(
        out,
        await session.execute(
            select(done, func.count())
            .where(
                LessonProgress.user_id == user_id,
                since_clause(LessonProgress.completed_at, since),
            )
            .group_by(done)
        ),
        "lessons_completed",
    )
    submitted = local_day(ExerciseAttempt.submitted_at, tz)
    in_window = (
        ExerciseAttempt.user_id == user_id,
        ExerciseAttempt.status == AttemptStatus.SUBMITTED,
        since_clause(ExerciseAttempt.submitted_at, since),
    )
    add(
        out,
        await session.execute(
            select(submitted, func.count(QuestionResponse.id))
            .join(QuestionResponse, QuestionResponse.attempt_id == ExerciseAttempt.id)
            .where(*in_window, QuestionResponse.response.is_not(None))
            .group_by(submitted)
        ),
        "questions_answered",
    )
    add(
        out,
        await session.execute(
            select(submitted, func.count())
            .where(*in_window, ExerciseAttempt.passed.is_(True))
            .group_by(submitted)
        ),
        "exercises_passed",
    )
    tests = await unit_test_exercise_ids(session)
    if tests:
        add(
            out,
            await session.execute(
                select(submitted, func.count())
                .where(
                    *in_window,
                    ExerciseAttempt.passed.is_(True),
                    ExerciseAttempt.exercise_id.in_(tests),
                )
                .group_by(submitted)
            ),
            "unit_tests_passed",
        )
    reviewed = local_day(ReviewLog.reviewed_at, tz)
    add(
        out,
        await session.execute(
            select(reviewed, func.count())
            .where(ReviewLog.user_id == user_id, since_clause(ReviewLog.reviewed_at, since))
            .group_by(reviewed)
        ),
        "cards_reviewed",
    )
    resolved = local_day(LearnerMistake.resolved_at, tz)
    add(
        out,
        await session.execute(
            select(resolved, func.count())
            .where(
                LearnerMistake.user_id == user_id,
                since_clause(LearnerMistake.resolved_at, since),
            )
            .group_by(resolved)
        ),
        "mistakes_resolved",
    )
    listened = local_day(AudioProgress.completed_at, tz)
    add(
        out,
        await session.execute(
            select(listened, func.sum(AudioProgress.max_position_ms) / 1000)
            .where(
                AudioProgress.user_id == user_id,
                since_clause(AudioProgress.completed_at, since),
            )
            .group_by(listened)
        ),
        "listening_seconds",
    )
    return out


MASTERED_INTERVAL_MINUTES = 21 * 24 * 60


async def mastered_nouns(session: AsyncSession, user_id: uuid.UUID) -> int:
    """Nouns whose article the learner recalls reliably: article cards reviewed at least three
    times in a row and now scheduled three weeks or more ahead."""
    count = await session.scalar(
        select(func.count())
        .select_from(ReviewCard)
        .where(
            ReviewCard.user_id == user_id,
            ReviewCard.kind == CardKind.ARTICLE,
            ReviewCard.repetitions >= 3,
            ReviewCard.interval_minutes >= MASTERED_INTERVAL_MINUTES,
        )
    )
    return int(count or 0)


async def recently_active(session: AsyncSession, since: datetime) -> set[uuid.UUID]:
    """Learners who reviewed, submitted an exercise or worked on a lesson since a time."""
    rows = await session.execute(
        select(ReviewLog.user_id)
        .where(ReviewLog.reviewed_at >= since)
        .union(
            select(ExerciseAttempt.user_id).where(ExerciseAttempt.submitted_at >= since),
            select(LessonProgress.user_id).where(LessonProgress.last_activity_at >= since),
        )
    )
    return {r[0] for r in rows.all()}


@dataclass(frozen=True)
class LearnerTotals:
    lessons_completed: int
    exercises_submitted: int
    cards_total: int
    cards_due: int
    open_mistakes: int


async def learner_totals(session: AsyncSession, user_id: uuid.UUID, now: datetime) -> LearnerTotals:
    """Lifetime totals for the support console."""
    lessons = await session.scalar(
        select(func.count())
        .select_from(LessonProgress)
        .where(LessonProgress.user_id == user_id, LessonProgress.status == ProgressStatus.COMPLETED)
    )
    attempts = await session.scalar(
        select(func.count())
        .select_from(ExerciseAttempt)
        .where(
            ExerciseAttempt.user_id == user_id, ExerciseAttempt.status == AttemptStatus.SUBMITTED
        )
    )
    cards = await session.scalar(
        select(func.count()).select_from(ReviewCard).where(ReviewCard.user_id == user_id)
    )
    due = await session.scalar(
        select(func.count())
        .select_from(ReviewCard)
        .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= now)
    )
    mistakes = await session.scalar(
        select(func.count())
        .select_from(LearnerMistake)
        .where(LearnerMistake.user_id == user_id, LearnerMistake.resolved_at.is_(None))
    )
    return LearnerTotals(
        int(lessons or 0), int(attempts or 0), int(cards or 0), int(due or 0), int(mistakes or 0)
    )


# --- across learners (product analytics, docs/ANALYTICS.md) ------------------------------------


async def active_user_days(session: AsyncSession, tz: str, since: datetime) -> UserDays:
    """Learners and the local days they worked on lessons, exercises or reviews."""
    return (
        await user_days(session, LessonProgress.user_id, LessonProgress.completed_at, tz, since)
        | await user_days(
            session,
            ExerciseAttempt.user_id,
            ExerciseAttempt.submitted_at,
            tz,
            since,
            ExerciseAttempt.status == AttemptStatus.SUBMITTED,
        )
        | await user_days(session, ReviewLog.user_id, ReviewLog.reviewed_at, tz, since)
    )


async def lesson_completions(
    session: AsyncSession, since: datetime
) -> list[tuple[uuid.UUID, datetime]]:
    """Every lesson completion since a time: (learner, when)."""
    rows = await session.execute(
        select(LessonProgress.user_id, LessonProgress.completed_at).where(
            LessonProgress.completed_at >= since
        )
    )
    return [(r[0], r[1]) for r in rows.all() if r[1] is not None]


async def mistake_counts(
    session: AsyncSession, user_id: uuid.UUID, since: datetime, until: datetime
) -> dict[str, int]:
    """New mistakes per category in a period (weekly summary, error trends)."""
    rows = await session.execute(
        select(LearnerMistake.category, func.count())
        .where(
            LearnerMistake.user_id == user_id,
            LearnerMistake.occurred_at >= since,
            LearnerMistake.occurred_at < until,
        )
        .group_by(LearnerMistake.category)
    )
    return {str(c): int(n) for c, n in rows.all()}
