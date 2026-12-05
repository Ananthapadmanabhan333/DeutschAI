import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Index, String, Text, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, Timestamps, UUIDPrimaryKey, str_enum

SCHEMA = "quality"
USERS = "identity.users.id"


class ReportFeature(StrEnum):
    TUTOR = "tutor"
    WRITING = "writing"
    SPEAKING = "speaking"


class ReportCategory(StrEnum):
    WRONG_GERMAN = "wrong_german"  # the AI's German is wrong
    WRONG_EXPLANATION = "wrong_explanation"
    WRONG_SCORE = "wrong_score"  # a score or correction seems unfair
    MISHEARD = "misheard"  # speech recognition heard something else
    UNCLEAR = "unclear"
    INAPPROPRIATE = "inappropriate"
    OTHER = "other"


class ReportStatus(StrEnum):
    NEW = "new"
    IN_REVIEW = "in_review"
    FIXED = "fixed"  # a content, prompt or gold-set change was made
    NOT_A_PROBLEM = "not_a_problem"
    DUPLICATE = "duplicate"


class AIReport(UUIDPrimaryKey, Timestamps, Base):
    """A learner's report that an AI answer looks wrong, with a snapshot of the answer and how
    it was made (model, prompt version, input, output) taken when it was reported."""

    __tablename__ = "reports"
    __table_args__ = (
        UniqueConstraint("user_id", "feature", "source_id", name="one_report_per_answer"),
        Index("ix_reports_status_created", "status", text("created_at DESC")),
        Index("ix_reports_user", "user_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    feature: Mapped[ReportFeature] = mapped_column(
        str_enum(ReportFeature, "feature", 16), nullable=False
    )
    source_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    category: Mapped[ReportCategory] = mapped_column(
        str_enum(ReportCategory, "category", 24), nullable=False
    )
    comment: Mapped[str | None] = mapped_column(String(1000))
    context: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    status: Mapped[ReportStatus] = mapped_column(
        str_enum(ReportStatus, "status", 16), default=ReportStatus.NEW, nullable=False
    )
    handled_by: Mapped[uuid.UUID | None] = mapped_column()
    resolution_note: Mapped[str | None] = mapped_column(Text)
    fix_link: Mapped[str | None] = mapped_column(String(500))
    reply: Mapped[str | None] = mapped_column(String(1000))
    replied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class FeedbackKind(StrEnum):
    BUG = "bug"  # something doesn't work
    IDEA = "idea"  # a suggestion
    CONTENT = "content"  # a mistake in a lesson, exercise or recording
    OTHER = "other"


class FeedbackApp(StrEnum):
    WEB = "web"
    ANDROID = "android"
    IOS = "ios"


class FeedbackStatus(StrEnum):
    NEW = "new"
    IN_REVIEW = "in_review"
    RESOLVED = "resolved"  # fixed, or answered
    NOT_ACTIONABLE = "not_actionable"


class Feedback(UUIDPrimaryKey, Timestamps, Base):
    """In-app feedback and bug reports during the beta (docs/LAUNCH.md). The message is the
    learner's own words; it leaves with their account."""

    __tablename__ = "feedback"
    __table_args__ = (
        Index("ix_feedback_status_created", "status", text("created_at DESC")),
        Index("ix_feedback_user", "user_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[FeedbackKind] = mapped_column(str_enum(FeedbackKind, "kind", 16), nullable=False)
    message: Mapped[str] = mapped_column(String(2000), nullable=False)
    page: Mapped[str | None] = mapped_column(String(200))
    app: Mapped[FeedbackApp] = mapped_column(str_enum(FeedbackApp, "app", 8), nullable=False)
    app_version: Mapped[str | None] = mapped_column(String(32))
    status: Mapped[FeedbackStatus] = mapped_column(
        str_enum(FeedbackStatus, "status", 16), default=FeedbackStatus.NEW, nullable=False
    )
    handled_by: Mapped[uuid.UUID | None] = mapped_column()
    staff_note: Mapped[str | None] = mapped_column(Text)
