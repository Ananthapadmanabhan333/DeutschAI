"""What other modules may read from the speech module (ADR-001)."""

import uuid
from collections import Counter
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.speech.models import SpeechAttempt

__all__ = ["ai_observed_error_categories"]


async def ai_observed_error_categories(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime
) -> dict[str, int]:
    """Error categories the AI found in the learner's spoken answers since a date. AI
    observations, not verified facts: callers keep them apart from scored evidence."""
    rows = await session.scalars(
        select(SpeechAttempt.feedback).where(
            SpeechAttempt.user_id == user_id,
            SpeechAttempt.created_at >= since,
            SpeechAttempt.feedback.is_not(None),
        )
    )
    counts: Counter[str] = Counter()
    for feedback in rows.all():
        for c in (feedback or {}).get("corrections", []):
            category = c.get("category") if isinstance(c, dict) else None
            if isinstance(category, str):
                counts[category] += 1
    return dict(counts)
