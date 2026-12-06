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


# --- gamification (animation stage 10, docs/animation/ANIMATION_ARCHITECTURE.md) -------------


class XpLedgerEntry(Base):
    """XP one learner earned on one local day from one source (``rules.SOURCES``).

    Derived on the server from checked activity counts and quest completions, never from a
    client: recalculating a day updates its rows in place (unique on user, day and source),
    so reprocessing or late offline sync can't add XP twice. ``updated_at`` records when a
    row last changed, as its audit trail.
    """

    __tablename__ = "xp_ledger"
    __table_args__ = (
        CheckConstraint("xp >= 0", name="xp_not_negative"),
        CheckConstraint("source ~ '^[a-z_]{2,20}$'", name="source_format"),
        Index("ix_xp_ledger_day", "day"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    source: Mapped[str] = mapped_column(String(20), primary_key=True)
    xp: Mapped[int] = mapped_column(nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class QuestPeriod(StrEnum):
    DAILY = "daily"
    WEEKLY = "weekly"


class QuestDefinition(UUIDPrimaryKey, Timestamps, Base):
    """A quest in the catalogue. What completes it is in ``rules.QUESTS``; staff can retire
    one here. Seeded by migration 0018."""

    __tablename__ = "quest_definitions"
    __table_args__ = (
        CheckConstraint("code ~ '^[a-z0-9_]{2,60}$'", name="code_format"),
        CheckConstraint("target > 0", name="target_positive"),
        CheckConstraint("xp BETWEEN 1 AND 200", name="xp_range"),
        {"schema": SCHEMA},
    )

    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    period: Mapped[QuestPeriod] = mapped_column(str_enum(QuestPeriod, "period", 8), nullable=False)
    target: Mapped[int] = mapped_column(nullable=False)
    xp: Mapped[int] = mapped_column(nullable=False)
    status: Mapped[AchievementStatus] = mapped_column(
        str_enum(AchievementStatus, "status", 16), default=AchievementStatus.ACTIVE, nullable=False
    )


class QuestCompletion(Base):
    """A quest completed in one period (``2026-12-06`` or ``2026-W49``): its bonus is granted
    once, because the key is (user, quest, period). ``day`` is the local day the bonus counts
    on in the ledger."""

    __tablename__ = "quest_completions"
    __table_args__ = (
        CheckConstraint("xp >= 0", name="xp_not_negative"),
        Index("ix_quest_completions_user_day", "user_id", "day"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    quest_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.quest_definitions.id", ondelete="RESTRICT"), primary_key=True
    )
    period_key: Mapped[str] = mapped_column(String(10), primary_key=True)
    day: Mapped[date] = mapped_column(Date, nullable=False)
    xp: Mapped[int] = mapped_column(nullable=False)
    completed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class LeaderboardMember(Base):
    """A learner who chose to join the weekly leaderboard (off until they do). Shown only by
    a generated pseudonym; ``league`` is their level, so they compete with learners at it.
    Leaving deletes the row."""

    __tablename__ = "leaderboard_members"
    __table_args__ = (
        CheckConstraint("league IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')", name="league_level"),
        Index("ix_leaderboard_members_league", "league"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    alias: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    league: Mapped[str] = mapped_column(String(2), nullable=False)
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
