"""One learner can never read or change another learner's data, through the API or in the
database itself (composite foreign keys include the owner)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.models import PaymentStatus, Provider, SubscriptionStatus
from deutschai.modules.billing.repository import BillingRepository
from deutschai.modules.engagement.models import NotificationCategory
from deutschai.modules.engagement.repository import AchievementCatalog, EngagementRepository
from deutschai.modules.identity.permissions import Role
from deutschai.modules.learning.models import QuestionResponse
from deutschai.modules.registry import SCHEMAS
from deutschai.modules.tutor.models import AIMessage, ConversationMode, MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import build_course, ok

pytestmark = pytest.mark.integration


def _seed_learner(world: World, learner: Actor) -> dict[str, str]:
    """Give a learner one of everything: session, attempt, mistakes, progress, profile,
    conversation, notification, subscription, payment and an achievement."""
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    ids: dict[str, str] = {"exercise": published.exercise_id, "lesson": published.lesson_id}
    ids["session"] = ok(learner.post("/v1/learning-sessions", json={"client": "web"}), 201)["id"]
    attempt = ok(
        learner.post(
            f"/v1/exercises/{published.exercise_id}/attempts", json={"session_id": ids["session"]}
        ),
        201,
    )
    ids["attempt"] = attempt["id"]
    ok(
        learner.post(
            f"/v1/attempts/{attempt['id']}/submit",
            json={
                "responses": [
                    {"question_id": published.questions["single"], "response": {"option_id": "a"}}
                ]
            },
        )
    )
    ids["mistake"] = ok(learner.get("/v1/mistakes"))["items"][0]["id"]
    ids["open_attempt"] = ok(
        learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201
    )["id"]
    ok(learner.put("/v1/me/profile", json={"display_name": "Owner"}))

    async def seed(session: AsyncSession) -> dict[str, str]:
        tutor = TutorRepository(session, learner.user_id)
        conversation = await tutor.create_conversation(ConversationMode.QA, title="Dativ")
        await tutor.add_message(conversation.id, MessageRole.USER, "Warum 'dem'?")
        await tutor.add_message(
            conversation.id,
            MessageRole.ASSISTANT,
            "Weil 'mit' den Dativ verlangt.",
            provider="test",
            model="test-model",
            prompt_version="tutor/chat@v1",
        )
        note = await EngagementRepository(session, learner.user_id).notify(
            NotificationCategory.LEARNING, "Keep going", "You practised today."
        )
        billing = BillingRepository(session, learner.user_id)
        now = datetime.now(UTC)
        subscription = await billing.create_subscription(
            plan_code="exam_prep_annual",
            status=SubscriptionStatus.ACTIVE,
            provider=Provider.RAZORPAY,
            auto_renews=True,
            current_period_start=now,
            current_period_end=now + timedelta(days=365),
            provider_subscription_id=f"sub_{uuid.uuid4().hex}",
        )
        await billing.record_payment(
            provider=Provider.RAZORPAY,
            provider_payment_id=f"pay_{uuid.uuid4().hex}",
            amount_minor=499_900,
            currency="INR",
            status=PaymentStatus.SUCCEEDED,
            subscription_id=subscription.id,
            paid_at=now,
        )
        achievement = await AchievementCatalog(session).create(
            f"first_mock_{uuid.uuid4().hex[:6]}", "First mock", "Finished a first mock exam."
        )
        await EngagementRepository(session, learner.user_id).award(achievement.id)
        return {
            "conversation": str(conversation.id),
            "notification": str(note.id),
            "subscription": str(subscription.id),
        }

    ids.update(world.run(seed))
    return ids


def test_another_learner_cannot_read_or_change_anything(world: World) -> None:
    owner, other = world.user(), world.user()
    ids = _seed_learner(world, owner)

    by_id = [
        ("GET", f"/v1/attempts/{ids['attempt']}"),
        ("POST", f"/v1/attempts/{ids['open_attempt']}/submit"),
        ("POST", f"/v1/learning-sessions/{ids['session']}/end"),
        ("POST", f"/v1/mistakes/{ids['mistake']}/resolve"),
        ("POST", f"/v1/notifications/{ids['notification']}/read"),
        ("GET", f"/v1/ai/conversations/{ids['conversation']}"),
        ("GET", f"/v1/ai/conversations/{ids['conversation']}/messages"),
        ("DELETE", f"/v1/ai/conversations/{ids['conversation']}"),
    ]
    for method, path in by_id:
        kwargs = {"json": {"responses": []}} if path.endswith("/submit") else {}
        response = other.request(method, path, **kwargs)
        assert response.status_code == 404, (method, path, response.text)

    for path in [
        "/v1/learning-sessions",
        "/v1/attempts",
        "/v1/progress/lessons",
        "/v1/mistakes",
        "/v1/ai/conversations",
        "/v1/notifications",
        "/v1/billing/subscriptions",
        "/v1/billing/payments",
    ]:
        assert ok(other.get(path))["items"] == [], path
    assert ok(other.get("/v1/mistakes/summary")) == []
    assert ok(other.get("/v1/me/achievements")) == []
    assert other.get("/v1/me/profile").status_code == 404
    assert ok(other.post("/v1/notifications/read-all")) == {"marked_read": 0}

    # Using someone else's learning session for your own attempt is refused too.
    borrowed = other.post(
        f"/v1/exercises/{ids['exercise']}/attempts", json={"session_id": ids["session"]}
    )
    assert borrowed.status_code == 404

    # The owner's data is untouched.
    assert len(ok(owner.get("/v1/ai/conversations"))["items"]) == 1
    messages = ok(owner.get(f"/v1/ai/conversations/{ids['conversation']}/messages"))["items"]
    assert [m["ai_generated"] for m in messages] == [False, True]
    assert (
        ok(owner.get("/v1/notifications", params={"unread": True}))["items"][0]["read_at"] is None
    )
    assert ok(owner.get(f"/v1/attempts/{ids['attempt']}"))["status"] == "submitted"
    assert len(ok(owner.get("/v1/me/achievements"))) == 1


def test_the_database_rejects_rows_that_mix_owners(world: World) -> None:
    owner, other = world.user(), world.user()
    ids = _seed_learner(world, owner)

    async def response_on_foreign_attempt(session: AsyncSession) -> None:
        question_id = await session.scalar(text("SELECT id FROM content.questions LIMIT 1"))
        session.add(
            QuestionResponse(
                attempt_id=uuid.UUID(ids["open_attempt"]),
                user_id=other.user_id,
                question_id=question_id,
                response={"option_id": "a"},
                is_correct=False,
                points_awarded=0,
            )
        )
        await session.flush()

    async def message_in_foreign_conversation(session: AsyncSession) -> None:
        session.add(
            AIMessage(
                conversation_id=uuid.UUID(ids["conversation"]),
                user_id=other.user_id,
                role=MessageRole.USER,
                content="Hijack",
            )
        )
        await session.flush()

    async def payment_on_foreign_subscription(session: AsyncSession) -> None:
        await BillingRepository(session, other.user_id).record_payment(
            provider=Provider.RAZORPAY,
            provider_payment_id="pay_hijack",
            amount_minor=100,
            currency="INR",
            status=PaymentStatus.PENDING,
            subscription_id=uuid.UUID(ids["subscription"]),
        )

    for work in (
        response_on_foreign_attempt,
        message_in_foreign_conversation,
        payment_on_foreign_subscription,
    ):
        with pytest.raises(IntegrityError, match="owner"):
            world.run(work)


def test_staff_billing_access_needs_the_permission(world: World) -> None:
    owner = world.user()
    _seed_learner(world, owner)
    path = f"/v1/admin/users/{owner.user_id}/payments"
    assert world.user().get(path).status_code == 403
    assert world.user(Role.CONTENT_EDITOR).get(path).status_code == 403
    payments = ok(world.user(Role.FINANCE).get(path))["items"]
    assert payments[0]["amount_minor"] == 499_900
    assert ok(world.user(Role.SUPPORT).get(f"/v1/admin/users/{owner.user_id}/subscriptions"))[
        "items"
    ]


def test_deleting_a_user_removes_all_of_their_data(world: World) -> None:
    owner = world.user()
    _seed_learner(world, owner)

    async def owned_rows(session: AsyncSession) -> int:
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
                    {"u": owner.user_id},
                )
                or 0
            )
        return total

    assert world.run(owned_rows) > 10

    async def delete_user(session: AsyncSession) -> None:
        await session.execute(
            text("DELETE FROM identity.users WHERE id = :u"), {"u": owner.user_id}
        )

    world.run(delete_user)
    assert world.run(owned_rows) == 0

    async def content_left(session: AsyncSession) -> int:
        return int(await session.scalar(text("SELECT count(*) FROM content.questions")) or 0)

    assert world.run(content_left) == 4  # shared content survives
