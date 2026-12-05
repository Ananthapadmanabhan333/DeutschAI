"""Plans, payments and metering through the API with real PostgreSQL (docs/BILLING.md).

The sandbox gateway stands in for Razorpay: every outcome reaches the API as a signed webhook,
exactly as a real provider's would. Google Play purchases arrive as RevenueCat webhooks. Time
is moved forward by running the billing jobs with a later clock.

Checked here: the public catalogue; buying a subscription, a pass and an add-on; invoices with
GST; webhooks verified and applied once; renewal, failed renewal with grace, expiry; two-tap
cancel; automatic and support-decided refunds; grants; price changes needing a second person;
store purchases; and limits that refuse use only while enforcement is switched on.
"""

import json
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.main import create_app
from deutschai.modules.ai.types import Provider as AiProvider
from deutschai.modules.billing.entitlements import Entitlements
from deutschai.modules.billing.gateways.sandbox import SandboxGateway
from deutschai.modules.billing.jobs import run_all
from deutschai.modules.billing.models import Credit, Subscription, UsageEvent
from deutschai.modules.billing.service import BillingService
from deutschai.modules.identity.permissions import Role
from deutschai.platform.config import Environment, Settings
from deutschai.platform.errors import AppError
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_tutor import CORRECTION

pytestmark = pytest.mark.integration
B = "/v1/billing"
RC_AUTH = "Bearer rc_test_webhook"


@pytest.fixture
def billing_settings(integration_settings: Settings) -> Settings:
    return integration_settings.model_copy(
        update={
            "seller_state_code": "29",
            "seller_legal_name": "DeutschAI Test Seller",
            "revenuecat_webhook_auth": SecretStr(RC_AUTH),
        }
    )


@pytest.fixture
def bw(db: str, billing_settings: Settings) -> Iterator[World]:
    with TestClient(create_app(billing_settings)) as client:
        yield World(client, db)


def buy(learner: Actor, plan: str, state: str = "29", outcome: str = "paid") -> dict[str, Any]:
    checkout = ok(
        learner.post(f"{B}/checkouts", json={"plan_code": plan, "buyer_state": state}), 201
    )
    assert checkout["provider"] == "sandbox"
    assert checkout["client"]["url"].endswith(f"/checkout/sandbox/{checkout['id']}")
    done = ok(
        learner.post(f"{B}/sandbox/checkouts/{checkout['id']}/complete", json={"outcome": outcome})
    )
    return done


def account(learner: Actor) -> dict[str, Any]:
    return ok(learner.get(f"{B}/account"))


def payments(learner: Actor) -> list[dict[str, Any]]:
    return ok(learner.get(f"{B}/payments"))["items"]  # type: ignore[no-any-return]


def jobs(world: World, settings: Settings, at: datetime) -> Any:
    return world.run(lambda s: run_all(s, settings, now=at))


def enforce(world: World, on: bool = True) -> None:
    admin = world.user(Role.ADMIN)
    ok(
        admin.put(
            "/v1/admin/config/billing_enforced", json={"value": on, "reason": "Billing tests"}
        )
    )


def test_the_catalogue_is_public_with_gst_inclusive_unapproved_prices(bw: World) -> None:
    plans = ok(bw.client.get(f"{B}/plans"))
    by_code = {p["code"]: p for p in plans}
    assert list(by_code) == [
        "free",
        "exam_prep_monthly",
        "exam_prep_annual",
        "level_pass",
        "mock_oral",
        "voice_minutes_60",
    ]
    monthly = by_code["exam_prep_monthly"]
    assert (monthly["price_minor"], monthly["gst_rate_bp"], monthly["price_approved"]) == (
        69_900,
        1800,
        False,
    )
    assert monthly["features"]
    assert monthly["on_google_play"]
    free = {a["kind"]: a for a in by_code["free"]["allowances"]}
    assert (free["tutor_message"]["limit"], free["tutor_message"]["per"]) == (10, "day")
    assert free["mock_section"]["per_item"]
    states = ok(bw.client.get(f"{B}/states"))
    assert {"code": "29", "name": "Karnataka"} in states


