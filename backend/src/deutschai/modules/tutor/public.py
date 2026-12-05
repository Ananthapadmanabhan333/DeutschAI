"""What other modules may read from the tutor module (ADR-001)."""

import uuid
from collections import Counter
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.tutor.guard import touches_graded_question
from deutschai.modules.tutor.models import AIMessage, MessageKind, MessageRole
from deutschai.platform.activity import DayCounts, add, local_day, since_clause

__all__ = ["ai_observed_error_categories", "daily_activity", "touches_graded_question"]


async def ai_observed_error_categories(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime
) -> dict[str, int]:
    """Error categories the AI tutor reported in the learner's German since a date.

    These are AI observations, not verified facts: the model can be wrong, and nobody checked
    them. Callers must keep them apart from scored evidence and label them as such.
    """
    payloads = await session.scalars(
        select(AIMessage.payload).where(
            AIMessage.user_id == user_id,
            AIMessage.role == MessageRole.ASSISTANT,
            AIMessage.kind == MessageKind.CORRECTION,
            AIMessage.created_at >= since,
        )
    )
    counts: Counter[str] = Counter()
    for payload in payloads.all():
        for error in (payload or {}).get("errors", []):
            category = error.get("category") if isinstance(error, dict) else None
            if isinstance(category, str):
                counts[category] += 1
    return dict(counts)


async def daily_activity(
    session: AsyncSession, user_id: uuid.UUID, tz: str, since: datetime | None = None
) -> DayCounts:
    """Messages the learner wrote to the tutor per local day (their own German or questions)."""
    out: DayCounts = {}
    day = local_day(AIMessage.created_at, tz)
    add(
        out,
        await session.execute(
            select(day, func.count())
            .where(
                AIMessage.user_id == user_id,
                AIMessage.role == MessageRole.USER,
                since_clause(AIMessage.created_at, since),
            )
            .group_by(day)
        ),
        "tutor_messages",
    )
    return out
