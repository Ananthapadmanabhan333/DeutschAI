"""Billing rules without a database (docs/BILLING.md): GST on inclusive prices, invoice
numbers, allowance windows, which plan a learner has, and each provider's signatures and
event formats (signed sample payloads, as the providers document them)."""

import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import httpx
import pytest
from pydantic import SecretStr, ValidationError

from deutschai.modules.billing.catalog import SEED_PLANS, USAGE_KINDS
from deutschai.modules.billing.entitlements import Meter, choose, meter_state, quota_error, window
from deutschai.modules.billing.gateways.base import EventType, hmac_hex
from deutschai.modules.billing.gateways.razorpay import RazorpayGateway
from deutschai.modules.billing.gateways.revenuecat import RevenueCatWebhooks
from deutschai.modules.billing.gateways.sandbox import SandboxGateway
from deutschai.modules.billing.gst import (
    STATES,
    financial_year,
    invoice_number,
    split_inclusive,
)
from deutschai.modules.billing.jobs import reminder_days
from deutschai.modules.billing.lifecycle import add_months
from deutschai.modules.billing.models import (
    Checkout,
    CheckoutStatus,
    Grant,
    Plan,
    PlanKind,
    Provider,
    Subscription,
    SubscriptionStatus,
)
from deutschai.platform.config import Environment
from deutschai.platform.errors import AppError
from tests.conftest import PAYMENTS, make_settings

IST = ZoneInfo("Asia/Kolkata")
NOW = datetime(2026, 12, 5, 20, 0, tzinfo=UTC)  # Sunday 6 December, 01:30 in India


# --- GST and invoices --------------------------------------------------------------------


@pytest.mark.parametrize("total", [69_900, 499_900, 999_900, 19_900, 1, 0, 123_457])
def test_gst_parts_always_add_up_to_the_inclusive_price(total: int) -> None:
    for seller in ("29", None):
        tax = split_inclusive(total, 1800, buyer_state="29", seller_state=seller)
        assert tax.taxable_minor + tax.tax_minor == total
        assert abs(tax.taxable_minor * 1.18 - total) <= 1  # rounded to the paisa


def test_gst_is_cgst_and_sgst_within_the_state_and_igst_across_states() -> None:
    same = split_inclusive(69_900, 1800, buyer_state="29", seller_state="29")
    assert (same.taxable_minor, same.cgst_minor, same.sgst_minor, same.igst_minor) == (
        59_237,
        5_331,
        5_332,
        0,
    )
    other = split_inclusive(499_900, 1800, buyer_state="27", seller_state="29")
    assert (other.taxable_minor, other.cgst_minor, other.igst_minor) == (423_644, 0, 76_256)
    # No seller state configured: treated as inter-state (and the invoice is a specimen).
    assert split_inclusive(100, 1800, buyer_state="29", seller_state=None).igst_minor == 15


def test_invoice_numbers_restart_each_financial_year_and_fit_16_characters() -> None:
    assert financial_year(2026, 12) == "2026-27"
    assert financial_year(2027, 3) == "2026-27"
    assert financial_year(2027, 4) == "2027-28"
    assert invoice_number("2026-27", 42) == "DAI/2627/000042"
    assert len(invoice_number("2099-00", 999_999)) <= 16


def test_state_codes_are_gst_codes() -> None:
    assert STATES["29"] == "Karnataka"
    assert STATES["27"] == "Maharashtra"
    assert all(len(code) == 2 and code.isdigit() for code in STATES)


# --- allowance windows and meters --------------------------------------------------------


def test_allowance_windows_follow_india_time() -> None:
    start, reset = window("day", NOW, IST)
    assert start == datetime(2026, 12, 5, 18, 30, tzinfo=UTC)  # midnight 6 Dec in India
    assert reset == start + timedelta(days=1)
    start, reset = window("week", NOW, IST)  # 6 Dec is a Sunday: the week began on Monday
    assert start == datetime(2026, 11, 29, 18, 30, tzinfo=UTC)
    assert reset == datetime(2026, 12, 6, 18, 30, tzinfo=UTC)
    start, reset = window("month", NOW, IST)
    assert start == datetime(2026, 11, 30, 18, 30, tzinfo=UTC)
    assert reset == datetime(2026, 12, 31, 18, 30, tzinfo=UTC)
    assert window("lifetime", NOW, IST) == (None, None)


