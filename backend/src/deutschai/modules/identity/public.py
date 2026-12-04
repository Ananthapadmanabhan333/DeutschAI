"""What other modules may read from the identity module (ADR-001)."""

import uuid
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.repository import IdentityRepository
from deutschai.platform.types import CefrLevel, ExplanationLanguage

__all__ = ["TeachingPreferences", "teaching_preferences"]


@dataclass(frozen=True)
class TeachingPreferences:
    level: CefrLevel
    explanation_language: ExplanationLanguage
    level_is_known: bool  # False: no level in the profile yet, A1 is assumed


async def teaching_preferences(session: AsyncSession, user_id: uuid.UUID) -> TeachingPreferences:
    """The learner's level and explanation language, with beginner defaults."""
    profile = await IdentityRepository(session).get_profile(user_id)
    if profile is None:
        return TeachingPreferences(CefrLevel.A1, ExplanationLanguage.EN, level_is_known=False)
    return TeachingPreferences(
        level=profile.current_level or CefrLevel.A1,
        explanation_language=profile.explanation_language,
        level_is_known=profile.current_level is not None,
    )
