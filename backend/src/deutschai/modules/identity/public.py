"""What other modules may read from the identity module (ADR-001)."""

import uuid
from dataclasses import dataclass
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.repository import IdentityRepository
from deutschai.modules.identity.schemas import AdminUserOut, ProfileOut
from deutschai.platform.types import CefrLevel, ExplanationLanguage

__all__ = [
    "AdminUserOut",
    "LearningGoals",
    "TeachingPreferences",
    "account_view",
    "display_name",
    "learning_goals",
    "teaching_preferences",
]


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


@dataclass(frozen=True)
class LearningGoals:
    """What the learner said they want, from onboarding and settings."""

    current_level: CefrLevel | None
    target_level: CefrLevel | None
    target_exam: str | None
    exam_date: date | None
    daily_goal_minutes: int
    timezone: str


async def learning_goals(session: AsyncSession, user_id: uuid.UUID) -> LearningGoals:
    profile = await IdentityRepository(session).get_profile(user_id)
    if profile is None:
        return LearningGoals(None, None, None, None, 15, "Asia/Kolkata")
    return LearningGoals(
        current_level=profile.current_level,
        target_level=profile.target_level,
        target_exam=profile.target_exam,
        exam_date=profile.exam_date,
        daily_goal_minutes=profile.daily_goal_minutes,
        timezone=profile.timezone,
    )


async def display_name(session: AsyncSession, user_id: uuid.UUID) -> str | None:
    """The name the learner chose, for staff screens (contact details stay in Supabase Auth)."""
    profile = await IdentityRepository(session).get_profile(user_id)
    return profile.display_name if profile else None


async def account_view(session: AsyncSession, user_id: uuid.UUID) -> AdminUserOut | None:
    """The staff view of an account: status, roles, profile and dates (docs/OPERATIONS.md)."""
    repo = IdentityRepository(session)
    row = await repo.get_user(user_id)
    if row is None:
        return None
    profile = await repo.get_profile(user_id)
    return AdminUserOut(
        user_id=row.id,
        status=row.status,
        roles=await repo.roles_of(user_id),
        profile=ProfileOut.model_validate(profile) if profile else None,
        created_at=row.created_at,
        last_seen_at=row.last_seen_at,
    )
