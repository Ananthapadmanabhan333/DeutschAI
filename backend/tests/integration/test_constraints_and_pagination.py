import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.models import PaymentStatus, Provider, SubscriptionStatus
from deutschai.modules.billing.repository import BillingRepository
from deutschai.modules.engagement.models import NotificationCategory
from deutschai.modules.engagement.repository import EngagementRepository
from deutschai.modules.tutor.models import AIMessage, ConversationMode, MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from tests.integration.conftest import World
from tests.integration.content_fixtures import ok

pytestmark = pytest.mark.integration
NOW = datetime.now(UTC)


def _subscription(**overrides: object) -> dict[str, object]:
    values: dict[str, object] = {
        "plan_code": "exam_prep_monthly",
        "status": SubscriptionStatus.ACTIVE,
        "provider": Provider.RAZORPAY,
        "auto_renews": True,
        "current_period_start": NOW,
        "current_period_end": NOW + timedelta(days=30),
    }
    values.update(overrides)
    return values


@pytest.mark.parametrize(
    ("label", "overrides"),
    [
        ("period_order", {"current_period_end": NOW - timedelta(days=1)}),
        ("cancelled_consistency", {"status": SubscriptionStatus.CANCELLED}),
        ("plan_code_format", {"plan_code": "Exam Prep"}),
    ],
)
def test_subscription_rules(world: World, label: str, overrides: dict[str, object]) -> None:
    user = world.user()

    async def work(session: AsyncSession) -> None:
        await BillingRepository(session, user.user_id).create_subscription(
            **_subscription(**overrides)
        )  # type: ignore[arg-type]

    with pytest.raises(IntegrityError, match=label):
        world.run(work)


def test_only_one_live_subscription_per_learner(world: World) -> None:
    user = world.user()

    async def work(session: AsyncSession) -> None:
        repo = BillingRepository(session, user.user_id)
        await repo.create_subscription(**_subscription())  # type: ignore[arg-type]
        await repo.create_subscription(**_subscription(status=SubscriptionStatus.PAST_DUE))  # type: ignore[arg-type]

    with pytest.raises(IntegrityError, match="one_live_per_user"):
        world.run(work)


@pytest.mark.parametrize(
    ("label", "overrides"),
    [
        ("amount_positive", {"amount_minor": 0}),
        ("currency_iso4217", {"currency": "inr"}),
        ("paid_at_when_paid", {"status": PaymentStatus.SUCCEEDED, "paid_at": None}),
    ],
)
def test_payment_rules(world: World, label: str, overrides: dict[str, object]) -> None:
    user = world.user()
    values: dict[str, object] = {
        "provider": Provider.GOOGLE_PLAY,
        "provider_payment_id": f"gpa_{uuid.uuid4().hex}",
        "amount_minor": 69_900,
        "currency": "INR",
        "status": PaymentStatus.PENDING,
    }
    values.update(overrides)

    async def work(session: AsyncSession) -> None:
        await BillingRepository(session, user.user_id).record_payment(**values)  # type: ignore[arg-type]

    with pytest.raises(IntegrityError, match=label):
        world.run(work)


def test_provider_payment_ids_are_unique(world: World) -> None:
    user = world.user()

    async def work(session: AsyncSession) -> None:
        repo = BillingRepository(session, user.user_id)
        for _ in range(2):
            await repo.record_payment(
                provider=Provider.RAZORPAY,
                provider_payment_id="pay_same",
                amount_minor=100,
                currency="INR",
                status=PaymentStatus.PENDING,
            )

    with pytest.raises(IntegrityError, match="provider_payment_id"):
        world.run(work)


def test_only_assistant_messages_carry_model_metadata(world: World) -> None:
    user = world.user()

    async def work(session: AsyncSession) -> None:
        conversation = await TutorRepository(session, user.user_id).create_conversation(
            ConversationMode.ROLE_PLAY, scenario_code="doctor_appointment"
        )
        session.add(
            AIMessage(
                conversation_id=conversation.id,
                user_id=user.user_id,
                role=MessageRole.USER,
                content="Hallo",
                model="pretend-model",
            )
        )
        await session.flush()

    with pytest.raises(IntegrityError, match="ai_metadata_only_on_assistant"):
        world.run(work)


def test_sessions_cannot_end_before_they_start(world: World) -> None:
    user = world.user()

    async def work(session: AsyncSession) -> None:
        await session.execute(
            text(
                "INSERT INTO learning.learning_sessions "
                "(id, user_id, client, started_at, ended_at, duration_seconds) "
                "VALUES (:id, :u, 'web', now(), now() - interval '1 hour', 0)"
            ),
            {"id": uuid.uuid4(), "u": user.user_id},
        )

    with pytest.raises(IntegrityError, match="ends_after_start"):
        world.run(work)


def test_notifications_page_through_without_gaps_or_duplicates(world: World) -> None:
    learner = world.user()

    async def seed(session: AsyncSession) -> None:
        repo = EngagementRepository(session, learner.user_id)
        for n in range(25):
            await repo.notify(NotificationCategory.SYSTEM, f"Notice {n}", "Body")

    world.run(seed)
    seen: list[str] = []
    cursor = None
    page_sizes = []
    while True:
        params: dict[str, object] = {"limit": 10, **({"cursor": cursor} if cursor else {})}
        page = ok(learner.get("/v1/notifications", params=params))
        page_sizes.append(len(page["items"]))
        seen += [n["title"] for n in page["items"]]
        cursor = page["next_cursor"]
        if not cursor:
            break
    assert page_sizes == [10, 10, 5]
    assert seen == [f"Notice {n}" for n in reversed(range(25))]  # newest first

    assert ok(learner.post("/v1/notifications/read-all")) == {"marked_read": 25}
    assert ok(learner.get("/v1/notifications", params={"unread": True}))["items"] == []
    assert learner.get("/v1/notifications", params={"limit": 101}).status_code == 400


def test_messages_are_listed_oldest_first(world: World) -> None:
    learner = world.user()

    async def seed(session: AsyncSession) -> str:
        repo = TutorRepository(session, learner.user_id)
        conversation = await repo.create_conversation(ConversationMode.QA)
        for n in range(5):
            await repo.add_message(conversation.id, MessageRole.USER, f"Frage {n}")
        return str(conversation.id)

    conversation_id = world.run(seed)
    first = ok(learner.get(f"/v1/ai/conversations/{conversation_id}/messages", params={"limit": 3}))
    second = ok(
        learner.get(
            f"/v1/ai/conversations/{conversation_id}/messages",
            params={"limit": 3, "cursor": first["next_cursor"]},
        )
    )
    contents = [m["content"] for m in first["items"] + second["items"]]
    assert contents == [f"Frage {n}" for n in range(5)]
    assert second["next_cursor"] is None
    assert ok(learner.get(f"/v1/ai/conversations/{conversation_id}"))["last_message_at"]
    assert learner.delete(f"/v1/ai/conversations/{conversation_id}").status_code == 204
    assert learner.get(f"/v1/ai/conversations/{conversation_id}").status_code == 404
