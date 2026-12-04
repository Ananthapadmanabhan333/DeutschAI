import uuid
from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, SmallInteger, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, UUIDPrimaryKey

SCHEMA = "writing"
USERS = "identity.users.id"


class WritingSubmission(UUIDPrimaryKey, CreatedAt, Base):
    """A learner's text and its AI evaluation on a versioned rubric. Stored only once the
    evaluation succeeded and passed the rubric checks."""

    __tablename__ = "submissions"
    __table_args__ = (
        CheckConstraint("char_length(text) BETWEEN 1 AND 6000", name="text_length"),
        CheckConstraint("points BETWEEN 0 AND max_points", name="points_in_range"),
        CheckConstraint("word_count >= 0", name="word_count_non_negative"),
        CheckConstraint("jsonb_typeof(evaluation) = 'object'", name="evaluation_is_object"),
        Index("ix_writing_submissions_user_created", "user_id", text("created_at DESC")),
        Index("ix_writing_submissions_parent", "parent_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    task_id: Mapped[str] = mapped_column(String(80), nullable=False)
    exam: Mapped[str] = mapped_column(String(16), nullable=False)
    level: Mapped[str] = mapped_column(String(2), nullable=False)
    text_type: Mapped[str] = mapped_column(String(60), nullable=False)
    rubric_id: Mapped[str] = mapped_column(String(40), nullable=False)
    rubric_version: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    rubric_hash: Mapped[str] = mapped_column(String(16), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    word_count: Mapped[int] = mapped_column(Integer, nullable=False)
    points: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    max_points: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    # The validated WritingEvaluation (outputs.py).
    evaluation: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(80), nullable=False)
    # A rewrite of an earlier submission, so progress on the same task can be shown.
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.submissions.id", ondelete="SET NULL")
    )
