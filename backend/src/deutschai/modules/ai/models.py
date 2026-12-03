"""The AI call ledger: one row per provider attempt, metadata only.

No prompt, learner text or model answer is stored here (SYSTEM_ARCHITECTURE 7.11). Feature
modules that keep conversations (the tutor) store those themselves, under their own retention.
"""

import uuid
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.modules.ai.types import Provider
from deutschai.platform.models import Base, UUIDPrimaryKey, str_enum

SCHEMA = "ai"


class CallStatus(StrEnum):
    OK = "ok"
    RATE_LIMITED = "rate_limited"
    TIMEOUT = "timeout"
    PROVIDER_DOWN = "provider_down"
    CONTENT_BLOCKED = "content_blocked"
    INVALID_OUTPUT = "invalid_output"
    TRUNCATED = "truncated"
    BAD_REQUEST = "bad_request"
    AUTH = "auth"
    CIRCUIT_OPEN = "circuit_open"  # skipped without calling the provider


class AiCall(UUIDPrimaryKey, Base):
    __tablename__ = "calls"
    __table_args__ = (
        CheckConstraint("input_tokens >= 0 AND output_tokens >= 0", name="tokens_not_negative"),
        CheckConstraint(
            "reasoning_tokens >= 0 AND cached_input_tokens >= 0", name="token_details_not_negative"
        ),
        CheckConstraint("estimated_cost_usd >= 0", name="cost_not_negative"),
        CheckConstraint("attempt >= 1 AND route_index >= 0", name="positions_positive"),
        Index("ix_calls_user_created", "user_id", text("created_at DESC")),
        Index("ix_calls_task_created", "task", text("created_at DESC")),
        Index("ix_calls_created", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # Kept for cost accounting after an account is deleted, but no longer linked to a person.
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("identity.users.id", ondelete="SET NULL")
    )
    request_id: Mapped[str | None] = mapped_column(String(64))
    feature: Mapped[str] = mapped_column(String(64), nullable=False)
    task: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt_id: Mapped[str] = mapped_column(String(120), nullable=False)
    prompt_version: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    prompt_hash: Mapped[str] = mapped_column(String(16), nullable=False)
    provider: Mapped[Provider] = mapped_column(str_enum(Provider, "provider"), nullable=False)
    model: Mapped[str] = mapped_column(String(80), nullable=False)
    route_index: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    attempt: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    approved_route: Mapped[bool] = mapped_column(Boolean, nullable=False)
    streamed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[CallStatus] = mapped_column(str_enum(CallStatus, "status"), nullable=False)
    error: Mapped[str | None] = mapped_column(String(300))
    input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reasoning_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cached_input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # USD, from the price table in config/models.yaml: an estimate until reconciled.
    estimated_cost_usd: Mapped[Decimal] = mapped_column(
        Numeric(12, 8), nullable=False, default=Decimal(0)
    )
    latency_ms: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    provider_request_id: Mapped[str | None] = mapped_column(String(120))
    redactions: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=0)
    injection_suspected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
