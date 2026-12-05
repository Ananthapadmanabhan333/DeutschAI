"""What other modules may use from quality (ADR-001)."""

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.quality.models import AIReport

__all__ = [
    "report_counts",
    "reports_between",
]


async def report_counts(session: AsyncSession, user_id: uuid.UUID) -> dict[str, int]:
    """The learner's reports on AI answers, by status."""
    rows = await session.execute(
        select(AIReport.status, func.count())
        .where(AIReport.user_id == user_id)
        .group_by(AIReport.status)
    )
    return {str(status): int(n) for status, n in rows.all()}


async def reports_between(
    session: AsyncSession, since: datetime, until: datetime
) -> dict[str, int]:
    """Reports on AI answers made in a period, by status (product analytics). "fixed" means a
    reviewer confirmed a real problem."""
    rows = await session.execute(
        select(AIReport.status, func.count())
        .where(AIReport.created_at >= since, AIReport.created_at < until)
        .group_by(AIReport.status)
    )
    return {str(status): int(n) for status, n in rows.all()}
