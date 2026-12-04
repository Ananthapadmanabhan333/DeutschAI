import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey

SCHEMA = "speech"
USERS = "identity.users.id"


class SpeechConsent(Timestamps, Base):
    """The learner's consent to voice processing (required to record at all) and, separately,
    to keeping recordings for replay. Withdrawing deletes the kept recordings."""

    __tablename__ = "consents"
    __table_args__ = ({"schema": SCHEMA},)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    processing: Mapped[bool] = mapped_column(Boolean, nullable=False)
    keep_recordings: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # The version of the consent text the learner agreed to (schemas.CONSENT_VERSION).
    version: Mapped[int] = mapped_column(SmallInteger, nullable=False)


class SpeechAttempt(UUIDPrimaryKey, CreatedAt, Base):
    """One recording, scored: a read or repeated sentence, or an answer to a speaking task."""

    __tablename__ = "attempts"
    __table_args__ = (
        CheckConstraint(
            "kind IN ('pronunciation', 'repeat', 'task', 'shadowing')", name="kind_known"
        ),
        CheckConstraint("outcome IN ('scored', 'repeat', 'no_speech')", name="outcome_known"),
        CheckConstraint("audio_ms > 0", name="audio_positive"),
        CheckConstraint(
            "clarity_percent IS NULL OR clarity_percent BETWEEN 0 AND 100", name="clarity_range"
        ),
        CheckConstraint("jsonb_typeof(result) = 'object'", name="result_is_object"),
        CheckConstraint(
            "(recording_key IS NULL) = (recording_expires_at IS NULL)", name="recording_expiry"
        ),
        Index("ix_speech_attempts_user_created", "user_id", text("created_at DESC")),
        Index(
            "ix_speech_attempts_recording_expiry",
            "recording_expires_at",
            postgresql_where=text("recording_key IS NOT NULL"),
        ),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    # The set id and sentence index ("sound_ue#2"), the task id, or for shadowing a lesson
    # recording, the audio asset id and segment index ("<uuid>#3").
    item_id: Mapped[str] = mapped_column(String(80), nullable=False)
    level: Mapped[str] = mapped_column(String(2), nullable=False)
    target_text: Mapped[str | None] = mapped_column(Text)
    transcript: Mapped[str] = mapped_column(Text, nullable=False)
    outcome: Mapped[str] = mapped_column(String(12), nullable=False)
    clarity_percent: Mapped[int | None] = mapped_column(SmallInteger)
    words_per_minute: Mapped[int | None] = mapped_column(SmallInteger)
    # assess.SentenceResult or assess.FreeSpeech, as JSON.
    result: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    # The validated SpeakingFeedback (task answers only), and what produced it.
    feedback: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    feedback_model: Mapped[str | None] = mapped_column(String(120))
    feedback_prompt_version: Mapped[str | None] = mapped_column(String(80))
    stt_model: Mapped[str] = mapped_column(String(80), nullable=False)
    audio_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    # Kept only with consent, in private object storage, until it expires.
    recording_key: Mapped[str | None] = mapped_column(String(200))
    recording_mime: Mapped[str | None] = mapped_column(String(60))
    recording_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SpeechUsage(UUIDPrimaryKey, CreatedAt, Base):
    """Audio seconds recognised for a learner, for the daily limit. Also counts recordings
    that were transcribed but not stored (role-play voice turns)."""

    __tablename__ = "usage"
    __table_args__ = (
        CheckConstraint("audio_ms > 0", name="audio_positive"),
        Index("ix_speech_usage_user_created", "user_id", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    purpose: Mapped[str] = mapped_column(String(20), nullable=False)
    audio_ms: Mapped[int] = mapped_column(Integer, nullable=False)
