"""Deleting an account (docs/SECURITY.md, "Account deletion"): by the learner or by support,
with the sign-in user, the renewal, the recordings and the tombstone; GST invoices are kept."""

import asyncio
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.main import create_app
from deutschai.modules.billing.models import (
    Invoice,
    Payment,
    Provider,
    Subscription,
    SubscriptionStatus,
)
from deutschai.modules.billing.repository import BillingRepository
from deutschai.modules.identity.models import DeletedAccount
from deutschai.modules.identity.permissions import Role
from deutschai.modules.registry import SCHEMAS
from deutschai.platform.config import Settings
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.integration.test_isolation import _seed_learner
from tests.integration.test_operations_api import audit

pytestmark = pytest.mark.integration

CONFIRM = {"confirm": "DELETE"}


def _owned_rows(world: World, user_id: uuid.UUID) -> int:
    async def count(session: AsyncSession) -> int:
        tables = await session.execute(
            text(
                "SELECT table_schema, table_name FROM information_schema.columns "
                "WHERE column_name = 'user_id' AND table_schema = ANY(:s)"
            ),
            {"s": list(SCHEMAS)},
        )
        total = 0
        for schema, table in tables.all():
            total += int(
                await session.scalar(
                    text(f'SELECT count(*) FROM "{schema}"."{table}" WHERE user_id = :u'),  # noqa: S608 - names from information_schema
                    {"u": user_id},
                )
                or 0
            )
        total += int(
            await session.scalar(
                text("SELECT count(*) FROM identity.users WHERE id = :u"), {"u": user_id}
            )
            or 0
        )
        return total

    return world.run(count)


def _add_invoice(world: World, user_id: uuid.UUID) -> uuid.UUID:
    async def add(session: AsyncSession) -> uuid.UUID:
        payment = await session.scalar(select(Payment).where(Payment.user_id == user_id))
        assert payment is not None
        invoice = Invoice(
            number=f"DAI/2026-27/{uuid.uuid4().hex[:6]}",
            payment_id=payment.id,
            user_id=user_id,
            buyer_state="29",
            seller={"name": "Specimen"},
            description="Exam prep, 1 year",
            taxable_minor=423_644,
            cgst_minor=38_128,
            sgst_minor=38_128,
            igst_minor=0,
            total_minor=499_900,
            specimen=True,
        )
        session.add(invoice)
        await session.flush()
        return invoice.id

    return world.run(add)


def _put_recording(client: TestClient, user_id: uuid.UUID) -> str:
    key = f"recordings/{user_id}/{uuid.uuid4()}.webm"
    asyncio.run(client.app.state.speech_store.put(key, b"audio", "audio/webm"))  # type: ignore[attr-defined]
    return key


def _keys(client: TestClient, prefix: str) -> list[str]:
    return asyncio.run(client.app.state.speech_store.keys(prefix))  # type: ignore[attr-defined,no-any-return]


def test_a_learner_deletes_their_account_and_everything_in_it(world: World) -> None:
    learner = world.user()
    _seed_learner(world, learner)
    invoice_id = _add_invoice(world, learner.user_id)
    _put_recording(world.client, learner.user_id)
    other = world.user()
    kept = _put_recording(world.client, other.user_id)
    assert _owned_rows(world, learner.user_id) > 10

    preview = ok(learner.get("/v1/me/deletion"))
    assert preview["can_delete"] is True
    assert preview["renewal_cancelled"] is True  # the seeded Razorpay plan renews
    assert preview["invoices_kept"] == 1

    assert learner.post("/v1/me/delete", json={}).status_code == 400  # must confirm
    assert learner.post("/v1/me/delete", json={"confirm": "yes"}).status_code == 400
    assert learner.post("/v1/me/delete", json=CONFIRM).status_code == 204

    assert _owned_rows(world, learner.user_id) == 0
    assert _keys(world.client, f"recordings/{learner.user_id}/") == []
    assert _keys(world.client, "recordings/") == [kept]  # other learners' files stay

    async def after(session: AsyncSession) -> tuple[Invoice | None, DeletedAccount | None]:
        return (
            await session.get(Invoice, invoice_id),
            await session.get(DeletedAccount, learner.user_id),
        )

    invoice, tombstone = world.run(after)
    assert invoice is not None
    assert invoice.user_id is None
    assert invoice.payment_id is None
    assert tombstone is not None
    assert tombstone.initiated_by == "self"

    # A token issued before the deletion can't bring the account back.
    gone = learner.get("/v1/me")
    assert gone.status_code == 401
    assert gone.json()["code"] == "account_deleted"
    assert _owned_rows(world, learner.user_id) == 0
    # Other learners are untouched.
    assert ok(other.get("/v1/me"))["user_id"] == str(other.user_id)


