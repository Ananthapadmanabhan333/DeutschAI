"""What other modules may read from the tutor module (ADR-001)."""

import uuid
from collections import Counter
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.tutor.guard import touches_graded_question
from deutschai.modules.tutor.models import AIMessage, MessageKind, MessageRole
from deutschai.platform.activity import DayCounts, UserDays, add, local_day, since_clause, user_days

__all__ = [
    "active_user_days",
    "ai_observed_error_categories",
    "daily_activity",
    "report_context",
    "touches_graded_question",
]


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


async def report_context(
    session: AsyncSession, user_id: uuid.UUID, message_id: uuid.UUID
) -> dict[str, Any] | None:
    """What a learner's report on a tutor answer needs (docs/OPERATIONS.md): the answer, the
    message it replied to, and the model and prompt that wrote it. None if the message isn't
    the learner's or isn't an AI answer."""
    message = await session.get(AIMessage, message_id)
    if message is None or message.user_id != user_id or message.role != MessageRole.ASSISTANT:
        return None
    asked = await session.get(AIMessage, message.reply_to_id) if message.reply_to_id else None
    return {
        "provider": message.provider,
        "model": message.model,
        "prompt_version": message.prompt_version,
        "input": asked.content if asked else None,
        "output": message.content,
        "payload": message.payload,
        "conversation_id": str(message.conversation_id),
        "created_at": message.created_at.isoformat(),
    }


async def active_user_days(session: AsyncSession, tz: str, since: datetime) -> UserDays:
    """Learners and the local days they wrote to the tutor (product analytics)."""
    return await user_days(
        session,
        AIMessage.user_id,
        AIMessage.created_at,
        tz,
        since,
        AIMessage.role == MessageRole.USER,
    )