def test_a_new_learner_is_on_free_with_meters(bw: World) -> None:
    learner = bw.user()
    acc = account(learner)
    assert (acc["plan"]["code"], acc["source"], acc["managed_in"], acc["enforced"]) == (
        "free",
        "free",
        "none",
        False,
    )
    meters = {m["kind"]: m for m in acc["meters"]}
    assert meters["writing_correction"]["limit"] == 1
    assert meters["voice_seconds"]["display_divisor"] == 60


def test_buying_a_monthly_plan_with_an_intra_state_invoice(
    bw: World, billing_settings: Settings
) -> None:
    learner = bw.user()
    done = buy(learner, "exam_prep_monthly")
    assert done["status"] == "paid"
    acc = account(learner)
    assert (acc["plan"]["code"], acc["source"], acc["renews"], acc["managed_in"]) == (
        "exam_prep_monthly",
        "subscription",
        True,
        "web",
    )
    meters = {m["kind"]: m for m in acc["meters"]}
    assert meters["tutor_message"]["state"] == "unlimited"
    assert meters["voice_seconds"]["limit"] == 3600
    (payment,) = payments(learner)
    assert (payment["amount_minor"], payment["status"], payment["plan_code"]) == (
        69_900,
        "succeeded",
        "exam_prep_monthly",
    )
    assert payment["invoice_number"].startswith("DAI/")
    assert not payment["refund_automatic"]  # monthly plans have no refund window
    page = learner.get(f"{B}/invoices/{payment['invoice_id']}")
    assert page.status_code == 200
    assert page.headers["content-type"].startswith("text/html")
    html = page.text
    assert "Specimen - not a tax invoice" in html  # no GSTIN configured
    assert "CGST 9%" in html
    assert "SGST 9%" in html
    assert "IGST" not in html
    assert "₹592.37" in html
    assert "₹699.00" in html
    assert "29 - Karnataka" in html
    # Someone else can't open it.
    assert bw.user().get(f"{B}/invoices/{payment['invoice_id']}").status_code == 404
    # A notification says it's active.
    notes = ok(learner.get("/v1/notifications"))["items"]
    assert any(n["data"].get("kind") == "billing_purchase" for n in notes)
    # A second plan can't be bought while one is live.
    again = learner.post(
        f"{B}/checkouts", json={"plan_code": "exam_prep_annual", "buyer_state": "29"}
    )
    assert again.json()["code"] == "plan_already_active"


def test_an_inter_state_buyer_pays_igst(bw: World) -> None:
    learner = bw.user()
    buy(learner, "exam_prep_annual", state="27")
    (payment,) = payments(learner)
    html = learner.get(f"{B}/invoices/{payment['invoice_id']}").text
    assert "IGST 18%" in html
    assert "CGST" not in html
    assert "27 - Maharashtra" in html


def test_a_failed_payment_gives_nothing(bw: World) -> None:
    learner = bw.user()
    done = buy(learner, "level_pass", outcome="failed")
    assert done["status"] == "failed"
    assert account(learner)["plan"]["code"] == "free"
    assert payments(learner) == []
    closed = learner.post(f"{B}/sandbox/checkouts/{done['id']}/complete", json={"outcome": "paid"})
    assert closed.json()["code"] == "checkout_closed"


