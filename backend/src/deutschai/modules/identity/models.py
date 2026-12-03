import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    SmallInteger,
    String,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.modules.identity.permissions import Role
from deutschai.platform.models import Base, Timestamps, str_enum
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