@pytest.mark.parametrize(
    ("used", "limit", "credits", "state"),
    [
        (0, None, 0, "unlimited"),
        (7, 10, 0, "ok"),
        (8, 10, 0, "warning"),  # 80%
        (10, 10, 0, "exhausted"),  # 100%
        (10, 10, 5, "ok"),  # now using bought credits
        (0, 0, 0, "exhausted"),  # not part of the plan
        (0, 0, 1, "ok"),
    ],
)
def test_meter_states_warn_at_80_and_stop_at_100_percent(
    used: int, limit: int | None, credits: int, state: str
) -> None:
    assert meter_state(used, limit, credits) == state


def _meter(**kw: Any) -> Meter:
    base: dict[str, Any] = {
        "kind": "writing_correction",
        "label": "Writing corrections",
        "limit": 1,
        "per": "week",
        "per_item": False,
        "used": 1,
        "credits": 0,
        "resets_at": NOW,
        "state": "exhausted",
    }
    return Meter(**(base | kw))


def test_quota_errors_say_what_ran_out_and_when_it_resets() -> None:
    error = quota_error(_meter())
    assert (error.status, error.code) == (402, "quota_exceeded")
    assert error.title == "You've used this week's writing corrections"
    assert "Monday" in (error.detail or "")
    assert error.extra["kind"] == "writing_correction"
    oral = quota_error(_meter(kind="mock_oral", limit=0, used=0, per="lifetime"))
    assert oral.title == "Mock oral exams with an examiner aren't part of your plan"


# --- which plan a learner has ------------------------------------------------------------


def _plans() -> list[Plan]:
    return [
        Plan(
            code=p["code"],
            kind=p["kind"],
            sort=p["sort"],
            name=p["name"],
            allowances=p["allowances"],
            period_months=p.get("period_months"),
            access_days=p.get("access_days"),
        )
        for p in SEED_PLANS
    ]


def _sub(plan: str, status: SubscriptionStatus, ends: datetime, **kw: Any) -> Subscription:
    return Subscription(
        plan_code=plan,
        status=status,
        provider=Provider.SANDBOX,
        auto_renews=True,
        current_period_start=ends - timedelta(days=30),
        current_period_end=ends,
        **kw,
    )


def test_without_a_plan_the_learner_is_on_free() -> None:
    ent = choose(_plans(), [], [], NOW)
    assert (ent.plan.code, ent.source, ent.ends_at) == ("free", "free", None)


def test_a_live_subscription_or_pass_gives_its_plan() -> None:
    sub = _sub("exam_prep_monthly", SubscriptionStatus.ACTIVE, NOW + timedelta(days=3))
    ent = choose(_plans(), [sub], [], NOW)
    assert (ent.plan.code, ent.source, ent.renews) == ("exam_prep_monthly", "subscription", True)
    level = _sub("level_pass", SubscriptionStatus.ACTIVE, NOW + timedelta(days=90))
    assert choose(_plans(), [level], [], NOW).source == "pass"


def test_access_ends_with_the_period_grace_or_status() -> None:
    plans = _plans()
    ended = _sub("exam_prep_monthly", SubscriptionStatus.ACTIVE, NOW - timedelta(seconds=1))
    assert choose(plans, [ended], [], NOW).plan.code == "free"
    # A cancelled plan stays active (not renewing) until its period ends.
    cancelled = _sub("exam_prep_annual", SubscriptionStatus.ACTIVE, NOW + timedelta(days=9))
    cancelled.auto_renews = False
    ent = choose(plans, [cancelled], [], NOW)
    assert ent.plan.code == "exam_prep_annual"
    assert not ent.renews
    # A failed renewal keeps access through the grace period, then not.
    due = _sub("exam_prep_monthly", SubscriptionStatus.PAST_DUE, NOW - timedelta(days=1))
    due.grace_until = NOW + timedelta(days=2)
    assert choose(plans, [due], [], NOW).past_due
    due.grace_until = NOW - timedelta(minutes=1)
    assert choose(plans, [due], [], NOW).plan.code == "free"
    for status in (SubscriptionStatus.CANCELLED, SubscriptionStatus.EXPIRED):
        gone = _sub("exam_prep_monthly", status, NOW + timedelta(days=9))
        assert choose(plans, [gone], [], NOW).plan.code == "free"


