import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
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
    SANDBOX = "sandbox"  # the local test gateway (docs/BILLING.md); refused in production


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
    # A failed renewal keeps access until here (PRD SUB-FR-12), then the subscription expires.
    grace_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The period end a renewal reminder was sent for (SUB-FR-08), so it is sent once.
    reminded_for: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # GST state code given at checkout (web purchases), reused for renewal invoices.
    buyer_state: Mapped[str | None] = mapped_column(String(2))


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
    plan_code: Mapped[str | None] = mapped_column(String(40))
    refunded_minor: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)


class PlanKind(StrEnum):
    FREE = "free"
    SUBSCRIPTION = "subscription"  # renews every period until cancelled
    PASS = "pass"  # noqa: S105  # one payment, fixed access, never renews (Level Pass)
    ADDON = "addon"  # one payment for credits (voice minutes, a mock oral)


class Plan(UUIDPrimaryKey, Timestamps, Base):
    """A plan or add-on in the catalogue (PRD SUB-FR-01), configured by staff, not in code.

    ``allowances`` maps a usage kind to ``{"limit": n, "per": "day" | "week" | "month" |
    "lifetime"}``; a kind that is missing is unlimited. ``credits`` (add-ons) maps a usage kind to
    the amount bought. Prices are in paise and include GST (SUB-FR-03).
    """

    __tablename__ = "plans"
    __table_args__ = (
        CheckConstraint("code ~ '^[a-z0-9_]{2,40}$'", name="code_format"),
        CheckConstraint("price_minor >= 0", name="price_not_negative"),
        CheckConstraint("gst_rate_bp BETWEEN 0 AND 2800", name="gst_rate_range"),
        CheckConstraint(
            "(kind = 'subscription') = (period_months IS NOT NULL)", name="period_for_subscriptions"
        ),
        CheckConstraint("(kind = 'pass') = (access_days IS NOT NULL)", name="days_for_passes"),
        CheckConstraint("jsonb_typeof(allowances) = 'object'", name="allowances_object"),
        CheckConstraint("jsonb_typeof(credits) = 'object'", name="credits_object"),
        {"schema": SCHEMA},
    )

    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    summary: Mapped[str] = mapped_column(String(400), nullable=False)
    kind: Mapped[PlanKind] = mapped_column(str_enum(PlanKind, "kind", 16), nullable=False)
    period_months: Mapped[int | None] = mapped_column(SmallInteger)
    access_days: Mapped[int | None] = mapped_column(SmallInteger)
    price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    gst_rate_bp: Mapped[int] = mapped_column(SmallInteger, default=1800, nullable=False)
    allowances: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)
    credits: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, nullable=False)
    features: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    refund_days: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)
    store_product_ids: Mapped[dict[str, str]] = mapped_column(JSONB, default=dict, nullable=False)
    # Until finance approves the price (Phase 0 research), it is a hypothesis (SUB-NFR-04).
    price_approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)


class ChangeStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class PriceChange(UUIDPrimaryKey, Timestamps, Base):
    """A price change waiting for a second person (PRD CMS-NFR-02): it applies only once someone
    other than the requester approves it."""

    __tablename__ = "price_changes"
    __table_args__ = (
        CheckConstraint("price_minor >= 0", name="price_not_negative"),
        # Approval needs someone else; the proposer may withdraw (reject) their own.
        CheckConstraint("status <> 'approved' OR decided_by <> requested_by", name="second_person"),
        Index(
            "uq_price_changes_one_pending",
            "plan_id",
            unique=True,
            postgresql_where=text("status = 'pending'"),
        ),
        {"schema": SCHEMA},
    )

    plan_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.plans.id", ondelete="CASCADE"), nullable=False
    )
    price_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    reason: Mapped[str] = mapped_column(String(500), nullable=False)
    requested_by: Mapped[uuid.UUID] = mapped_column(nullable=False)
    status: Mapped[ChangeStatus] = mapped_column(
        str_enum(ChangeStatus, "status", 16), default=ChangeStatus.PENDING, nullable=False
    )
    decided_by: Mapped[uuid.UUID | None] = mapped_column()
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class CheckoutStatus(StrEnum):
    OPEN = "open"
    PAID = "paid"
    FAILED = "failed"
    EXPIRED = "expired"


