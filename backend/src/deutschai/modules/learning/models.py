import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.modules.content.models import ErrorCategory
from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey, str_enum

SCHEMA = "learning"
USERS = "identity.users.id"


class Client(StrEnum):
    WEB = "web"
    ANDROID = "android"
    IOS = "ios"


class AttemptStatus(StrEnum):
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"


class ProgressStatus(StrEnum):
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class MistakeSource(StrEnum):
    EXERCISE = "exercise"
    WRITING = "writing"
    SPEAKING = "speaking"
    TUTOR = "tutor"


class LearningSession(UUIDPrimaryKey, CreatedAt, Base):
    """A period of study on one device (start and end reported by the client)."""

    __tablename__ = "learning_sessions"
    __table_args__ = (
        UniqueConstraint("id", "user_id"),  # target of composite foreign keys
        CheckConstraint("ended_at IS NULL OR ended_at >= started_at", name="ends_after_start"),
        CheckConstraint(
            "(ended_at IS NULL) = (duration_seconds IS NULL)", name="duration_when_ended"
        ),
        CheckConstraint("duration_seconds >= 0", name="duration_non_negative"),
        Index("ix_learning_sessions_user_started", "user_id", text("started_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    client: Mapped[Client] = mapped_column(str_enum(Client, "client", 8), nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    duration_seconds: Mapped[int | None] = mapped_column(Integer)


class ExerciseAttempt(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "exercise_attempts"
    __table_args__ = (
        UniqueConstraint("id", "user_id"),
        # A session can only be linked by its owner (composite key includes user_id).
        ForeignKeyConstraint(
            ["session_id", "user_id"],
            [f"{SCHEMA}.learning_sessions.id", f"{SCHEMA}.learning_sessions.user_id"],
            name="fk_exercise_attempts_session_owner",
        ),
        CheckConstraint(
            "(status = 'submitted') = (submitted_at IS NOT NULL)",
            name="submitted_at_when_submitted",
        ),
        CheckConstraint(
            "score_points IS NULL OR (score_points >= 0 AND score_points <= max_points)",
            name="score_within_max",
        ),
        CheckConstraint(
            "score_percent IS NULL OR score_percent BETWEEN 0 AND 100", name="percent_range"
        ),
        Index(
            "ix_exercise_attempts_user_exercise", "user_id", "exercise_id", text("started_at DESC")
        ),
        Index("ix_exercise_attempts_exercise", "exercise_id"),
        Index("ix_exercise_attempts_session", "session_id"),
        # At most one unfinished attempt per learner and exercise.
        Index(
            "uq_exercise_attempts_one_in_progress",
            "user_id",
            "exercise_id",
            unique=True,
            postgresql_where=text("status = 'in_progress'"),
        ),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.exercises.id", ondelete="RESTRICT"), nullable=False
    )
    session_id: Mapped[uuid.UUID | None] = mapped_column()
    status: Mapped[AttemptStatus] = mapped_column(
        str_enum(AttemptStatus, "status", 16), default=AttemptStatus.IN_PROGRESS, nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    score_points: Mapped[int | None] = mapped_column(Integer)
    max_points: Mapped[int | None] = mapped_column(Integer)
    score_percent: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    passed: Mapped[bool | None] = mapped_column(Boolean)
    pending_review_count: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)


class QuestionResponse(UUIDPrimaryKey, CreatedAt, Base):
    __tablename__ = "question_responses"
    __table_args__ = (
        UniqueConstraint("attempt_id", "question_id"),
        ForeignKeyConstraint(
            ["attempt_id", "user_id"],
            [f"{SCHEMA}.exercise_attempts.id", f"{SCHEMA}.exercise_attempts.user_id"],
            ondelete="CASCADE",
            name="fk_question_responses_attempt_owner",
        ),
        CheckConstraint("points_awarded >= 0", name="points_non_negative"),
        Index("ix_question_responses_question", "question_id"),
        {"schema": SCHEMA},
    )

    attempt_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.questions.id", ondelete="RESTRICT"), nullable=False
    )
    response: Mapped[dict[str, Any] | None] = mapped_column(
        JSONB(none_as_null=True)
    )  # NULL: not answered
    is_correct: Mapped[bool | None] = mapped_column(Boolean)  # NULL: needs review
    points_awarded: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)


class LessonProgress(Timestamps, Base):
    __tablename__ = "lesson_progress"
    __table_args__ = (
        CheckConstraint("progress_percent BETWEEN 0 AND 100", name="percent_range"),
        CheckConstraint(
            "(status = 'completed') = (completed_at IS NOT NULL)",
            name="completed_at_when_completed",
        ),
        CheckConstraint(
            "status <> 'completed' OR progress_percent = 100", name="completed_is_full"
        ),
        Index("ix_lesson_progress_lesson", "lesson_id"),
        Index("ix_lesson_progress_user_activity", "user_id", text("last_activity_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    lesson_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.lessons.id", ondelete="RESTRICT"), primary_key=True
    )
    status: Mapped[ProgressStatus] = mapped_column(
        str_enum(ProgressStatus, "status", 16), nullable=False
    )
    progress_percent: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class LearnerMistake(UUIDPrimaryKey, CreatedAt, Base):
    """One mistake event, feeding the learner's error profile (PRD ANL-FR-03)."""

    __tablename__ = "learner_mistakes"
    __table_args__ = (
        ForeignKeyConstraint(
            ["attempt_id", "user_id"],
            [f"{SCHEMA}.exercise_attempts.id", f"{SCHEMA}.exercise_attempts.user_id"],
            ondelete="CASCADE",
            name="fk_learner_mistakes_attempt_owner",
        ),
        CheckConstraint(
            "resolved_at IS NULL OR resolved_at >= occurred_at", name="resolved_after_occurred"
        ),
        Index("ix_learner_mistakes_user_category", "user_id", "category", text("occurred_at DESC")),
        Index(
            "ix_learner_mistakes_user_unresolved",
            "user_id",
            text("occurred_at DESC"),
            postgresql_where=text("resolved_at IS NULL"),
        ),
        Index("ix_learner_mistakes_attempt", "attempt_id"),
        Index("ix_learner_mistakes_question", "question_id"),
        Index("ix_learner_mistakes_grammar_topic", "grammar_topic_id"),
        Index("ix_learner_mistakes_vocabulary_item", "vocabulary_item_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    source: Mapped[MistakeSource] = mapped_column(
        str_enum(MistakeSource, "source", 16), nullable=False
    )
    category: Mapped[ErrorCategory] = mapped_column(
        str_enum(ErrorCategory, "category", 24), nullable=False
    )
    attempt_id: Mapped[uuid.UUID | None] = mapped_column()
    question_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("content.questions.id", ondelete="SET NULL")
    )
    grammar_topic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("content.grammar_topics.id", ondelete="SET NULL")
    )
    vocabulary_item_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("content.vocabulary_items.id", ondelete="SET NULL")
    )
    learner_text: Mapped[str | None] = mapped_column(String(2000))
    expected_text: Mapped[str | None] = mapped_column(String(2000))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


# --- Vocabulary review (spaced repetition) and collections ------------------------------------


class CardKind(StrEnum):
    MEANING = "meaning"  # see the German word, recall the meaning (self-rated)
    ARTICLE = "article"  # see a noun, choose der, die or das (checked by the server)


class Rating(StrEnum):
    AGAIN = "again"
    HARD = "hard"
    GOOD = "good"
    EASY = "easy"


class ReviewCard(UUIDPrimaryKey, CreatedAt, Base):
    """One learner's memory of one word, in one direction. Scheduled by learning.srs."""

    __tablename__ = "review_cards"
    __table_args__ = (
        UniqueConstraint("user_id", "vocabulary_item_id", "kind"),
        UniqueConstraint("id", "user_id"),
        CheckConstraint("interval_minutes >= 0", name="interval_non_negative"),
        CheckConstraint("ease_permille BETWEEN 1300 AND 5000", name="ease_range"),
        CheckConstraint("repetitions >= 0 AND lapses >= 0", name="counts_non_negative"),
        Index("ix_review_cards_user_due", "user_id", "due_at"),
        Index("ix_review_cards_vocabulary_item", "vocabulary_item_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    vocabulary_item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.vocabulary_items.id", ondelete="RESTRICT"), nullable=False
    )
    kind: Mapped[CardKind] = mapped_column(str_enum(CardKind, "kind", 16), nullable=False)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    interval_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ease_permille: Mapped[int] = mapped_column(SmallInteger, default=2500, nullable=False)
    repetitions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lapses: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ReviewLog(UUIDPrimaryKey, Base):
    """Every review, for history and for checking the scheduler."""

    __tablename__ = "review_logs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["card_id", "user_id"],
            [f"{SCHEMA}.review_cards.id", f"{SCHEMA}.review_cards.user_id"],
            ondelete="CASCADE",
            name="fk_review_logs_card_owner",
        ),
        Index("ix_review_logs_user_reviewed", "user_id", text("reviewed_at DESC")),
        Index("ix_review_logs_card", "card_id"),
        {"schema": SCHEMA},
    )

    card_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    rating: Mapped[Rating] = mapped_column(str_enum(Rating, "rating", 8), nullable=False)
    answer: Mapped[str | None] = mapped_column(String(40))  # article cards: what was chosen
    interval_before_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    interval_after_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    reviewed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class VocabularyCollection(UUIDPrimaryKey, Timestamps, Base):
    """A learner's own word list, such as "Hospital words"."""

    __tablename__ = "vocabulary_collections"
    __table_args__ = (
        UniqueConstraint("user_id", "name"),
        UniqueConstraint("id", "user_id"),
        CheckConstraint("char_length(btrim(name)) BETWEEN 1 AND 80", name="name_length"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)


class CollectionItem(Base):
    __tablename__ = "collection_items"
    __table_args__ = (
        ForeignKeyConstraint(
            ["collection_id", "user_id"],
            [f"{SCHEMA}.vocabulary_collections.id", f"{SCHEMA}.vocabulary_collections.user_id"],
            ondelete="CASCADE",
            name="fk_collection_items_collection_owner",
        ),
        Index("ix_collection_items_vocabulary_item", "vocabulary_item_id"),
        {"schema": SCHEMA},
    )

    collection_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    vocabulary_item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.vocabulary_items.id", ondelete="RESTRICT"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class AudioProgress(Timestamps, Base):
    """How far a learner has listened to a recording (phase 12): plays, furthest position,
    when they first heard it to the end, and the speed they last used."""

    __tablename__ = "audio_progress"
    __table_args__ = (
        CheckConstraint("plays >= 0", name="plays_non_negative"),
        CheckConstraint("position_ms >= 0 AND max_position_ms >= 0", name="positions_non_negative"),
        CheckConstraint("last_rate BETWEEN 0.5 AND 2.0", name="rate_range"),
        Index("ix_audio_progress_user_updated", "user_id", text("updated_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    audio_asset_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("content.audio_assets.id", ondelete="CASCADE"), primary_key=True
    )
    plays: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    position_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_position_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_rate: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SyncEvent(Base):
    """A learning event made offline on a device and uploaded later (ADR-014, docs/OFFLINE.md).

    The id is generated on the device, so uploading the same event twice applies it once: the
    stored outcome is returned again. ``occurred_at`` is when it happened on the device (capped at
    the time it arrived); ``result`` is what the server answered.
    """

    __tablename__ = "sync_events"
    __table_args__ = (
        CheckConstraint("status IN ('applied', 'skipped', 'rejected')", name="status_known"),
        CheckConstraint("jsonb_typeof(result) = 'object'", name="result_is_object"),
        Index("ix_sync_events_user_received", "user_id", text("received_at DESC")),
        {"schema": SCHEMA},
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(40), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # applied: done; skipped: already true or overtaken (reviewed on another device);
    # rejected: invalid (unknown exercise, wrong answer shape) and never retried.
    status: Mapped[str] = mapped_column(String(10), nullable=False)
    result: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