def test_support_grants_give_a_plan_until_they_end_or_are_revoked() -> None:
    grant = Grant(
        plan_code="exam_prep_annual",
        starts_at=NOW - timedelta(days=1),
        ends_at=NOW + timedelta(days=30),
    )
    assert choose(_plans(), [], [grant], NOW).source == "grant"
    grant.revoked_at = NOW
    assert choose(_plans(), [], [grant], NOW).source == "free"


def test_seed_catalogue_is_indicative_and_complete() -> None:
    codes = {p["code"] for p in SEED_PLANS}
    assert codes == {
        "free",
        "exam_prep_monthly",
        "exam_prep_annual",
        "level_pass",
        "mock_oral",
        "voice_minutes_60",
    }
    prices = {p["code"]: p["price_minor"] for p in SEED_PLANS}
    # PRD SUB-FR-03 and 05: about ₹699, ₹4,999, ₹7,999-11,999 and ₹1,499-2,499.
    assert prices["exam_prep_monthly"] == 69_900
    assert prices["exam_prep_annual"] == 499_900
    assert 799_900 <= prices["level_pass"] <= 1_199_900
    assert 149_900 <= prices["mock_oral"] <= 249_900
    for plan in SEED_PLANS:
        assert set(plan["allowances"]) <= set(USAGE_KINDS)
        assert set(plan["credits"]) <= set(USAGE_KINDS)
    level = next(p for p in SEED_PLANS if p["code"] == "level_pass")
    assert level["kind"] is PlanKind.PASS
    assert level["access_days"] == 183


def test_months_are_added_to_the_same_day_or_the_months_last_day() -> None:
    assert add_months(datetime(2026, 1, 31, tzinfo=UTC), 1) == datetime(2026, 2, 28, tzinfo=UTC)
    assert add_months(datetime(2026, 12, 5, tzinfo=UTC), 12) == datetime(2027, 12, 5, tzinfo=UTC)
    assert add_months(datetime(2026, 11, 30, tzinfo=UTC), 3) == datetime(2027, 2, 28, tzinfo=UTC)


def test_reminders_come_7_days_before_annual_and_3_before_monthly_renewals() -> None:
    assert (reminder_days(12), reminder_days(1)) == (7, 3)


# --- settings ----------------------------------------------------------------------------


def test_production_refuses_the_sandbox_gateway() -> None:
    prod = {
        "environment": Environment.PRODUCTION,
        "supabase_jwt_secret": None,
        "ai_pseudonym_key": "k" * 32,
        "s3_access_key_id": "key",
        "media_signing_key": "m" * 32,
    }
    with pytest.raises(ValidationError, match="cannot be 'sandbox' in production"):
        make_settings(**prod)
    assert make_settings(**prod, **PAYMENTS).billing_web_provider == "razorpay"


def test_razorpay_needs_all_three_keys() -> None:
    with pytest.raises(ValidationError, match="Razorpay needs"):
        make_settings(billing_web_provider="razorpay", razorpay_key_id="rzp_test_x")


def test_the_gstin_must_match_the_seller_state() -> None:
    with pytest.raises(ValidationError, match="GSTIN"):
        make_settings(seller_state_code="27", seller_gstin="29ABCDE1234F1Z5")
    assert make_settings(seller_state_code="29", seller_gstin="29ABCDE1234F1Z5").seller_gstin


# --- sandbox -----------------------------------------------------------------------------


def test_sandbox_webhooks_are_signed_and_tampering_is_refused() -> None:
    gateway = SandboxGateway(make_settings())
    body, headers = gateway.event("payment.succeeded", {"checkout_ref": "sbx_order_1"})
    gateway.verify(body, headers)
    (event,) = gateway.parse(body, headers)
    assert (event.type, event.checkout_ref) == (EventType.CHECKOUT_PAID, "sbx_order_1")
    with pytest.raises(AppError) as refused:
        gateway.verify(body.replace(b"sbx_order_1", b"sbx_order_2"), headers)
    assert refused.value.code == "webhook_signature_invalid"
    other = SandboxGateway(make_settings(billing_sandbox_secret=SecretStr("another")))
    with pytest.raises(AppError):
        other.verify(body, headers)


# --- Razorpay ----------------------------------------------------------------------------

RZP_SECRET = "rzp_webhook_secret_test"


