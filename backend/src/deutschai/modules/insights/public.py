"""What other modules may use from insights (ADR-001)."""

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.insights.models import PracticeItem
from deutschai.platform.activity import DayCounts, UserDays, add, local_day, since_clause, user_days

__all__ = [
    "active_user_days",
    "daily_activity",
]


async def daily_activity(
    session: AsyncSession, user_id: uuid.UUID, tz: str, since: datetime | None = None
) -> DayCounts:
    """Practice questions answered per local day (personal practice sessions)."""
    out: DayCounts = {}
    day = local_day(PracticeItem.answered_at, tz)
    add(
        out,
        await session.execute(
            select(day, func.count())
            .where(PracticeItem.user_id == user_id, since_clause(PracticeItem.answered_at, since))
            .group_by(day)
        ),
        "practice_answered",
    )
    return out


async def active_user_days(session: AsyncSession, tz: str, since: datetime) -> UserDays:
    """Learners and the local days they answered personal practice (product analytics)."""
    return await user_days(session, PracticeItem.user_id, PracticeItem.answered_at, tz, since)