def test_webhooks_must_be_signed_and_apply_once(bw: World, billing_settings: Settings) -> None:
    learner = bw.user()
    checkout = ok(
        learner.post(f"{B}/checkouts", json={"plan_code": "level_pass", "buyer_state": "29"}), 201
    )
    gateway = SandboxGateway(billing_settings)
    body, headers = gateway.event(
        "payment.succeeded",
        {
            "checkout_ref": f"sbx_order_{uuid.UUID(checkout['id']).hex}",
            "payment_ref": "sbx_pay_once",
            "amount_minor": 999_900,
            "currency": "INR",
        },
    )
    forged = bw.client.post(
        f"{B}/webhooks/sandbox", content=body, headers={"x-sandbox-signature": "0" * 64}
    )
    assert (forged.status_code, forged.json()["code"]) == (401, "webhook_signature_invalid")
    assert ok(bw.client.post(f"{B}/webhooks/sandbox", content=body, headers=headers)) == {
        "outcomes": ["applied"]
    }
    assert ok(bw.client.post(f"{B}/webhooks/sandbox", content=body, headers=headers)) == {
        "outcomes": ["duplicate"]
    }
    acc = account(learner)
    assert (acc["plan"]["code"], acc["source"], acc["renews"]) == ("level_pass", "pass", False)
    ends = datetime.fromisoformat(acc["ends_at"])
    assert timedelta(days=182) < ends - datetime.now(UTC) <= timedelta(days=183)
    assert len(payments(learner)) == 1
    # Razorpay isn't the web provider here, so its webhook endpoint doesn't exist.
    assert bw.client.post(f"{B}/webhooks/razorpay", content=b"{}").status_code == 404


def test_renewal_failed_renewal_grace_and_expiry(bw: World, billing_settings: Settings) -> None:
    learner = bw.user()
    support = bw.user(Role.SUPPORT)
    buy(learner, "exam_prep_monthly")
    sub_id = account(learner)["subscription"]["id"]
    first_end = datetime.fromisoformat(account(learner)["ends_at"])

    renewed = ok(
        support.post(
            f"/v1/admin/billing/sandbox/subscriptions/{sub_id}/renew", json={"outcome": "paid"}
        )
    )
    assert datetime.fromisoformat(renewed["current_period_start"]) == first_end
    second_end = datetime.fromisoformat(renewed["current_period_end"])
    assert second_end > first_end + timedelta(days=27)
    numbers = sorted(p["invoice_number"] for p in payments(learner))
    assert len(numbers) == 2
    assert numbers[0] != numbers[1]

    failed = ok(
        support.post(
            f"/v1/admin/billing/sandbox/subscriptions/{sub_id}/renew", json={"outcome": "failed"}
        )
    )
    assert failed["status"] == "past_due"
    grace = datetime.fromisoformat(failed["grace_until"])
    assert grace == second_end + timedelta(days=3)
    acc = account(learner)
    assert acc["past_due"]
    assert acc["plan"]["code"] == "exam_prep_monthly"
    notes = ok(learner.get("/v1/notifications"))["items"]
    assert any(n["data"].get("kind") == "billing_payment_failed" for n in notes)

    # Before the grace period ends nothing changes; after it the plan expires.
    assert jobs(bw, billing_settings, grace - timedelta(hours=1)).expired == 0
    assert jobs(bw, billing_settings, grace + timedelta(minutes=1)).expired == 1
    acc = account(learner)
    assert acc["plan"]["code"] == "free"
    assert ok(learner.get(f"{B}/subscriptions"))["items"][0]["status"] == "expired"


def test_two_tap_cancel_keeps_access_to_the_period_end(
    bw: World, billing_settings: Settings
) -> None:
    learner = bw.user()
    buy(learner, "exam_prep_annual")
    acc = ok(learner.post(f"{B}/subscription/cancel"))
    assert (acc["plan"]["code"], acc["renews"]) == ("exam_prep_annual", False)
    assert acc["subscription"]["cancelled_at"] is not None
    again = learner.post(f"{B}/subscription/cancel")
    assert again.json()["code"] == "nothing_to_cancel"
    end = datetime.fromisoformat(acc["ends_at"])
    # The sandbox job doesn't renew a cancelled plan; it ends at the period end.
    report = jobs(bw, billing_settings, end + timedelta(minutes=1))
    assert (report.sandbox_renewals, report.expired) == (0, 1)
    assert account(learner)["plan"]["code"] == "free"


