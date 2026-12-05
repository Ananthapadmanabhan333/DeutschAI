"""What other modules may use from quality (ADR-001)."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.quality.models import AIReport

__all__ = ["report_counts"]


async def report_counts(session: AsyncSession, user_id: uuid.UUID) -> dict[str, int]:
    """The learner's reports on AI answers, by status."""
    rows = await session.execute(
        select(AIReport.status, func.count())
        .where(AIReport.user_id == user_id)
        .group_by(AIReport.status)
    )
    return {str(status): int(n) for status, n in rows.all()}