def _razorpay(handler: Any = None) -> RazorpayGateway:
    settings = make_settings(
        billing_web_provider="razorpay",
        razorpay_key_id="rzp_test_key",
        razorpay_key_secret=SecretStr("rzp_key_secret"),
        razorpay_webhook_secret=SecretStr(RZP_SECRET),
    )
    transport = httpx.MockTransport(handler or (lambda r: httpx.Response(500)))
    return RazorpayGateway(
        settings, httpx.AsyncClient(base_url="https://api.razorpay.test/v1", transport=transport)
    )


def _rzp_event(name: str, payload: dict[str, Any]) -> tuple[bytes, dict[str, str]]:
    body = json.dumps(
        {
            "entity": "event",
            "account_id": "acc_test",
            "event": name,
            "contains": list(payload),
            "payload": {k: {"entity": v} for k, v in payload.items()},
            "created_at": 1_765_000_000,
        }
    ).encode()
    return body, {
        "x-razorpay-signature": hmac_hex(RZP_SECRET, body),
        "x-razorpay-event-id": f"evt_{uuid.uuid4().hex[:14]}",
    }


def test_razorpay_webhooks_need_the_hmac_signature_of_the_raw_body() -> None:
    gateway = _razorpay()
    body, headers = _rzp_event("order.paid", {"order": {"id": "order_1"}})
    gateway.verify(body, headers)
    with pytest.raises(AppError):
        gateway.verify(body + b" ", headers)
    with pytest.raises(AppError):
        gateway.verify(body, {})


def test_razorpay_events_map_to_the_lifecycle() -> None:
    gateway = _razorpay()
    payment = {"id": "pay_1", "amount": 999_900, "currency": "INR", "order_id": "order_1"}

    def parse(name: str, payload: dict[str, Any]) -> Any:
        body, headers = _rzp_event(name, payload)
        (event,) = gateway.parse(body, headers)
        assert event.event_id == headers["x-razorpay-event-id"]
        return event

    paid = parse("order.paid", {"order": {"id": "order_1"}, "payment": payment})
    assert (paid.type, paid.checkout_ref, paid.payment_ref, paid.amount_minor) == (
        EventType.CHECKOUT_PAID,
        "order_1",
        "pay_1",
        999_900,
    )
    sub = {"id": "sub_1", "paid_count": 1, "current_end": 1_767_600_000}
    first = parse("subscription.charged", {"subscription": sub, "payment": payment})
    assert (first.type, first.checkout_ref, first.subscription_ref) == (
        EventType.CHECKOUT_PAID,
        "sub_1",
        "sub_1",
    )
    assert first.period_end == datetime.fromtimestamp(1_767_600_000, UTC)
    renewal = parse("subscription.charged", {"subscription": sub | {"paid_count": 2}})
    assert renewal.type is EventType.RENEWED
    assert parse("subscription.pending", {"subscription": sub}).type is EventType.RENEWAL_FAILED
    assert parse("subscription.halted", {"subscription": sub}).type is EventType.EXPIRED
    assert parse("subscription.cancelled", {"subscription": sub}).type is EventType.CANCELLED
    refund = parse(
        "refund.processed", {"refund": {"id": "rfnd_1", "payment_id": "pay_1", "amount": 999_900}}
    )
    assert (refund.type, refund.refund_ref, refund.payment_ref) == (
        EventType.REFUNDED,
        "rfnd_1",
        "pay_1",
    )
    assert parse("payment.authorized", {"payment": payment}).type is EventType.IGNORED


def test_razorpay_checkout_signatures() -> None:
    gateway = _razorpay()
    order_sig = hmac_hex("rzp_key_secret", b"order_1|pay_1")
    gateway.confirm_signature("order_1", "pay_1", order_sig)
    sub_sig = hmac_hex("rzp_key_secret", b"pay_1|sub_1")
    gateway.confirm_signature("sub_1", "pay_1", sub_sig)
    with pytest.raises(AppError):
        gateway.confirm_signature("order_1", "pay_2", order_sig)


def _checkout(plan: str, amount: int) -> Checkout:
    return Checkout(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        plan_code=plan,
        provider=Provider.RAZORPAY,
        amount_minor=amount,
        currency="INR",
        buyer_state="29",
        status=CheckoutStatus.OPEN,
    )


