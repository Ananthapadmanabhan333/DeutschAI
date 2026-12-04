"""What other modules may read from the exams module (ADR-001)."""

import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.exams.models import ExamAttempt, ExamPlan, ReportedResult
from deutschai.modules.exams.service import ExamService
from deutschai.platform.config import Settings

__all__ = ["ExamModuleStatus", "ExamStatus", "exam_status", "learners_with_exam_dates"]


@dataclass(frozen=True)
class ExamModuleStatus:
    key: str
    title: str
    status: str  # no_evidence, not_ready, getting_close, practice_ready
    latest_percent: int | None
    target_percent: int
    label: str  # practice_estimate or readiness_estimate


@dataclass(frozen=True)
class WeakPart:
    title: str
    percent: int
    paper_id: uuid.UUID | None


@dataclass(frozen=True)
class ExamStatus:
    blueprint_id: str
    short_name: str
    phase: str | None  # preparing, sprint, final_days, after_exam; None without a date
    days_left: int | None
    last_mock_at: datetime | None
    papers: int
    modules: list[ExamModuleStatus]
    weakest: WeakPart | None
    result_reported: bool


async def exam_status(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID, now: datetime
) -> ExamStatus | None:
    """The learner's exam plan and readiness, or None without a plan."""
    service = ExamService(session, settings, user_id, now=now)
    readiness = await service.readiness()
    plan = readiness.plan
    if plan.blueprint_id is None or plan.short_name is None:
        return None
    last_mock = await session.scalar(
        select(ExamAttempt.completed_at)
        .where(
            ExamAttempt.user_id == user_id,
            ExamAttempt.mode == "mock",
            ExamAttempt.status == "completed",
            ExamAttempt.blueprint.like(f"{plan.blueprint_id}@%"),
        )
        .order_by(ExamAttempt.completed_at.desc())
        .limit(1)
    )
    reported = await session.scalar(
        select(ReportedResult.id).where(
            ReportedResult.user_id == user_id,
            ReportedResult.blueprint_id == plan.blueprint_id,
        )
    )
    gaps = sorted((g for m in readiness.modules for g in m.gaps), key=lambda g: g.percent)
    weakest = (
        WeakPart(
            gaps[0].title, gaps[0].percent, gaps[0].practice.paper_id if gaps[0].practice else None
        )
        if gaps
        else None
    )
    papers = await service.papers(plan.blueprint_id)
    return ExamStatus(
        blueprint_id=plan.blueprint_id,
        short_name=plan.short_name,
        phase=plan.phase,
        days_left=plan.days_left,
        last_mock_at=last_mock,
        papers=len(papers),
        modules=[
            ExamModuleStatus(m.key, m.title, m.status, m.latest_percent, m.target_percent, m.label)
            for m in readiness.modules
        ],
        weakest=weakest,
        result_reported=reported is not None,
    )


async def learners_with_exam_dates(session: AsyncSession) -> list[uuid.UUID]:
    """Learners whose exam plan has a date (for countdown reminders)."""
    rows = await session.scalars(select(ExamPlan.user_id).where(ExamPlan.exam_date.is_not(None)))
    return list(rows.all())
