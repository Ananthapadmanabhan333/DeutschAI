"""Analytics tables (docs/ANALYTICS.md).

Events are stored against a random analytics ID (``subjects``), never the user ID, so people
reading events can't tell who did what without the separate subjects table, which only the
deletion cascade and data exports use. Deleting a user deletes their subject and events.
"""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, UUIDPrimaryKey

SCHEMA = "analytics"
USERS = "identity.users.id"


class Subject(UUIDPrimaryKey, CreatedAt, Base):
    """A learner's random analytics ID. Its ``id`` is what events carry."""

    __tablename__ = "subjects"
    __table_args__ = ({"schema": SCHEMA},)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), unique=True, nullable=False
    )


class Consent(Base):
    """Whether the learner allows product events (X-NFR-19). No row: not asked yet, so none
    are stored."""

    __tablename__ = "consents"
    __table_args__ = ({"schema": SCHEMA},)

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), primary_key=True
    )
    granted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    version: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Event(UUIDPrimaryKey, Base):
    """One product event from the apps, checked against the taxonomy (``taxonomy.py``): only
    enumerated values and IDs, never free text, audio or contact details (ANL-FR-06)."""

    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("name ~ '^[a-z_]{3,60}$'", name="name_format"),
        CheckConstraint("platform IN ('web', 'android', 'ios')", name="platform_known"),
        CheckConstraint("jsonb_typeof(props) = 'object'", name="props_object"),
        Index("ix_events_name_time", "name", text("occurred_at DESC")),
        Index("ix_events_subject_time", "subject_id", text("occurred_at DESC")),
        {"schema": SCHEMA},
    )

    subject_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.subjects.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(60), nullable=False)
    platform: Mapped[str] = mapped_column(String(10), nullable=False)
    app_version: Mapped[str | None] = mapped_column(String(20))
    props: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