class Checkout(UUIDPrimaryKey, Timestamps, Base):
    """One attempt to buy a plan on the web: what was offered, at what price, and how it ended."""

    __tablename__ = "checkouts"
    __table_args__ = (
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        CheckConstraint("buyer_state ~ '^[0-9]{2}$'", name="state_code"),
        Index("ix_checkouts_user_created", "user_id", text("created_at DESC")),
        UniqueConstraint("provider", "provider_ref"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    plan_code: Mapped[str] = mapped_column(String(40), nullable=False)
    provider: Mapped[Provider] = mapped_column(str_enum(Provider, "provider", 16), nullable=False)
    provider_ref: Mapped[str | None] = mapped_column(String(200))
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    # The 2-digit GST state code of the buyer: CGST and SGST within the seller's state, IGST
    # otherwise.
    buyer_state: Mapped[str] = mapped_column(String(2), nullable=False)
    status: Mapped[CheckoutStatus] = mapped_column(
        str_enum(CheckoutStatus, "status", 16), default=CheckoutStatus.OPEN, nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class WebhookEvent(Base):
    """Every provider notification, by the provider's event ID, so each is applied once."""

    __tablename__ = "webhook_events"
    __table_args__ = (
        Index("ix_webhook_events_received", text("received_at DESC")),
        {"schema": SCHEMA},
    )

    provider: Mapped[Provider] = mapped_column(str_enum(Provider, "provider", 16), primary_key=True)
    event_id: Mapped[str] = mapped_column(String(200), primary_key=True)
    type: Mapped[str] = mapped_column(String(80), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    outcome: Mapped[str] = mapped_column(String(40), nullable=False)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class UsageEvent(UUIDPrimaryKey, Base):
    """Metered use of an allowance (PRD SUB-FR-07), recorded by the module that used it.
    ``from_credits`` is the part paid from bought add-on credits."""

    __tablename__ = "usage_events"
    __table_args__ = (
        CheckConstraint("amount > 0", name="amount_positive"),
        CheckConstraint("from_credits >= 0 AND from_credits <= amount", name="credits_within"),
        Index("ix_usage_events_user_kind_time", "user_id", "kind", text("occurred_at DESC")),
        CheckConstraint("kind ~ '^[a-z_]{2,40}$'", name="kind_format"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    from_credits: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # What the use was for, when an allowance counts per item (a mock section per exam).
    scope: Mapped[str | None] = mapped_column(String(60))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Credit(UUIDPrimaryKey, CreatedAt, Base):
    """Credits bought with an add-on (or granted by support), usable until they expire."""

    __tablename__ = "credits"
    __table_args__ = (
        CheckConstraint("amount > 0", name="amount_positive"),
        CheckConstraint("used >= 0 AND used <= amount", name="used_within"),
        Index("ix_credits_user_kind", "user_id", "kind"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    payment_id: Mapped[uuid.UUID | None] = mapped_column()
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Grant(UUIDPrimaryKey, CreatedAt, Base):
    """A plan given by support without payment (PRD CMS-FR-11), with a reason."""

    __tablename__ = "grants"
    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="period_order"),
        Index("ix_grants_user", "user_id"),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    plan_code: Mapped[str] = mapped_column(String(40), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reason: Mapped[str] = mapped_column(String(500), nullable=False)
    granted_by: Mapped[uuid.UUID] = mapped_column(nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RefundStatus(StrEnum):
    REQUESTED = "requested"  # outside the automatic window: support decides
    PROCESSING = "processing"  # sent to the provider
    REFUNDED = "refunded"
    REJECTED = "rejected"


class Refund(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "refunds"
    __table_args__ = (
        CheckConstraint("amount_minor > 0", name="amount_positive"),
        Index("ix_refunds_status", "status"),
        Index(
            "uq_refunds_one_open",
            "payment_id",
            unique=True,
            postgresql_where=text("status IN ('requested', 'processing')"),
        ),
        {"schema": SCHEMA},
    )

    payment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.payments.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    reason: Mapped[str] = mapped_column(String(500), nullable=False)
    # The learner or staff member who asked; None when it was made at the provider.
    requested_by: Mapped[uuid.UUID | None] = mapped_column()
    status: Mapped[RefundStatus] = mapped_column(
        str_enum(RefundStatus, "status", 16), nullable=False
    )
    provider_refund_id: Mapped[str | None] = mapped_column(String(200))
    decided_by: Mapped[uuid.UUID | None] = mapped_column()
    note: Mapped[str | None] = mapped_column(Text)


class Invoice(UUIDPrimaryKey, CreatedAt, Base):
    """A GST invoice for a web payment (PRD SUB-FR-11). Seller details are copied in when it is
    issued; without a GSTIN it is a specimen, not a tax invoice."""

    __tablename__ = "invoices"
    __table_args__ = (
        UniqueConstraint("number"),
        UniqueConstraint("payment_id"),
        {"schema": SCHEMA},
    )

    number: Mapped[str] = mapped_column(String(40), nullable=False)
    # Both are cleared when the learner's account is deleted: tax law requires the invoice to
    # be kept, the link to the person is not (docs/BILLING.md, "Account deletion").
    payment_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.payments.id", ondelete="SET NULL")
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))
    buyer_state: Mapped[str] = mapped_column(String(2), nullable=False)
    seller: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    description: Mapped[str] = mapped_column(String(200), nullable=False)
    taxable_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    cgst_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sgst_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    igst_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    total_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    specimen: Mapped[bool] = mapped_column(Boolean, nullable=False)


class InvoiceCounter(Base):
    """The last invoice number used in each financial year (GST numbers restart every April)."""

    __tablename__ = "invoice_counters"
    __table_args__ = ({"schema": SCHEMA},)

    financial_year: Mapped[str] = mapped_column(String(7), primary_key=True)  # "2026-27"
    last_number: Mapped[int] = mapped_column(Integer, nullable=False)
