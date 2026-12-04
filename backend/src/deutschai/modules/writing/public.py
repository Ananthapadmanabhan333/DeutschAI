"""What other modules may read from the writing module (ADR-001)."""

import uuid
from collections import Counter
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.writing.models import WritingSubmission

__all__ = ["ai_observed_error_categories"]


async def ai_observed_error_categories(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime
) -> dict[str, int]:
    """Error categories the AI found in the learner's writing since a date. AI observations,
    not verified facts: callers keep them apart from scored evidence and label them."""
    evaluations = await session.scalars(
        select(WritingSubmission.evaluation).where(
            WritingSubmission.user_id == user_id, WritingSubmission.created_at >= since
        )
    )
    counts: Counter[str] = Counter()
    for evaluation in evaluations.all():
        for error in evaluation.get("errors", []):
            category = error.get("category") if isinstance(error, dict) else None
            if isinstance(category, str):
                counts[category] += 1
    return dict(counts)
