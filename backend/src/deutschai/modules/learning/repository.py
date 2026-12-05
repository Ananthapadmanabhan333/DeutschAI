"""Learner-owned data. Every query is scoped to one user: the repository cannot be built without
a user ID, and no method accepts another user's ID."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import case, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.models import ErrorCategory
from deutschai.modules.learning.models import (
    AttemptStatus,
    Client,
    ExerciseAttempt,
    LearnerMistake,
    LearningSession,
    LessonProgress,
    ProgressStatus,
    QuestionResponse,
)
from deutschai.platform.errors import must_exist
from deutschai.platform.pagination import PageParams, keyset_page


class LearningRepository:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    # --- sessions ---------------------------------------------------------------------------

    async def start_session(self, client: Client) -> LearningSession:
        row = LearningSession(user_id=self.user_id, client=client)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def get_session(self, session_id: uuid.UUID) -> LearningSession | None:
        return await self.session.scalar(
            select(LearningSession).where(
                LearningSession.id == session_id, LearningSession.user_id == self.user_id
            )
        )

    async def end_session(self, row: LearningSession) -> LearningSession:
        now = datetime.now(UTC)
        row.ended_at = max(now, row.started_at)
        row.duration_seconds = int((row.ended_at - row.started_at).total_seconds())
        await self.session.flush()
        return row

    async def list_sessions(self, params: PageParams) -> tuple[list[LearningSession], str | None]:
        stmt = select(LearningSession).where(LearningSession.user_id == self.user_id)
        return await keyset_page(
            self.session, stmt, [LearningSession.started_at, LearningSession.id], params
        )

    # --- attempts ---------------------------------------------------------------------------

    async def in_progress_attempt(self, exercise_id: uuid.UUID) -> ExerciseAttempt | None:
        return await self.session.scalar(
            select(ExerciseAttempt).where(
                ExerciseAttempt.user_id == self.user_id,
                ExerciseAttempt.exercise_id == exercise_id,
                ExerciseAttempt.status == AttemptStatus.IN_PROGRESS,
            )
        )

    async def create_attempt(
        self, exercise_id: uuid.UUID, session_id: uuid.UUID | None
    ) -> ExerciseAttempt:
        row = ExerciseAttempt(user_id=self.user_id, exercise_id=exercise_id, session_id=session_id)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def get_attempt(
        self, attempt_id: uuid.UUID, *, for_update: bool = False
    ) -> ExerciseAttempt | None:
        stmt = select(ExerciseAttempt).where(
            ExerciseAttempt.id == attempt_id, ExerciseAttempt.user_id == self.user_id
        )
        if for_update:
            stmt = stmt.with_for_update()
        return await self.session.scalar(stmt)

    async def list_attempts(
        self, params: PageParams, exercise_id: uuid.UUID | None
    ) -> tuple[list[ExerciseAttempt], str | None]:
        stmt = select(ExerciseAttempt).where(ExerciseAttempt.user_id == self.user_id)
        if exercise_id:
            stmt = stmt.where(ExerciseAttempt.exercise_id == exercise_id)
        return await keyset_page(
            self.session, stmt, [ExerciseAttempt.started_at, ExerciseAttempt.id], params
        )

    async def add_responses(self, rows: list[QuestionResponse]) -> None:
        for row in rows:
            row.user_id = self.user_id
            self.session.add(row)
        await self.session.flush()

    async def responses(self, attempt_id: uuid.UUID) -> list[QuestionResponse]:
        rows = await self.session.scalars(
            select(QuestionResponse).where(
                QuestionResponse.attempt_id == attempt_id,
                QuestionResponse.user_id == self.user_id,
            )
        )
        return list(rows.all())

    # --- progress ---------------------------------------------------------------------------

    async def record_progress(
        self,
        lesson_id: uuid.UUID,
        status: ProgressStatus,
        percent: int,
        at: datetime | None = None,
    ) -> LessonProgress:
        """Upsert that never moves backwards: completion and percentage only increase.
        ``at`` is when it happened, if not now (a completion made offline and synced later)."""
        now = at or datetime.now(UTC)
        completed = status is ProgressStatus.COMPLETED
        stmt = insert(LessonProgress).values(
            user_id=self.user_id,
            lesson_id=lesson_id,
            status=status,
            progress_percent=100 if completed else percent,
            started_at=now,
            completed_at=now if completed else None,
            last_activity_at=now,
        )
        current = LessonProgress.__table__.c
        stmt = stmt.on_conflict_do_update(
            index_elements=[LessonProgress.user_id, LessonProgress.lesson_id],
            set_={
                "status": case(
                    (
                        (current.status == ProgressStatus.COMPLETED.value)
                        | (stmt.excluded.status == ProgressStatus.COMPLETED.value),
                        ProgressStatus.COMPLETED.value,
                    ),
                    else_=ProgressStatus.IN_PROGRESS.value,
                ),
                "progress_percent": func.greatest(
                    current.progress_percent, stmt.excluded.progress_percent
                ),
                "completed_at": func.coalesce(current.completed_at, stmt.excluded.completed_at),
                "last_activity_at": now,
                "updated_at": now,
            },
        )
        await self.session.execute(stmt)
        row = await self.session.get(
            LessonProgress, (self.user_id, lesson_id), populate_existing=True
        )
        return must_exist(row, "lesson progress")

    async def list_progress(self, params: PageParams) -> tuple[list[LessonProgress], str | None]:
        stmt = select(LessonProgress).where(LessonProgress.user_id == self.user_id)
        return await keyset_page(
            self.session,
            stmt,
            [LessonProgress.last_activity_at, LessonProgress.lesson_id],
            params,
        )

    async def passed_exercise_ids(self, exercise_ids: list[uuid.UUID]) -> set[uuid.UUID]:
        """Exercises with a passing attempt, or one whose only open question is free text
        awaiting review."""
        if not exercise_ids:
            return set()
        rows = await self.session.scalars(
            select(ExerciseAttempt.exercise_id).where(
                ExerciseAttempt.user_id == self.user_id,
                ExerciseAttempt.exercise_id.in_(exercise_ids),
                ExerciseAttempt.status == AttemptStatus.SUBMITTED,
                (ExerciseAttempt.passed.is_(True))
                | (ExerciseAttempt.passed.is_(None) & (ExerciseAttempt.pending_review_count > 0)),
            )
        )
        return set(rows.all())

    # --- mistakes ---------------------------------------------------------------------------

    async def add_mistakes(self, rows: list[LearnerMistake]) -> None:
        for row in rows:
            row.user_id = self.user_id
            self.session.add(row)
        await self.session.flush()

    async def list_mistakes(
        self, params: PageParams, category: ErrorCategory | None, unresolved_only: bool
    ) -> tuple[list[LearnerMistake], str | None]:
        stmt = select(LearnerMistake).where(LearnerMistake.user_id == self.user_id)
        if category:
            stmt = stmt.where(LearnerMistake.category == category)
        if unresolved_only:
            stmt = stmt.where(LearnerMistake.resolved_at.is_(None))
        return await keyset_page(
            self.session, stmt, [LearnerMistake.occurred_at, LearnerMistake.id], params
        )

    async def mistake_summary(self) -> list[tuple[ErrorCategory, int, int, int, int]]:
        """Per category: unresolved, total, and new in the last 14 days and the 14 before."""
        now = datetime.now(UTC)
        recent = now - timedelta(days=14)
        before = now - timedelta(days=28)
        rows = await self.session.execute(
            select(
                LearnerMistake.category,
                func.count().filter(LearnerMistake.resolved_at.is_(None)),
                func.count(),
                func.count().filter(LearnerMistake.occurred_at >= recent),
                func.count().filter(
                    LearnerMistake.occurred_at >= before, LearnerMistake.occurred_at < recent
                ),
            )
            .where(LearnerMistake.user_id == self.user_id)
            .group_by(LearnerMistake.category)
            .order_by(func.count().filter(LearnerMistake.resolved_at.is_(None)).desc())
        )
        return [(r[0], int(r[1]), int(r[2]), int(r[3]), int(r[4])) for r in rows.all()]

    async def resolve_mistake(self, mistake_id: uuid.UUID) -> LearnerMistake | None:
        now = datetime.now(UTC)
        await self.session.execute(
            update(LearnerMistake)
            .where(
                LearnerMistake.id == mistake_id,
                LearnerMistake.user_id == self.user_id,
                LearnerMistake.resolved_at.is_(None),
            )
            .values(resolved_at=func.greatest(now, LearnerMistake.occurred_at))
        )
        return await self.session.scalar(
            select(LearnerMistake)
            .where(LearnerMistake.id == mistake_id, LearnerMistake.user_id == self.user_id)
            .execution_options(populate_existing=True)
        )
