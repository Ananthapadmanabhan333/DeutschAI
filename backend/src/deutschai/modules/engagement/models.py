import uuid
from datetime import date, datetime, time
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Time,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey, str_enum

SCHEMA = "engagement"
USERS = "identity.users.id"


class NotificationCategory(StrEnum):
    LEARNING = "learning"
    BILLING = "billing"
    ACHIEVEMENT = "achievement"
    SYSTEM = "system"


class AchievementStatus(StrEnum):
    ACTIVE = "active"
    RETIRED = "retired"


class Notification(UUIDPrimaryKey, CreatedAt, Base):
    """In-app notification. ``data`` carries IDs for deep links, never personal content."""

    __tablename__ = "notifications"
    __table_args__ = (
        CheckConstraint("jsonb_typeof(data) = 'object'", name="data_is_object"),
        Index("ix_notifications_user_created", "user_id", text("created_at DESC")),
        Index(
            "ix_notifications_user_unread",
            "user_id",
            text("created_at DESC"),
            postgresql_where=text("read_at IS NULL"),
        ),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    category: Mapped[NotificationCategory] = mapped_column(
        str_enum(NotificationCategory, "category", 16), nullable=False
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    body: Mapped[str] = mapped_column(String(1000), nullable=False)
    data: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'::jsonb"), nullable=False
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Achievement(UUIDPrimaryKey, Timestamps, Base):
    """Catalogue entry. Awarding rules are not implemented yet (PRD GAM-FR-05)."""

    __tablename__ = "achievements"
    __table_args__ = (
        CheckConstraint("code ~ '^[a-z0-9_]{2,60}$'", name="code_format"),
        {"schema": SCHEMA},
    )

    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[AchievementStatus] = mapped_column(
        str_enum(AchievementStatus, "status", 16), default=AchievementStatus.ACTIVE, nullable=False
    )


class UserAchievement(Base):
    __tablename__ = "user_achievements"
    __table_args__ = (
        Index("ix_user_achievements_achievement", "achievement_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    achievement_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.achievements.id", ondelete="RESTRICT"), primary_key=True
    )
    awarded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class PushDevice(UUIDPrimaryKey, Timestamps, Base):
    """A device that may receive push notifications (PRD PLT-FR-06, docs/OFFLINE.md).

    Registered only after the learner opts in. The token is the platform's push token (FCM on
    Android, APNs on iOS); it identifies the app install, not the person. A device moving to
    another account is re-registered there.
    """

    __tablename__ = "push_devices"
    __table_args__ = (
        CheckConstraint("platform IN ('android', 'ios', 'web')", name="platform_known"),
        Index("ix_push_devices_user", "user_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    token: Mapped[str] = mapped_column(String(512), unique=True, nullable=False)
    platform: Mapped[str] = mapped_column(String(10), nullable=False)
    app_version: Mapped[str | None] = mapped_column(String(20))
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class GoalHistory(Base):
    """The learner's daily goal from a date on, so changing the goal never rewrites past days
    (docs/MOTIVATION.md). Recorded by the motivation service when it sees a new goal."""

    __tablename__ = "goal_history"
    __table_args__ = (
        CheckConstraint("goal_minutes BETWEEN 5 AND 240", name="goal_minutes_range"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    effective_from: Mapped[date] = mapped_column(Date, primary_key=True)
    goal_minutes: Mapped[int] = mapped_column(SmallInteger, nullable=False)


class ReminderFrequency(StrEnum):
    DAILY = "daily"  # at most one learning reminder a day
    FEWER = "fewer"  # at most one every three days
    OFF = "off"


class ReminderSettings(Timestamps, Base):
    """When learning reminders may come (PRD GAM-FR-06). No row means the defaults: daily at
    19:00, quiet from 22:00 to 07:00 in the learner's time zone."""

    __tablename__ = "reminder_settings"
    __table_args__ = ({"schema": SCHEMA},)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    frequency: Mapped[ReminderFrequency] = mapped_column(
        str_enum(ReminderFrequency, "frequency", 8),
        default=ReminderFrequency.DAILY,
        nullable=False,
    )
    remind_at: Mapped[time] = mapped_column(Time, default=time(19, 0), nullable=False)
    quiet_from: Mapped[time] = mapped_column(Time, default=time(22, 0), nullable=False)
    quiet_until: Mapped[time] = mapped_column(Time, default=time(7, 0), nullable=False)
    # A short summary of last week every Monday (PRD ANL-FR-05), in the app and as a push.
    weekly_summary: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true"), nullable=False
    )
