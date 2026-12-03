import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey, str_enum

SCHEMA = "billing"
USERS = "identity.users.id"


class Provider(StrEnum):
    RAZORPAY = "razorpay"
    GOOGLE_PLAY = "google_play"
    APP_STORE = "app_store"
    SPONSOR = "sponsor"
    MANUAL = "manual"


class SubscriptionStatus(StrEnum):
    ACTIVE = "active"
    PAST_DUE = "past_due"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class PaymentStatus(StrEnum):
    PENDING = "pending"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    REFUNDED = "refunded"


class Subscription(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "subscriptions"
    __table_args__ = (
        UniqueConstraint("id", "user_id"),
        UniqueConstraint("provider", "provider_subscription_id"),
        CheckConstraint("plan_code ~ '^[a-z0-9_]{2,40}$'", name="plan_code_format"),
        CheckConstraint("current_period_end > current_period_start", name="period_order"),
        CheckConstraint(
            "status <> 'cancelled' OR (cancelled_at IS NOT NULL AND NOT auto_renews)",
            name="cancelled_consistency",
        ),
        Index("ix_subscriptions_user_created", "user_id", text("created_at DESC")),
        # At most one live subscription per learner.
        Index(
            "uq_subscriptions_one_live_per_user",
            "user_id",
            unique=True,
            postgresql_where=text("status IN ('active', 'past_due')"),
        ),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    plan_code: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[SubscriptionStatus] = mapped_column(
        str_enum(SubscriptionStatus, "status", 16), nullable=False
    )
    provider: Mapped[Provider] = mapped_column(str_enum(Provider, "provider", 16), nullable=False)
    provider_subscription_id: Mapped[str | None] = mapped_column(String(200))
    auto_renews: Mapped[bool] = mapped_column(Boolean, nullable=False)
    current_period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    current_period_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Payment(UUIDPrimaryKey, CreatedAt, Base):
    """Money is stored in minor units (paise for INR) as an integer, never as a float."""

    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("provider", "provider_payment_id"),
        ForeignKeyConstraint(
            ["subscription_id", "user_id"],
            [f"{SCHEMA}.subscriptions.id", f"{SCHEMA}.subscriptions.user_id"],
            name="fk_payments_subscription_owner",
        ),
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        CheckConstraint("currency ~ '^[A-Z]{3}$'", name="currency_iso4217"),
        CheckConstraint(
            "status NOT IN ('succeeded', 'refunded') OR paid_at IS NOT NULL",
            name="paid_at_when_paid",
        ),
        Index("ix_payments_user_created", "user_id", text("created_at DESC")),
        Index("ix_payments_subscription", "subscription_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    subscription_id: Mapped[uuid.UUID | None] = mapped_column()
    provider: Mapped[Provider] = mapped_column(str_enum(Provider, "provider", 16), nullable=False)
    provider_payment_id: Mapped[str] = mapped_column(String(200), nullable=False)
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        str_enum(PaymentStatus, "status", 16), nullable=False
    )
    description: Mapped[str | None] = mapped_column(String(200))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
