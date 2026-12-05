"""What other modules may read from the identity module (ADR-001)."""

import uuid
from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.invites import InviteService
from deutschai.modules.identity.models import LearnerProfile, User, UserRole
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.modules.identity.schemas import AdminUserOut, ProfileOut
from deutschai.platform.types import CefrLevel, ExplanationLanguage

__all__ = [
    "AdminUserOut",
    "LearningGoals",
    "Signup",
    "TeachingPreferences",
    "account_view",
    "display_name",
    "invite_cohorts",
    "learner_signups",
    "learning_goals",
    "staff_user_ids",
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


@dataclass(frozen=True)
class Signup:
    user_id: uuid.UUID
    signed_up_at: datetime
    onboarded_at: datetime | None  # when the learner profile was saved (onboarding finished)


async def learner_signups(session: AsyncSession, since: datetime) -> list[Signup]:
    """Learners who signed up since a time (product analytics). Staff accounts, anyone with a
    role, are left out: they are not learners."""
    staff = select(UserRole.user_id)
    rows = await session.execute(
        select(User.id, User.created_at, LearnerProfile.created_at)
        .outerjoin(LearnerProfile, LearnerProfile.user_id == User.id)
        .where(User.created_at >= since, User.id.not_in(staff))
    )
    return [Signup(r[0], r[1], r[2]) for r in rows.all()]


async def staff_user_ids(session: AsyncSession) -> set[uuid.UUID]:
    """Everyone with a staff role, to leave out of learner figures."""
    return set((await session.scalars(select(UserRole.user_id).distinct())).all())


async def invite_cohorts(session: AsyncSession) -> dict[uuid.UUID, str]:
    """Each learner who joined with an invite code, and the code's cohort (docs/LAUNCH.md)."""
    return await InviteService(session).cohorts()
