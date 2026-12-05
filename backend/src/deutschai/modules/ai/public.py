"""What other modules may read from the AI call ledger (ADR-001)."""

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai.models import AiCall, CallStatus

__all__ = ["ai_cost_by_user", "ai_outputs"]


async def ai_cost_by_user(
    session: AsyncSession, since: datetime, until: datetime
) -> dict[uuid.UUID, float]:
    """Estimated AI cost (USD) per learner in a period, from the call ledger. Estimates from
    the price table, not provider invoices."""
    rows = await session.execute(
        select(AiCall.user_id, func.sum(AiCall.estimated_cost_usd))
        .where(
            AiCall.created_at >= since,
            AiCall.created_at < until,
            AiCall.user_id.is_not(None),
        )
        .group_by(AiCall.user_id)
    )
    return {r[0]: float(r[1] or 0) for r in rows.all() if r[0] is not None}


async def ai_outputs(session: AsyncSession, since: datetime, until: datetime) -> int:
    """AI answers learners received in a period (successful calls)."""
    n = await session.scalar(
        select(func.count())
        .select_from(AiCall)
        .where(
            AiCall.created_at >= since,
            AiCall.created_at < until,
            AiCall.status == CallStatus.OK,
        )
    )
    return int(n or 0)
