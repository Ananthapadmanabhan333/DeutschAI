import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, Index, String, Uuid, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.ids import uuid7
from deutschai.platform.models import Base

SCHEMA = "ops"


class AuditEvent(Base):
    """One staff action that changed data, or a read of a learner's personal data (PRD
    CMS-FR-14). Rows are never changed or deleted: the database refuses UPDATE, DELETE and
    TRUNCATE on this table. Actor and target are IDs without foreign keys, so the record
    outlives the accounts it mentions."""

    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_audit_events_occurred", text("occurred_at DESC")),
        Index("ix_audit_events_actor", "actor_id", text("occurred_at DESC")),
        Index("ix_audit_events_target", "target_id", text("occurred_at DESC")),
        {"schema": SCHEMA},
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid7)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    actor_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    actor_roles: Mapped[list[str]] = mapped_column(JSONB, nullable=False)
    # "PUT /v1/admin/users/{user_id}/roles/{role}" or a named read such as "support.view".
    action: Mapped[str] = mapped_column(String(200), nullable=False)
    path: Mapped[str] = mapped_column(String(500), nullable=False)
    target_id: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    params: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    reason: Mapped[str | None] = mapped_column(String(500))
    body: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    request_id: Mapped[str | None] = mapped_column(String(128))


class ConfigValue(Base):
    """A runtime setting changed in the console (docs/OPERATIONS.md). Keys and their types
    are defined in code; the value overrides the deployment's default."""

    __tablename__ = "config_values"
    __table_args__ = ({"schema": SCHEMA},)

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[Any] = mapped_column(JSONB, nullable=False)
    updated_by: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
