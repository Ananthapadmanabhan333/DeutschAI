"""Razorpay web payments (UPI, UPI AutoPay, cards, net banking, wallets; PRD SUB-FR-04).

Written to Razorpay's documented REST API and webhook format and tested with signed sample
payloads; it has not yet run against a Razorpay test account (docs/BILLING.md).

- One-time purchases (Level Pass, add-ons) use Orders; subscriptions use Subscriptions, which
  need the plan's Razorpay plan ID in ``store_product_ids["razorpay"]``.
- The browser opens Razorpay Checkout with the returned options. Its success callback is
  confirmed by ``confirm`` (signature over order|payment or payment|subscription with the key
  secret), so access starts at once; the webhook that follows is then a no-op.
- Webhooks are signed with HMAC-SHA256 of the raw body (``X-Razorpay-Signature``) and carry
  ``X-Razorpay-Event-Id``, used to apply each event once.
"""

import hashlib
import json
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any

import httpx

from deutschai.modules.billing.gateways.base import (
    BillingEvent,
    CheckoutStart,
    EventType,
    RefundResult,
    hmac_hex,
    provider_error,
    require_signature,
)
from deutschai.modules.billing.models import Checkout, Payment, Plan, PlanKind, Provider
from deutschai.modules.billing.models import Subscription as Sub
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.billing.razorpay")
SIGNATURE_HEADER = "x-razorpay-signature"
EVENT_ID_HEADER = "x-razorpay-event-id"
# Razorpay needs a total number of charges; long enough that it never ends a live plan.
_TOTAL_COUNT = {1: 120, 12: 10}


def _ts(value: Any) -> datetime | None:
    return datetime.fromtimestamp(int(value), UTC) if value else None


