import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from deutschai.modules.billing.models import (
    ChangeStatus,
    CheckoutStatus,
    PaymentStatus,
    PlanKind,
    Provider,
    RefundStatus,
    SubscriptionStatus,
)

Reason = Field(min_length=3, max_length=500)


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class SubscriptionOut(Read):
    id: uuid.UUID
    plan_code: str
    status: SubscriptionStatus
    provider: Provider
    auto_renews: bool
    current_period_start: datetime
    current_period_end: datetime
    cancelled_at: datetime | None
    grace_until: datetime | None
    created_at: datetime


class PaymentOut(Read):
    id: uuid.UUID
    subscription_id: uuid.UUID | None
    provider: Provider
    amount_minor: int
    refunded_minor: int
    currency: str
    status: PaymentStatus
    description: str | None
    plan_code: str | None
    paid_at: datetime | None
    created_at: datetime
    invoice_id: uuid.UUID | None = None
    invoice_number: str | None = None
    refund_status: RefundStatus | None = None
    # A full refund is automatic now (first purchase within the plan's refund days).
    refund_automatic: bool = False


# --- catalogue -----------------------------------------------------------------------------


class AllowanceOut(BaseModel):
    kind: str
    label: str
    limit: int
    per: Literal["day", "week", "month", "lifetime"]
    per_item: bool
    unit: str
    display_divisor: int


class PlanOut(Read):
    code: str
    name: str
    summary: str
    kind: PlanKind
    period_months: int | None
    access_days: int | None
    price_minor: int
    currency: str
    gst_rate_bp: int
    features: list[str]
    allowances: list[AllowanceOut] = []
    credits: dict[str, int]
    refund_days: int
    price_approved: bool
    # Where it can be bought: "web" here; Google Play when it has a Play product.
    on_google_play: bool = False


class PlanAdminOut(PlanOut):
    id: uuid.UUID
    active: bool
    sort: int
    raw_allowances: dict[str, Any]
    store_product_ids: dict[str, str]
    pending_price_change: "PriceChangeOut | None" = None


class Allowance(BaseModel):
    limit: int = Field(ge=0, le=1_000_000)
    per: Literal["day", "week", "month", "lifetime"]
    by_scope: bool = False


class PlanUpdate(BaseModel):
    """Everything about a plan except its price, which needs a second person."""

    name: str | None = Field(default=None, min_length=2, max_length=80)
    summary: str | None = Field(default=None, min_length=2, max_length=400)
    features: list[str] | None = Field(default=None, max_length=12)
    allowances: dict[str, Allowance] | None = None
    credits: dict[str, int] | None = None
    refund_days: int | None = Field(default=None, ge=0, le=30)
    store_product_ids: dict[str, str] | None = None
    active: bool | None = None
    reason: str = Reason


class PriceChangeIn(BaseModel):
    price_minor: int = Field(gt=0, le=10_000_000)
    reason: str = Reason


class PriceChangeOut(Read):
    id: uuid.UUID
    plan_id: uuid.UUID
    price_minor: int
    reason: str
    requested_by: uuid.UUID
    status: ChangeStatus
    decided_by: uuid.UUID | None
    decided_at: datetime | None
    created_at: datetime


class DecisionIn(BaseModel):
    reason: str = Reason


# --- the learner's account -----------------------------------------------------------------


class MeterOut(BaseModel):
    kind: str
    label: str
    limit: int | None
    per: Literal["day", "week", "month", "lifetime"] | None
    per_item: bool
    used: int
    credits: int
    remaining: int | None
    resets_at: datetime | None
    state: Literal["ok", "warning", "exhausted", "unlimited"]
    unit: str
    display_divisor: int


class AccountOut(BaseModel):
    plan: PlanOut
    source: Literal["free", "subscription", "pass", "grant"]
    subscription: SubscriptionOut | None
    ends_at: datetime | None
    renews: bool
    past_due: bool
    grace_until: datetime | None
    # web: cancel here; store: manage in the store (store_manage_url).
    managed_in: Literal["web", "store", "support", "none"]
    store_manage_url: str | None
    meters: list[MeterOut]
    enforced: bool


class CheckoutIn(BaseModel):
    plan_code: str = Field(min_length=2, max_length=40)
    buyer_state: str = Field(pattern=r"^\d{2}$", description="GST state code, e.g. 29")


class CheckoutOut(Read):
    id: uuid.UUID
    plan_code: str
    provider: Provider
    amount_minor: int
    currency: str
    buyer_state: str
    status: CheckoutStatus
    created_at: datetime
    completed_at: datetime | None
    client: dict[str, Any] = {}


class SandboxCompleteIn(BaseModel):
    outcome: Literal["paid", "failed"]


class RazorpayConfirmIn(BaseModel):
    payment_id: str = Field(max_length=100)
    signature: str = Field(max_length=200)


class RefundRequestIn(BaseModel):
    reason: str = Reason


class RefundOut(Read):
    id: uuid.UUID
    payment_id: uuid.UUID
    user_id: uuid.UUID
    amount_minor: int
    reason: str
    status: RefundStatus
    note: str | None
    created_at: datetime
    updated_at: datetime


class StateOut(BaseModel):
    code: str
    name: str


# --- staff ---------------------------------------------------------------------------------


class GrantIn(BaseModel):
    plan_code: str = Field(min_length=2, max_length=40)
    days: int = Field(ge=1, le=400)
    reason: str = Reason


class GrantOut(Read):
    id: uuid.UUID
    plan_code: str
    starts_at: datetime
    ends_at: datetime
    reason: str
    granted_by: uuid.UUID
    revoked_at: datetime | None
    created_at: datetime


class StaffRefundIn(BaseModel):
    amount_minor: int | None = Field(default=None, gt=0)
    reason: str = Reason


class RefundDecisionIn(BaseModel):
    approve: bool
    note: str = Field(min_length=3, max_length=1000)


class RefundAdminOut(RefundOut):
    payment: PaymentOut


class SandboxRenewIn(BaseModel):
    outcome: Literal["paid", "failed"]


class WebhookEventOut(Read):
    provider: Provider
    event_id: str
    type: str
    outcome: str
    received_at: datetime


class StaffBillingOut(BaseModel):
    account: AccountOut
    grants: list[GrantOut]
    refunds: list[RefundOut]
