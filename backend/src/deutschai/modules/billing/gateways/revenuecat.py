"""Google Play purchases through RevenueCat's webhooks (PRD SUB-FR-04, SUB-FR-06).

The Android app buys through Play Billing with RevenueCat, setting RevenueCat's app user ID
to the DeutschAI user ID. RevenueCat sends each change with the Authorization header set in
its dashboard (``revenuecat_webhook_auth``). Store products map to plans through
``store_product_ids["google_play"]``. Store purchases are managed and refunded in the store;
there are no DeutschAI invoices for them (Google issues the receipt).

Written to RevenueCat's documented webhook format and tested with sample events; the Android
purchase screen itself is not built yet (docs/BILLING.md).
"""

import hmac
import json
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any

from deutschai.modules.billing.gateways.base import BillingEvent, EventType
from deutschai.modules.billing.models import Provider
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError

_TYPES = {
    "INITIAL_PURCHASE": EventType.STORE_PURCHASE,
    "NON_RENEWING_PURCHASE": EventType.STORE_PURCHASE,
    "RENEWAL": EventType.RENEWED,
    "CANCELLATION": EventType.CANCELLED,
    "UNCANCELLATION": EventType.UNCANCELLED,
    "EXPIRATION": EventType.EXPIRED,
    "BILLING_ISSUE": EventType.RENEWAL_FAILED,
}
_STORES = {"PLAY_STORE": Provider.GOOGLE_PLAY, "APP_STORE": Provider.APP_STORE}


def _ms(value: Any) -> datetime | None:
    return datetime.fromtimestamp(int(value) / 1000, UTC) if value else None


class RevenueCatWebhooks:
    def __init__(self, settings: Settings) -> None:
        self.auth = (
            settings.revenuecat_webhook_auth.get_secret_value()
            if settings.revenuecat_webhook_auth
            else None
        )

    def verify(self, headers: Mapping[str, str]) -> None:
        given = headers.get("authorization") or ""
        if self.auth is None or not hmac.compare_digest(self.auth, given):
            raise AppError(
                status=401, code="webhook_signature_invalid", title="Webhook is not authorised"
            )

    def parse(self, body: bytes) -> list[BillingEvent]:
        event = json.loads(body).get("event", {})
        name = str(event.get("type", ""))
        kind = _TYPES.get(name, EventType.IGNORED)
        # A cancellation by customer support in the store is a refund: access ends now.
        if name == "CANCELLATION" and event.get("cancel_reason") == "CUSTOMER_SUPPORT":
            kind = EventType.REFUNDED
        price = event.get("price_in_purchased_currency")
        return [
            BillingEvent(
                provider=_STORES.get(str(event.get("store")), Provider.GOOGLE_PLAY),
                event_id=str(event.get("id")),
                type=kind,
                raw_type=name,
                occurred_at=_ms(event.get("event_timestamp_ms")) or datetime.now(UTC),
                subscription_ref=event.get("original_transaction_id")
                or event.get("transaction_id"),
                payment_ref=event.get("transaction_id"),
                amount_minor=round(float(price) * 100) if price is not None else None,
                currency=event.get("currency"),
                user_ref=event.get("app_user_id"),
                product_id=event.get("product_id"),
                period_end=_ms(event.get("expiration_at_ms")),
                grace_until=_ms(event.get("grace_period_expiration_at_ms")),
                payload={"event": event},
            )
        ]