def test_renewal_reminders_are_sent_once_at_the_right_time(
    bw: World, billing_settings: Settings
) -> None:
    annual, monthly = bw.user(), bw.user()
    buy(annual, "exam_prep_annual")
    buy(monthly, "exam_prep_monthly")
    annual_end = datetime.fromisoformat(account(annual)["ends_at"])
    monthly_end = datetime.fromisoformat(account(monthly)["ends_at"])
    assert jobs(bw, billing_settings, monthly_end - timedelta(days=4)).reminders == 0
    assert jobs(bw, billing_settings, monthly_end - timedelta(days=2)).reminders == 1
    assert jobs(bw, billing_settings, monthly_end - timedelta(days=1)).reminders == 0
    assert jobs(bw, billing_settings, annual_end - timedelta(days=6)).reminders == 1
    note = next(
        n
        for n in ok(annual.get("/v1/notifications"))["items"]
        if n["data"].get("kind") == "billing_renewal_reminder"
    )
    assert "₹4,999.00" in note["body"]
    assert "Cancel renewal" in note["body"]


def test_refunds_are_automatic_in_the_window_and_otherwise_decided_by_support(
    bw: World,
) -> None:
    # Annual: refundable automatically within 7 days of the first purchase.
    learner = bw.user()
    buy(learner, "exam_prep_annual")
    (payment,) = payments(learner)
    assert payment["refund_automatic"]
    refund = ok(
        learner.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "Not for me"}), 201
    )
    assert refund["status"] == "refunded"
    (payment,) = payments(learner)
    assert (payment["status"], payment["refunded_minor"]) == ("refunded", 499_900)
    assert account(learner)["plan"]["code"] == "free"
    assert ok(learner.get(f"{B}/subscriptions"))["items"][0]["status"] == "cancelled"
    again = learner.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "again"})
    assert again.json()["code"] == "not_refundable"

    # Monthly: no window, so support decides.
    other = bw.user()
    buy(other, "exam_prep_monthly")
    (payment,) = payments(other)
    request = ok(
        other.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "Charged by mistake"}),
        201,
    )
    assert request["status"] == "requested"
    dup = other.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "again"})
    assert dup.json()["code"] == "refund_open"
    support = bw.user(Role.SUPPORT)
    queue = ok(support.get("/v1/admin/billing/refunds"))
    assert [r["id"] for r in queue] == [request["id"]]
    assert queue[0]["payment"]["amount_minor"] == 69_900
    assert other.get("/v1/admin/billing/refunds").status_code == 403
    decided = ok(
        support.post(
            f"/v1/admin/billing/refunds/{request['id']}/decide",
            json={"approve": True, "note": "Duplicate charge"},
        )
    )
    assert decided["status"] == "refunded"
    assert account(other)["plan"]["code"] == "free"


def test_support_can_reject_a_refund_with_a_note(bw: World) -> None:
    learner = bw.user()
    buy(learner, "voice_minutes_60")
    (payment,) = payments(learner)
    request = ok(
        learner.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "Didn't use them"}),
        201,
    )
    finance = bw.user(Role.FINANCE)
    rejected = ok(
        finance.post(
            f"/v1/admin/billing/refunds/{request['id']}/decide",
            json={"approve": False, "note": "Minutes were used."},
        )
    )
    assert rejected["status"] == "rejected"
    notes = ok(learner.get("/v1/notifications"))["items"]
    assert any(n["body"] == "Minutes were used." for n in notes)


