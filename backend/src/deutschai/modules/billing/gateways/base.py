"""What every payment provider is turned into: a few normalised events (docs/BILLING.md).

Providers send notifications in their own formats; each adapter verifies the signature and
maps them to ``BillingEvent``s, which ``lifecycle.Lifecycle`` applies to subscriptions,
payments and credits the same way for every channel (PRD SUB-FR-06).
"""

import hashlib
import hmac
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime
from enum import StrEnum
from typing import Any, Protocol

from deutschai.modules.billing.models import Checkout, Payment, Plan, Provider, Subscription
from deutschai.platform.errors import AppError


class EventType(StrEnum):
    CHECKOUT_PAID = "checkout_paid"  # a web checkout's first payment
    CHECKOUT_FAILED = "checkout_failed"
    STORE_PURCHASE = "store_purchase"  # bought in an app store (subscription or pass)
    RENEWED = "renewed"
    RENEWAL_FAILED = "renewal_failed"
    CANCELLED = "cancelled"  # stops renewing; access continues to the period end
    UNCANCELLED = "uncancelled"
    EXPIRED = "expired"
    REFUNDED = "refunded"
    REFUND_FAILED = "refund_failed"
    IGNORED = "ignored"  # recorded, nothing to change


@dataclass(frozen=True)
class BillingEvent:
    provider: Provider
    event_id: str
    type: EventType
    raw_type: str
    occurred_at: datetime
    checkout_ref: str | None = None  # the provider's order or subscription ID for a checkout
    subscription_ref: str | None = None
    payment_ref: str | None = None
    refund_ref: str | None = None
    amount_minor: int | None = None
    currency: str | None = None
    user_ref: str | None = None  # store purchases: our user ID, set as the app user ID
    product_id: str | None = None
    period_end: datetime | None = None
    grace_until: datetime | None = None
    payload: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class CheckoutStart:
    """What the web app needs to take the payment: the provider's reference and the
    parameters for its checkout (a sandbox page URL, or Razorpay Checkout options)."""

    provider_ref: str
    client: dict[str, Any]


@dataclass(frozen=True)
class RefundResult:
    provider_refund_id: str
    processed: bool  # False while the provider is still processing it


class WebGateway(Protocol):
    provider: Provider

    async def start(self, checkout: Checkout, plan: Plan) -> CheckoutStart: ...

    async def cancel(self, subscription: Subscription) -> None: ...

    async def refund(self, payment: Payment, amount_minor: int) -> RefundResult: ...

    def verify(self, body: bytes, headers: Mapping[str, str]) -> None: ...

    def parse(self, body: bytes, headers: Mapping[str, str]) -> list[BillingEvent]: ...


def hmac_hex(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def require_signature(expected: str, given: str | None) -> None:
    if not given or not hmac.compare_digest(expected, given.strip()):
        raise AppError(
            status=401, code="webhook_signature_invalid", title="Webhook signature is invalid"
        )


def provider_error(name: str, detail: str | None = None) -> AppError:
    return AppError(
        status=502,
        code="payment_provider_error",
        title=f"{name} didn't accept the request",
        detail=detail or "Nothing was charged. Try again in a few minutes.",
    )
