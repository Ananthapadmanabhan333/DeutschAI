"""The local sandbox gateway: behaves like a real one, takes no money (docs/BILLING.md).

Checkout opens a page in the web app where the tester chooses whether the payment succeeds or
fails; renewals are triggered by staff or the billing jobs. Every outcome arrives as a webhook
signed with ``billing_sandbox_secret`` and goes through the same verification and lifecycle as
Razorpay's. Production settings refuse the sandbox.
"""

import json
import uuid
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any

from deutschai.modules.billing.gateways.base import (
    BillingEvent,
    CheckoutStart,
    EventType,
    RefundResult,
    hmac_hex,
    require_signature,
)
from deutschai.modules.billing.models import Checkout, Payment, Plan, PlanKind, Provider
from deutschai.modules.billing.models import Subscription as Sub
from deutschai.platform.config import Settings

SIGNATURE_HEADER = "x-sandbox-signature"
_TYPES = {
    "payment.succeeded": EventType.CHECKOUT_PAID,
    "payment.failed": EventType.CHECKOUT_FAILED,
    "subscription.renewed": EventType.RENEWED,
    "subscription.renewal_failed": EventType.RENEWAL_FAILED,
    "refund.processed": EventType.REFUNDED,
}


class SandboxGateway:
    provider = Provider.SANDBOX

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.secret = settings.billing_sandbox_secret.get_secret_value()

    async def start(self, checkout: Checkout, plan: Plan) -> CheckoutStart:
        prefix = "sbx_sub" if plan.kind is PlanKind.SUBSCRIPTION else "sbx_order"
        url = f"{self.settings.web_app_url.rstrip('/')}/checkout/sandbox/{checkout.id}"
        return CheckoutStart(f"{prefix}_{checkout.id.hex}", {"url": url})

    async def cancel(self, subscription: Sub) -> None:
        return None  # the sandbox keeps no state of its own

    async def refund(self, payment: Payment, amount_minor: int) -> RefundResult:
        return RefundResult(f"sbx_rfnd_{uuid.uuid4().hex}", processed=True)

    # --- webhooks -----------------------------------------------------------------------

    def sign(self, body: bytes) -> str:
        return hmac_hex(self.secret, body)

    def event(self, type_: str, data: dict[str, Any]) -> tuple[bytes, dict[str, str]]:
        """A signed webhook, as the sandbox 'provider' sends it."""
        body = json.dumps(
            {
                "id": f"sbx_evt_{uuid.uuid4().hex}",
                "type": type_,
                "created_at": datetime.now(UTC).isoformat(),
                "data": data,
            },
            separators=(",", ":"),
        ).encode()
        return body, {SIGNATURE_HEADER: self.sign(body)}

    def verify(self, body: bytes, headers: Mapping[str, str]) -> None:
        require_signature(self.sign(body), headers.get(SIGNATURE_HEADER))

    def parse(self, body: bytes, headers: Mapping[str, str]) -> list[BillingEvent]:
        doc = json.loads(body)
        data = doc.get("data", {})
        return [
            BillingEvent(
                provider=self.provider,
                event_id=str(doc["id"]),
                type=_TYPES.get(doc["type"], EventType.IGNORED),
                raw_type=str(doc["type"]),
                occurred_at=datetime.fromisoformat(doc["created_at"]),
                checkout_ref=data.get("checkout_ref"),
                subscription_ref=data.get("subscription_ref"),
                payment_ref=data.get("payment_ref"),
                refund_ref=data.get("refund_ref"),
                amount_minor=data.get("amount_minor"),
                currency=data.get("currency"),
                payload=doc,
            )
        ]