def test_add_on_credits_are_used_after_the_allowance(bw: World, billing_settings: Settings) -> None:
    learner = bw.user()
    buy(learner, "voice_minutes_60")
    meters = {m["kind"]: m for m in account(learner)["meters"]}
    assert (meters["voice_seconds"]["limit"], meters["voice_seconds"]["credits"]) == (600, 3600)

    async def use(session: AsyncSession) -> list[int]:
        ents = Entitlements(session, learner.user_id, billing_settings)
        a = await ents.record("voice_seconds", 500)  # within the free 10 minutes
        b = await ents.record("voice_seconds", 300)  # 100 from the plan, 200 from credits
        return [a.from_credits, b.from_credits]

    assert bw.run(use) == [0, 200]
    meters = {m["kind"]: m for m in account(learner)["meters"]}
    assert (meters["voice_seconds"]["used"], meters["voice_seconds"]["credits"]) == (600, 3400)
    assert meters["voice_seconds"]["state"] == "ok"
    # A staff refund of the add-on revokes what's left of its credits.
    staff = bw.user(Role.SUPPORT)
    (payment,) = payments(learner)
    ok(
        staff.post(
            f"/v1/admin/users/{learner.user_id}/payments/{payment['id']}/refund",
            json={"reason": "Goodwill"},
        ),
        201,
    )
    meters = {m["kind"]: m for m in account(learner)["meters"]}
    assert meters["voice_seconds"]["credits"] == 0


