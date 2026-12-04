import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, UUIDPrimaryKey, str_enum

SCHEMA = "insights"
USERS = "identity.users.id"


class Arm(StrEnum):
    """Which practice a session gives: chosen from the learner model, or at random."""

    PERSONALISED = "personalised"
    GENERAL = "general"


class PracticeSession(UUIDPrimaryKey, CreatedAt, Base):
    """An ungraded practice set built from exercises the learner has already done."""

    __tablename__ = "practice_sessions"
    __table_args__ = (
        UniqueConstraint("id", "user_id"),
        CheckConstraint("item_count BETWEEN 1 AND 20", name="item_count_range"),
        CheckConstraint("correct_count BETWEEN 0 AND item_count", name="correct_in_range"),
        CheckConstraint(
            "completed_at IS NULL OR completed_at >= created_at", name="completed_after_created"
        ),
        Index("ix_practice_sessions_user_created", "user_id", "created_at"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    arm: Mapped[Arm] = mapped_column(str_enum(Arm, "arm", 16), nullable=False)
    # The grammar topic the learner asked to focus on, if any.
    focus_topic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("content.grammar_topics.id", ondelete="SET NULL")
    )
    item_count: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    correct_count: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PracticeItem(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "practice_items"
    __table_args__ = (
        ForeignKeyConstraint(
            ["session_id", "user_id"],
            [f"{SCHEMA}.practice_sessions.id", f"{SCHEMA}.practice_sessions.user_id"],
            ondelete="CASCADE",
            name="fk_practice_items_session_owner",
        ),
        UniqueConstraint("session_id", "position"),
        UniqueConstraint("session_id", "question_id"),
        CheckConstraint("position BETWEEN 1 AND 20", name="position_range"),
        CheckConstraint("(answered_at IS NULL) = (is_correct IS NULL)", name="answered_has_result"),
        Index("ix_practice_items_user_answered", "user_id", "answered_at"),
        Index("ix_practice_items_question", "question_id"),
        {"schema": SCHEMA},
    )

    session_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.questions.id", ondelete="CASCADE"), nullable=False
    )
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    reason: Mapped[str] = mapped_column(String(300), nullable=False)  # why it was chosen
    grammar_topic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("content.grammar_topics.id", ondelete="SET NULL")
    )
    response: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    is_correct: Mapped[bool | None] = mapped_column(Boolean)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ExperimentAssignment(Base):
    """Which arm of an experiment a learner is in, fixed at first exposure, with the
    baseline measured then (so outcomes are never compared against hindsight)."""

    __tablename__ = "experiment_assignments"
    __table_args__ = (
        CheckConstraint("experiment ~ '^[a-z0-9_]{3,64}$'", name="experiment_format"),
        Index("ix_experiment_assignments_experiment", "experiment", "arm"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    experiment: Mapped[str] = mapped_column(String(64), primary_key=True)
    arm: Mapped[Arm] = mapped_column(str_enum(Arm, "arm", 16), nullable=False)
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # {"weak_topic_ids": [...], "answers": n, "accuracy": x}: the learner model at assignment.
    baseline: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    note: Mapped[str | None] = mapped_column(Text)