async def test_razorpay_orders_and_subscriptions_are_created_with_basic_auth() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url.path.endswith("/orders"):
            return httpx.Response(200, json={"id": "order_ABC", "status": "created"})
        return httpx.Response(200, json={"id": "sub_ABC", "status": "created"})

    gateway = _razorpay(handler)
    plans = {p.code: p for p in _plans()}
    level = plans["level_pass"]
    level.store_product_ids = {}
    started = await gateway.start(_checkout("level_pass", 999_900), level)
    assert started.provider_ref == "order_ABC"
    assert started.client["order_id"] == "order_ABC"
    assert started.client["key"] == "rzp_test_key"
    order = json.loads(seen[0].content)
    assert (order["amount"], order["currency"]) == (999_900, "INR")
    assert seen[0].headers["authorization"].startswith("Basic ")

    monthly = plans["exam_prep_monthly"]
    monthly.store_product_ids = {}
    with pytest.raises(AppError) as missing:
        await gateway.start(_checkout("exam_prep_monthly", 69_900), monthly)
    assert missing.value.code == "plan_not_on_web"
    monthly.store_product_ids = {"razorpay": "plan_RZP1"}
    started = await gateway.start(_checkout("exam_prep_monthly", 69_900), monthly)
    assert started.client["subscription_id"] == "sub_ABC"
    assert json.loads(seen[-1].content)["plan_id"] == "plan_RZP1"


async def test_razorpay_refusals_become_a_clear_error() -> None:
    gateway = _razorpay(lambda r: httpx.Response(400, json={"error": {"code": "BAD"}}))
    plan = next(p for p in _plans() if p.code == "level_pass")
    with pytest.raises(AppError) as refused:
        await gateway.start(_checkout("level_pass", 999_900), plan)
    assert (refused.value.status, refused.value.code) == (502, "payment_provider_error")


# --- RevenueCat (Google Play) ------------------------------------------------------------


def _rc(event: dict[str, Any]) -> bytes:
    base = {
        "id": str(uuid.uuid4()),
        "app_user_id": str(uuid.uuid4()),
        "store": "PLAY_STORE",
        "product_id": "exam_prep_monthly:monthly",
        "transaction_id": "GPA.1234-5678",
        "original_transaction_id": "GPA.1234-5678",
        "price_in_purchased_currency": 699.0,
        "currency": "INR",
        "event_timestamp_ms": 1_765_000_000_000,
        "expiration_at_ms": 1_767_600_000_000,
    }
    return json.dumps({"api_version": "1.0", "event": base | event}).encode()


def test_revenuecat_webhooks_need_the_configured_authorization() -> None:
    hooks = RevenueCatWebhooks(make_settings(revenuecat_webhook_auth=SecretStr("Bearer rc_s")))
    hooks.verify({"authorization": "Bearer rc_s"})
    with pytest.raises(AppError):
        hooks.verify({"authorization": "Bearer wrong"})
    with pytest.raises(AppError):  # not configured: refuse everything
        RevenueCatWebhooks(make_settings()).verify({"authorization": ""})


def test_revenuecat_events_map_to_the_lifecycle() -> None:
    hooks = RevenueCatWebhooks(make_settings())
    (bought,) = hooks.parse(_rc({"type": "INITIAL_PURCHASE"}))
    assert (bought.type, bought.provider, bought.amount_minor) == (
        EventType.STORE_PURCHASE,
        Provider.GOOGLE_PLAY,
        69_900,
    )
    assert bought.period_end == datetime.fromtimestamp(1_767_600_000, UTC)
    (refund,) = hooks.parse(_rc({"type": "CANCELLATION", "cancel_reason": "CUSTOMER_SUPPORT"}))
    assert refund.type is EventType.REFUNDED
    (cancel,) = hooks.parse(_rc({"type": "CANCELLATION", "cancel_reason": "UNSUBSCRIBE"}))
    assert cancel.type is EventType.CANCELLED
    (issue,) = hooks.parse(
        _rc({"type": "BILLING_ISSUE", "grace_period_expiration_at_ms": 1_765_300_000_000})
    )
    assert issue.type is EventType.RENEWAL_FAILED
    assert issue.grace_until is not None
    (other,) = hooks.parse(_rc({"type": "TRANSFER"}))
    assert other.type is EventType.IGNORED