def test_staff_accounts_cannot_be_deleted_by_themselves(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    preview = ok(editor.get("/v1/me/deletion"))
    assert preview == {**preview, "can_delete": False, "blocked_reason": "staff_account"}
    response = editor.post("/v1/me/delete", json=CONFIRM)
    assert response.status_code == 409
    assert response.json()["code"] == "staff_account"
    assert ok(editor.get("/v1/me"))["roles"] == ["content_editor"]


def _store_plan(world: World, learner: Actor, *, renews: bool) -> None:
    async def seed(session: AsyncSession) -> None:
        now = datetime.now(UTC)
        await BillingRepository(session, learner.user_id).create_subscription(
            plan_code="exam_prep_annual",
            status=SubscriptionStatus.ACTIVE,
            provider=Provider.GOOGLE_PLAY,
            auto_renews=renews,
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
            provider_subscription_id=f"gpa_{uuid.uuid4().hex}",
        )

    world.run(seed)


def test_a_google_play_plan_must_be_cancelled_in_the_store_first(world: World) -> None:
    learner = world.user()
    _store_plan(world, learner, renews=True)
    preview = ok(learner.get("/v1/me/deletion"))
    assert preview["blocked_reason"] == "manage_in_store"
    assert preview["store_manage_url"].startswith("https://play.google.com/")
    refused = learner.post("/v1/me/delete", json=CONFIRM)
    assert refused.status_code == 409
    assert refused.json()["code"] == "manage_in_store"
    assert _owned_rows(world, learner.user_id) > 0

    async def cancelled_in_store(session: AsyncSession) -> None:
        sub = await session.scalar(
            select(Subscription).where(Subscription.user_id == learner.user_id)
        )
        assert sub is not None
        sub.auto_renews = False

    world.run(cancelled_in_store)
    assert ok(learner.get("/v1/me/deletion"))["can_delete"] is True
    assert learner.post("/v1/me/delete", json=CONFIRM).status_code == 204
    assert _owned_rows(world, learner.user_id) == 0


def test_support_deletes_an_account_on_request_and_it_is_recorded(world: World) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"display_name": "Asha"}))
    support = world.user(Role.SUPPORT)
    path = f"/v1/admin/support/users/{learner.user_id}/delete"
    body = {"reason": "Emailed a deletion request", "confirm_user_id": str(learner.user_id)}

    assert world.user(Role.CONTENT_EDITOR).post(path, json=body).status_code == 403
    assert world.user(Role.FINANCE).post(path, json=body).status_code == 403
    mismatch = support.post(path, json={**body, "confirm_user_id": str(uuid.uuid4())})
    assert mismatch.status_code == 400
    assert mismatch.json()["code"] == "confirmation_mismatch"
    assert support.post(path, json={"confirm_user_id": str(learner.user_id)}).status_code == 400

    assert support.post(path, json=body).status_code == 204
    assert _owned_rows(world, learner.user_id) == 0
    assert support.post(path, json=body).status_code == 404

    event = audit(world, target=str(learner.user_id))[0]
    assert event["actor_id"] == str(support.user_id)
    assert event["reason"] == "Emailed a deletion request"

    async def initiated(session: AsyncSession) -> str | None:
        row = await session.get(DeletedAccount, learner.user_id)
        return row.initiated_by if row else None

    assert world.run(initiated) == "staff"
    staff = world.user(Role.EXAMINER)
    staff_path = f"/v1/admin/support/users/{staff.user_id}/delete"
    refused = support.post(staff_path, json={**body, "confirm_user_id": str(staff.user_id)})
    assert refused.status_code == 409
    assert refused.json()["code"] == "staff_account"


# --- the Supabase sign-in user ----------------------------------------------------------------


class FakeAuth:
    def __init__(self, status: int) -> None:
        self.status = status
        self.calls: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        return httpx.Response(self.status, json={})


@pytest.fixture
def with_auth(db: str, integration_settings: Settings) -> Iterator[tuple[World, Any]]:
    settings = integration_settings.model_copy(
        update={"supabase_service_role_key": SecretStr("service-role-test")}
    )
    with TestClient(create_app(settings)) as client:

        def use(status: int) -> FakeAuth:
            fake = FakeAuth(status)
            client.app.state.http = httpx.AsyncClient(transport=httpx.MockTransport(fake))  # type: ignore[attr-defined]
            return fake

        yield World(client, db), use


def test_the_sign_in_user_is_deleted_too(with_auth: tuple[World, Any]) -> None:
    world, use = with_auth
    learner = world.user()
    fake = use(200)
    assert learner.post("/v1/me/delete", json=CONFIRM).status_code == 204
    (call,) = fake.calls
    assert call.method == "DELETE"
    assert call.url.path == f"/auth/v1/admin/users/{learner.user_id}"
    assert call.headers["authorization"] == "Bearer service-role-test"


def test_nothing_is_deleted_when_the_sign_in_service_fails(with_auth: tuple[World, Any]) -> None:
    world, use = with_auth
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"display_name": "Ravi"}))
    use(500)
    before = _owned_rows(world, learner.user_id)
    failed = learner.post("/v1/me/delete", json=CONFIRM)
    assert failed.status_code == 503
    assert failed.json()["code"] == "auth_unavailable"
    assert _owned_rows(world, learner.user_id) == before

    async def tombstones(session: AsyncSession) -> int:
        return int(
            await session.scalar(
                select(func.count())
                .select_from(DeletedAccount)
                .where(DeletedAccount.id == learner.user_id)
            )
            or 0
        )

    assert world.run(tombstones) == 0
    use(404)  # already gone at Supabase counts as deleted
    assert learner.post("/v1/me/delete", json=CONFIRM).status_code == 204
    assert _owned_rows(world, learner.user_id) == 0