def test_limits_refuse_only_while_enforcement_is_on(bw: World) -> None:
    gateway = bw.client.app.state.ai
    provider = Scripted(AiProvider.GEMINI, [])
    saved = dict(gateway.providers)
    gateway.providers.clear()
    gateway.providers[AiProvider.GEMINI] = provider
    try:
        learner = bw.user()

        async def nine(session: AsyncSession) -> None:
            ents = Entitlements(session, learner.user_id, bw.client.app.state.settings)
            for _ in range(9):
                await ents.record("tutor_message")

        bw.run(nine)
        meters = {m["kind"]: m for m in account(learner)["meters"]}
        assert meters["tutor_message"]["state"] == "warning"  # 9 of 10
        provider.script += [json.dumps(CORRECTION)] * 3
        ok(learner.post("/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))
        assert {m["kind"]: m for m in account(learner)["meters"]}["tutor_message"][
            "state"
        ] == "exhausted"
        # Off: the 11th message still works (and is counted).
        ok(learner.post("/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))
        enforce(bw)
        refused = learner.post(
            "/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}
        )
        assert refused.status_code == 402
        problem = refused.json()
        assert (problem["code"], problem["kind"], problem["per"]) == (
            "quota_exceeded",
            "tutor_message",
            "day",
        )
        assert problem["title"] == "You've used today's AI tutor messages"
        assert len(provider.requests) == 2  # the refused message never reached the AI
        assert account(learner)["enforced"]
        # A paid plan lifts the limit.
        buy(learner, "exam_prep_monthly")
        provider.script.append(json.dumps(CORRECTION))
        ok(learner.post("/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))
    finally:
        gateway.providers.clear()
        gateway.providers.update(saved)

    async def counted(session: AsyncSession) -> int:
        rows = await session.scalars(
            select(UsageEvent).where(UsageEvent.user_id == learner.user_id)
        )
        return len(rows.all())

    assert bw.run(counted) == 12


def test_mock_orals_need_a_bought_credit_when_enforced(bw: World) -> None:
    enforce(bw)
    learner = bw.user()
    body = {
        "blueprint_id": "goethe_a1",
        "availability": "Weekday evenings",
        "time_zone": "Asia/Kolkata",
    }
    refused = learner.post("/v1/exams/checkpoints", json=body)
    assert (refused.status_code, refused.json()["code"]) == (402, "quota_exceeded")
    assert refused.json()["title"] == "Mock oral exams with an examiner aren't part of your plan"
    buy(learner, "mock_oral")
    requested = learner.post("/v1/exams/checkpoints", json=body)
    assert requested.status_code == 201, requested.text


def test_grants_give_a_plan_with_a_reason(bw: World) -> None:
    learner = bw.user()
    support = bw.user(Role.SUPPORT)
    no_reason = support.post(
        f"/v1/admin/users/{learner.user_id}/grants",
        json={"plan_code": "exam_prep_annual", "days": 30, "reason": ""},
    )
    assert no_reason.json()["code"] == "validation_failed"
    grant = ok(
        support.post(
            f"/v1/admin/users/{learner.user_id}/grants",
            json={"plan_code": "exam_prep_annual", "days": 30, "reason": "Exam board partner"},
        ),
        201,
    )
    acc = account(learner)
    assert (acc["plan"]["code"], acc["source"], acc["managed_in"]) == (
        "exam_prep_annual",
        "grant",
        "support",
    )
    staff_view = ok(support.get(f"/v1/admin/users/{learner.user_id}/billing"))
    assert staff_view["grants"][0]["reason"] == "Exam board partner"
    assert (
        learner.post(
            f"/v1/admin/users/{learner.user_id}/grants",
            json={"plan_code": "level_pass", "days": 1, "reason": "me"},
        ).status_code
        == 403
    )
    ok(
        support.delete(
            f"/v1/admin/users/{learner.user_id}/grants/{grant['id']}",
            params={"reason": "Partnership ended"},
        )
    )
    assert account(learner)["plan"]["code"] == "free"
    examiner = bw.user(Role.EXAMINER)
    assert examiner.get(f"/v1/admin/users/{learner.user_id}/billing").status_code == 403


def test_price_changes_need_a_second_person(bw: World, billing_settings: Settings) -> None:
    first, second = bw.user(Role.FINANCE), bw.user(Role.FINANCE)
    support = bw.user(Role.SUPPORT)
    proposal = {"price_minor": 79_900, "reason": "Approved after the pricing study"}
    path = "/v1/admin/billing/plans/exam_prep_monthly/price-changes"
    assert support.post(path, json=proposal).status_code == 403
    change = ok(first.post(path, json=proposal), 201)
    assert first.post(path, json=proposal).json()["code"] == "price_change_pending"
    own = first.post(
        f"/v1/admin/billing/price-changes/{change['id']}/approve",
        json={"reason": "Approving my own"},
    )
    assert own.status_code == 403
    # The proposer may withdraw their own proposal.
    withdrawn = ok(first.post(path.replace("exam_prep_monthly", "level_pass"), json=proposal), 201)
    rejected = ok(
        first.post(
            f"/v1/admin/billing/price-changes/{withdrawn['id']}/reject",
            json={"reason": "Proposed by mistake"},
        )
    )
    assert rejected["status"] == "rejected"
    plans = {p["code"]: p for p in ok(first.get("/v1/admin/billing/plans"))}
    assert plans["exam_prep_monthly"]["pending_price_change"]["price_minor"] == 79_900
    assert plans["exam_prep_monthly"]["price_minor"] == 69_900  # unchanged until approved
    ok(
        second.post(
            f"/v1/admin/billing/price-changes/{change['id']}/approve",
            json={"reason": "Checked with legal"},
        )
    )
    monthly = {p["code"]: p for p in ok(bw.client.get(f"{B}/plans"))}["exam_prep_monthly"]
    assert (monthly["price_minor"], monthly["price_approved"]) == (79_900, True)
    # Other plan details change without a second person, with a reason.
    edited = ok(
        first.patch(
            "/v1/admin/billing/plans/free",
            json={
                "allowances": {"tutor_message": {"limit": 15, "per": "day"}},
                "reason": "More free messages for launch",
            },
        )
    )
    assert edited["raw_allowances"]["tutor_message"] == {"limit": 15, "per": "day"}
    unknown = first.patch(
        "/v1/admin/billing/plans/free",
        json={
            "allowances": {"teleport": {"limit": 1, "per": "day"}},
            "reason": "typo test",
        },
    )
    assert unknown.json()["code"] == "usage_kind_unknown"

    # Production never sells a plan whose price is unapproved.
    production = billing_settings.model_copy(update={"environment": Environment.PRODUCTION})
    learner = bw.user()

    async def attempt(session: AsyncSession) -> str:
        try:
            await BillingService(session, production).start_checkout(
                learner.user_id, "exam_prep_annual", "29"
            )
        except AppError as exc:
            return exc.code
        return "sold"

    assert bw.run(attempt) == "plan_not_for_sale"


def _rc(type_: str, user: uuid.UUID, **extra: Any) -> bytes:
    now_ms = int(datetime.now(UTC).timestamp() * 1000)
    event = {
        "id": str(uuid.uuid4()),
        "type": type_,
        "app_user_id": str(user),
        "store": "PLAY_STORE",
        "product_id": "exam_prep_monthly:monthly",
        "transaction_id": f"GPA.{uuid.uuid4().hex[:12]}",
        "original_transaction_id": "GPA.original-1",
        "price_in_purchased_currency": 699.0,
        "currency": "INR",
        "event_timestamp_ms": now_ms,
        "expiration_at_ms": now_ms + 30 * 86_400_000,
    } | extra
    return json.dumps({"api_version": "1.0", "event": event}).encode()


def test_google_play_purchases_arrive_through_revenuecat(bw: World) -> None:
    learner = bw.user()
    hook = f"{B}/webhooks/revenuecat"
    body = _rc("INITIAL_PURCHASE", learner.user_id)
    assert bw.client.post(hook, content=body, headers={"Authorization": "wrong"}).status_code == 401
    assert ok(bw.client.post(hook, content=body, headers={"Authorization": RC_AUTH})) == {
        "outcomes": ["applied"]
    }
    acc = account(learner)
    assert (acc["plan"]["code"], acc["managed_in"]) == ("exam_prep_monthly", "store")
    assert acc["store_manage_url"].startswith("https://play.google.com/store/account/subscriptions")
    cancel = learner.post(f"{B}/subscription/cancel")
    assert (cancel.status_code, cancel.json()["code"]) == (409, "manage_in_store")
    (payment,) = payments(learner)
    assert payment["provider"] == "google_play"
    assert payment["invoice_id"] is None
    refund = learner.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "please"})
    assert refund.json()["code"] == "refund_in_store"
    # Cancelled in the store: still active until it expires, then free.
    ok(
        bw.client.post(
            hook,
            content=_rc("CANCELLATION", learner.user_id, cancel_reason="UNSUBSCRIBE"),
            headers={"Authorization": RC_AUTH},
        )
    )
    assert not account(learner)["renews"]
    ok(
        bw.client.post(
            hook, content=_rc("EXPIRATION", learner.user_id), headers={"Authorization": RC_AUTH}
        )
    )
    assert account(learner)["plan"]["code"] == "free"
    unknown = _rc("INITIAL_PURCHASE", uuid.uuid4())
    assert ok(bw.client.post(hook, content=unknown, headers={"Authorization": RC_AUTH})) == {
        "outcomes": ["unknown_user"]
    }


def test_learners_only_see_their_own_billing(bw: World) -> None:
    learner, other = bw.user(), bw.user()
    done = buy(learner, "level_pass")
    assert other.get(f"{B}/checkouts/{done['id']}").status_code == 404
    (payment,) = payments(learner)
    assert (
        other.post(f"{B}/payments/{payment['id']}/refund", json={"reason": "not mine"}).status_code
        == 404
    )
    assert payments(other) == []

    async def subs(session: AsyncSession) -> int:
        return len((await session.scalars(select(Subscription))).all())

    assert bw.run(subs) == 1

    async def credits(session: AsyncSession) -> int:
        return len((await session.scalars(select(Credit))).all())

    assert bw.run(credits) == 0