class RazorpayGateway:
    provider = Provider.RAZORPAY

    def __init__(self, settings: Settings, client: httpx.AsyncClient | None = None) -> None:
        if not (settings.razorpay_key_id and settings.razorpay_key_secret):
            raise RuntimeError("Razorpay keys are not configured")
        self.settings = settings
        self.key_id = settings.razorpay_key_id
        self.key_secret = settings.razorpay_key_secret.get_secret_value()
        webhook = settings.razorpay_webhook_secret
        self.webhook_secret = webhook.get_secret_value() if webhook else ""
        self.client = client or httpx.AsyncClient(base_url=settings.razorpay_api_url, timeout=15.0)

    async def _call(self, method: str, path: str, body: dict[str, Any]) -> dict[str, Any]:
        try:
            response = await self.client.request(
                method, path, json=body, auth=(self.key_id, self.key_secret)
            )
        except httpx.HTTPError as exc:
            log.error("razorpay.unreachable", path=path, error=str(exc))
            raise provider_error("Razorpay") from exc
        if response.status_code >= 400:
            # Razorpay's error description is safe to log; it never contains card data.
            log.error(
                "razorpay.refused", path=path, status=response.status_code, body=response.text[:500]
            )
            raise provider_error("Razorpay")
        result: dict[str, Any] = response.json()
        return result

    async def start(self, checkout: Checkout, plan: Plan) -> CheckoutStart:
        notes = {
            "checkout_id": str(checkout.id),
            "user_id": str(checkout.user_id),
            "plan_code": plan.code,
        }
        common = {
            "key": self.key_id,
            "name": "DeutschAI",
            "description": plan.name,
            "notes": notes,
        }
        if plan.kind is PlanKind.SUBSCRIPTION:
            plan_id = plan.store_product_ids.get("razorpay")
            if not plan_id:
                raise AppError(
                    status=409,
                    code="plan_not_on_web",
                    title="This plan can't be bought on the web yet",
                    detail="Its Razorpay plan isn't set up. Please try again later.",
                )
            sub = await self._call(
                "POST",
                "/subscriptions",
                {
                    "plan_id": plan_id,
                    "total_count": _TOTAL_COUNT.get(plan.period_months or 1, 12),
                    "quantity": 1,
                    "customer_notify": 1,
                    "notes": notes,
                },
            )
            return CheckoutStart(sub["id"], common | {"subscription_id": sub["id"]})
        order = await self._call(
            "POST",
            "/orders",
            {
                "amount": checkout.amount_minor,
                "currency": checkout.currency,
                "receipt": str(checkout.id)[:40],
                "notes": notes,
            },
        )
        return CheckoutStart(
            order["id"],
            common
            | {
                "order_id": order["id"],
                "amount": checkout.amount_minor,
                "currency": checkout.currency,
            },
        )

    def confirm_signature(self, checkout_ref: str, payment_id: str, signature: str) -> None:
        """Checks the signature Razorpay Checkout returns to the browser on success."""
        message = (
            f"{payment_id}|{checkout_ref}"
            if checkout_ref.startswith("sub_")
            else f"{checkout_ref}|{payment_id}"
        )
        require_signature(hmac_hex(self.key_secret, message.encode()), signature)

    async def fetch_payment(self, payment_id: str) -> dict[str, Any]:
        try:
            response = await self.client.get(
                f"/payments/{payment_id}", auth=(self.key_id, self.key_secret)
            )
        except httpx.HTTPError as exc:
            raise provider_error("Razorpay") from exc
        if response.status_code >= 400:
            raise provider_error("Razorpay")
        result: dict[str, Any] = response.json()
        return result

    async def cancel(self, subscription: Sub) -> None:
        if subscription.provider_subscription_id:
            await self._call(
                "POST",
                f"/subscriptions/{subscription.provider_subscription_id}/cancel",
                {"cancel_at_cycle_end": 1},
            )

    async def refund(self, payment: Payment, amount_minor: int) -> RefundResult:
        refund = await self._call(
            "POST", f"/payments/{payment.provider_payment_id}/refund", {"amount": amount_minor}
        )
        return RefundResult(refund["id"], refund.get("status") == "processed")

    # --- webhooks -----------------------------------------------------------------------

    def verify(self, body: bytes, headers: Mapping[str, str]) -> None:
        require_signature(hmac_hex(self.webhook_secret, body), headers.get(SIGNATURE_HEADER))

    def parse(self, body: bytes, headers: Mapping[str, str]) -> list[BillingEvent]:
        doc = json.loads(body)
        name = str(doc.get("event", ""))
        payload = doc.get("payload", {})
        event_id = headers.get(EVENT_ID_HEADER) or hashlib.sha256(body).hexdigest()
        at = _ts(doc.get("created_at")) or datetime.now(UTC)
        payment = payload.get("payment", {}).get("entity", {})
        sub = payload.get("subscription", {}).get("entity", {})
        refund = payload.get("refund", {}).get("entity", {})
        order = payload.get("order", {}).get("entity", {})
        base: dict[str, Any] = {
            "provider": self.provider,
            "event_id": event_id,
            "raw_type": name,
            "occurred_at": at,
            "payload": doc,
        }
        money = {
            "payment_ref": payment.get("id"),
            "amount_minor": payment.get("amount"),
            "currency": payment.get("currency"),
        }
        if name == "order.paid":
            return [
                BillingEvent(
                    type=EventType.CHECKOUT_PAID, checkout_ref=order.get("id"), **base, **money
                )
            ]
        if name == "payment.failed" and payment.get("order_id"):
            return [
                BillingEvent(
                    type=EventType.CHECKOUT_FAILED,
                    checkout_ref=payment.get("order_id"),
                    **base,
                    **money,
                )
            ]
        if name == "subscription.charged":
            # The first charge starts the plan (its checkout); later ones renew it.
            first = int(sub.get("paid_count") or 0) <= 1
            return [
                BillingEvent(
                    type=EventType.CHECKOUT_PAID if first else EventType.RENEWED,
                    checkout_ref=sub.get("id"),
                    subscription_ref=sub.get("id"),
                    period_end=_ts(sub.get("current_end")),
                    **base,
                    **money,
                )
            ]
        sub_types = {
            "subscription.pending": EventType.RENEWAL_FAILED,
            "subscription.halted": EventType.EXPIRED,
            "subscription.cancelled": EventType.CANCELLED,
            "subscription.completed": EventType.CANCELLED,
        }
        if name in sub_types:
            return [BillingEvent(type=sub_types[name], subscription_ref=sub.get("id"), **base)]
        if name in ("refund.processed", "refund.failed"):
            return [
                BillingEvent(
                    type=EventType.REFUNDED
                    if name == "refund.processed"
                    else EventType.REFUND_FAILED,
                    refund_ref=refund.get("id"),
                    payment_ref=refund.get("payment_id"),
                    amount_minor=refund.get("amount"),
                    currency=refund.get("currency"),
                    **base,
                )
            ]
        return [BillingEvent(type=EventType.IGNORED, **base)]
