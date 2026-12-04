import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey

SCHEMA = "exams"
USERS = "identity.users.id"
PAPERS = "content.exam_papers.id"


def _json(default: str) -> Any:
    return mapped_column(JSONB, nullable=False, server_default=text(f"'{default}'::jsonb"))


class ExamPlan(Timestamps, Base):
    """The exam a learner is preparing for: its format, the date and, for a re-sit, the
    modules to focus on (PRD EXM-FR-07, EXM-FR-10)."""

    __tablename__ = "plans"
    __table_args__ = (
        CheckConstraint("jsonb_typeof(focus_modules) = 'array'", name="focus_is_array"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    blueprint_id: Mapped[str] = mapped_column(String(40), nullable=False)
    exam_date: Mapped[date | None] = mapped_column(Date)
    # Empty: every module. Otherwise only these (a re-sit after failing some modules).
    focus_modules: Mapped[list[str]] = _json("[]")


class ExamAttempt(UUIDPrimaryKey, CreatedAt, Base):
    """A mock exam (timed, in the paper's blocks) or a practice part (untimed, with
    explanations). ``result`` is written when the attempt is completed."""

    __tablename__ = "attempts"
    __table_args__ = (
        CheckConstraint("mode IN ('mock', 'practice')", name="mode_known"),
        CheckConstraint("status IN ('in_progress', 'completed', 'abandoned')", name="status_known"),
        CheckConstraint("jsonb_typeof(modules) = 'array'", name="modules_is_array"),
        CheckConstraint(
            "(status = 'completed') = (completed_at IS NOT NULL)", name="completed_when_done"
        ),
        Index("ix_exam_attempts_user_created", "user_id", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    paper_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(PAPERS, ondelete="RESTRICT"), nullable=False
    )
    blueprint: Mapped[str] = mapped_column(String(60), nullable=False)  # "goethe_a1@1"
    mode: Mapped[str] = mapped_column(String(10), nullable=False)
    # The modules included: all of them, the focus modules of a re-sit, or one for practice.
    modules: Mapped[list[str]] = _json("[]")
    # Practice only: the single part practised.
    part_key: Mapped[str | None] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="in_progress")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    result: Mapped[dict[str, Any] | None] = mapped_column(JSONB)


class AttemptBlock(Timestamps, Base):
    """One timed block of an attempt. The deadline is set by the server when the block
    starts; answers sent after it are refused, and a block past its deadline is closed with
    what was saved (PRD EXM-NFR-02)."""

    __tablename__ = "attempt_blocks"
    __table_args__ = (
        CheckConstraint("jsonb_typeof(answers) = 'object'", name="answers_is_object"),
        CheckConstraint("jsonb_typeof(plays) = 'object'", name="plays_is_object"),
        CheckConstraint("jsonb_typeof(scores) = 'object'", name="scores_is_object"),
        {"schema": SCHEMA},
    )

    attempt_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.attempts.id", ondelete="CASCADE"), primary_key=True
    )
    block_key: Mapped[str] = mapped_column(String(40), primary_key=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    deadline_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # {item_id: response} for items; {part_key: {"text": ...}} for writing parts.
    answers: Mapped[dict[str, Any]] = _json("{}")
    # {audio_id: times played}, so a reload can't reset the play limit.
    plays: Mapped[dict[str, int]] = _json("{}")
    # Productive parts scored as they are done or when the block closes:
    # {part_key: {"points", "max", "status", "source_id", ...}}.
    scores: Mapped[dict[str, Any]] = _json("{}")


class ReportedResult(UUIDPrimaryKey, Timestamps, Base):
    """An official result a learner chose to report (PRD EXM-FR-09). Kept apart from
    practice data, with the consent it was given under, and used only in aggregate to
    calibrate readiness (EXM-NFR-05)."""

    __tablename__ = "reported_results"
    __table_args__ = (
        CheckConstraint(
            "verification IN ('unverified', 'verified', 'rejected')", name="verification_known"
        ),
        CheckConstraint("jsonb_typeof(modules) = 'object'", name="modules_is_object"),
        Index("ix_reported_results_blueprint", "blueprint_id", "verification"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    blueprint_id: Mapped[str] = mapped_column(String(40), nullable=False)
    exam_date: Mapped[date] = mapped_column(Date, nullable=False)
    # {module_key: {"points": float | null, "max": float | null, "passed": bool}}
    modules: Mapped[dict[str, Any]] = _json("{}")
    consent_version: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    verification: Mapped[str] = mapped_column(String(12), nullable=False, default="unverified")
    verified_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    staff_note: Mapped[str | None] = mapped_column(Text)


class Calibration(UUIDPrimaryKey, CreatedAt, Base):
    """One run of the calibration rule for an exam module (PRD EXM-FR-11): how many verified
    real results matched earlier mocks, their rank correlation, and the label that follows."""

    __tablename__ = "calibrations"
    __table_args__ = (
        CheckConstraint("status IN ('practice', 'calibrated')", name="status_known"),
        Index("ix_calibrations_module", "blueprint_id", "module_key", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    blueprint_id: Mapped[str] = mapped_column(String(40), nullable=False)
    module_key: Mapped[str] = mapped_column(String(40), nullable=False)
    matched: Mapped[int] = mapped_column(nullable=False)
    rho: Mapped[float | None] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(12), nullable=False)
    # Half-width of the band around a readiness estimate, in percentage points.
    band_percent: Mapped[float | None] = mapped_column(Float)


class Checkpoint(UUIDPrimaryKey, Timestamps, Base):
    """A mock oral exam with a human examiner (PRD EXM-FR-08): requested by the learner,
    scheduled by staff, delivered by video call, reported by the examiner."""

    __tablename__ = "checkpoints"
    __table_args__ = (
        CheckConstraint(
            "status IN ('requested', 'scheduled', 'completed', 'cancelled')", name="status_known"
        ),
        CheckConstraint("jsonb_typeof(scores) = 'object'", name="scores_is_object"),
        CheckConstraint(
            "(status = 'scheduled') <= (scheduled_at IS NOT NULL)", name="scheduled_has_time"
        ),
        Index("ix_checkpoints_status", "status", "created_at"),
        Index("ix_checkpoints_user", "user_id", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    blueprint_id: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="requested")
    availability: Mapped[str] = mapped_column(Text, nullable=False)  # the learner's words
    time_zone: Mapped[str] = mapped_column(String(60), nullable=False)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    meeting_url: Mapped[str | None] = mapped_column(String(500))
    examiner_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))
    # {part_key: points}, on the blueprint's speaking parts.
    scores: Mapped[dict[str, Any]] = _json("{}")
    report: Mapped[str | None] = mapped_column(Text)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    staff_note: Mapped[str | None] = mapped_column(Text)
