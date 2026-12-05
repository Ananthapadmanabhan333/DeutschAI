import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.modules.identity.permissions import Role
from deutschai.platform.models import Base, Timestamps, UUIDPrimaryKey, str_enum
from deutschai.platform.types import CefrLevel, ExplanationLanguage, UiLanguage

SCHEMA = "identity"


class UserStatus(StrEnum):
    ACTIVE = "active"
    SUSPENDED = "suspended"


class Route(StrEnum):
    """Why the learner needs German (PRD ONB-FR-01)."""

    SPOUSE = "spouse"
    NURSING = "nursing"
    OPPORTUNITY_CARD = "opportunity_card"
    SKILLED_WORKER = "skilled_worker"
    AUSBILDUNG = "ausbildung"
    UNIVERSITY = "university"
    SETTLEMENT = "settlement"
    GENERAL = "general"


class User(Timestamps, Base):
    """One row per Supabase Auth user. ``id`` is the token's ``sub``.

    Contact details (email, phone) stay in Supabase Auth and are deliberately not copied here.
    """

    __tablename__ = "users"
    __table_args__ = {"schema": SCHEMA}

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    status: Mapped[UserStatus] = mapped_column(
        str_enum(UserStatus, "status"), default=UserStatus.ACTIVE, nullable=False
    )
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DeletedAccount(Base):
    """A deleted account's ID (docs/DATABASE.md, "Deleting a user"). It stops a sign-in token
    issued before the deletion from creating the account again, and counts deletions. It holds
    no personal data: the ID is random, and the sign-in user it named is deleted too."""

    __tablename__ = "deleted_accounts"
    __table_args__ = (
        CheckConstraint("initiated_by IN ('self', 'staff')", name="initiated_by"),
        {"schema": SCHEMA},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    initiated_by: Mapped[str] = mapped_column(String(8), nullable=False)
    deleted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class UserRole(Base):
    __tablename__ = "user_roles"
    __table_args__ = {"schema": SCHEMA}

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.users.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[Role] = mapped_column(str_enum(Role, "role"), primary_key=True)
    granted_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.users.id", ondelete="SET NULL")
    )
    granted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class LearnerProfile(Timestamps, Base):
    __tablename__ = "learner_profiles"
    __table_args__ = (
        CheckConstraint("daily_goal_minutes BETWEEN 5 AND 240", name="daily_goal_minutes_range"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.users.id", ondelete="CASCADE"), primary_key=True
    )
    display_name: Mapped[str | None] = mapped_column(String(80))
    explanation_language: Mapped[ExplanationLanguage] = mapped_column(
        str_enum(ExplanationLanguage, "explanation_language", 8),
        default=ExplanationLanguage.EN,
        nullable=False,
    )
    ui_language: Mapped[UiLanguage] = mapped_column(
        str_enum(UiLanguage, "ui_language", 8), default=UiLanguage.EN, nullable=False
    )
    route: Mapped[Route | None] = mapped_column(str_enum(Route, "route"))
    current_level: Mapped[CefrLevel | None] = mapped_column(str_enum(CefrLevel, "current_level", 2))
    target_level: Mapped[CefrLevel | None] = mapped_column(str_enum(CefrLevel, "target_level", 2))
    target_exam: Mapped[str | None] = mapped_column(String(40))
    exam_date: Mapped[date | None] = mapped_column(Date)
    daily_goal_minutes: Mapped[int] = mapped_column(SmallInteger, default=15, nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata", nullable=False)


class Invite(UUIDPrimaryKey, Timestamps, Base):
    """A closed-beta invite code (docs/LAUNCH.md). Only a hash of the code is kept; staff see
    the code once, when they create it, and its last four characters afterwards."""

    __tablename__ = "invites"
    __table_args__ = (
        CheckConstraint("max_uses BETWEEN 1 AND 10000", name="max_uses_range"),
        CheckConstraint("uses >= 0 AND uses <= max_uses", name="uses_within_max"),
        CheckConstraint("cohort ~ '^[a-z0-9][a-z0-9-]{0,39}$'", name="cohort_slug"),
        {"schema": SCHEMA},
    )

    code_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    hint: Mapped[str] = mapped_column(String(4), nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    cohort: Mapped[str] = mapped_column(String(40), nullable=False)
    max_uses: Mapped[int] = mapped_column(Integer, nullable=False)
    uses: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.users.id", ondelete="SET NULL")
    )


class InviteRedemption(Base):
    """Which invite let a learner in; one per learner."""

    __tablename__ = "invite_redemptions"
    __table_args__ = (Index("ix_invite_redemptions_invite", "invite_id"), {"schema": SCHEMA})

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.users.id", ondelete="CASCADE"), primary_key=True
    )
    invite_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.invites.id", ondelete="RESTRICT"), nullable=False
    )
    redeemed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
