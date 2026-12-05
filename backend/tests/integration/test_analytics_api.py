"""Product analytics through the API with real PostgreSQL (docs/ANALYTICS.md).

Checked here: consent (none stored until allowed; withdrawing deletes what was collected);
the event schema refusing free text and unknown properties; pseudonymous storage that still
goes with the learner on deletion and in data exports; dashboard access by role, audited;
the launch KPIs, funnel and cohorts on seeded learners, with small groups hidden; the weekly
summary on demand and as a Monday notification, once, and only when kept on.
"""

import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.main import create_app
from deutschai.modules.analytics.models import Event, Subject
from deutschai.modules.content.models import ErrorCategory
from deutschai.modules.engagement.push import LogPush
from deutschai.modules.engagement.weekly import send_weekly_summaries
from deutschai.modules.identity.permissions import Role
from deutschai.modules.learning import public as learning_public
from deutschai.modules.learning.models import LearnerMistake, MistakeSource
from deutschai.modules.ops.models import AuditEvent
from deutschai.modules.tutor.models import ConversationMode, MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from deutschai.modules.writing import public as writing_public
from deutschai.platform.config import Settings
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok

pytestmark = pytest.mark.integration
IST = ZoneInfo("Asia/Kolkata")


def ev(name: str, props: dict[str, Any], **extra: Any) -> dict[str, Any]:
    return {
        "name": name,
        "props": props,
        "platform": "web",
        "occurred_at": datetime.now(UTC).isoformat(),
        **extra,
    }


def stored(world: World) -> int:
    async def count(session: AsyncSession) -> int:
        return int(await session.scalar(select(func.count()).select_from(Event)) or 0)

    return world.run(count)


def test_events_are_stored_only_with_consent(world: World) -> None:
    learner = world.user()
    assert ok(learner.get("/v1/me/analytics-consent"))["granted"] is None
    batch = {"events": [ev("paywall_viewed", {"surface": "plans_page"})]}
    assert ok(learner.post("/v1/analytics/events", json=batch), 202) == {
        "stored": 0,
        "dropped": 1,
        "consent": False,
    }
    ok(learner.put("/v1/me/analytics-consent", json={"granted": False}))
    assert ok(learner.post("/v1/analytics/events", json=batch), 202)["stored"] == 0
    assert stored(world) == 0

    consent = ok(learner.put("/v1/me/analytics-consent", json={"granted": True}))
    assert consent["granted"] is True
    assert consent["decided_at"]
    old = (datetime.now(UTC) - timedelta(days=8)).isoformat()
    result = ok(
        learner.post(
            "/v1/analytics/events",
            json={
                "events": [
                    ev("onboarding_step_viewed", {"step": "level"}, app_version="0.3.1"),
                    ev("feature_opened", {"feature": "tutor"}),
                    ev("weekly_summary_opened", {}, occurred_at=old),
                ]
            },
        ),
        202,
    )
    assert result == {"stored": 2, "dropped": 1, "consent": True}
    assert stored(world) == 2

    # Withdrawing consent deletes what was collected.
    ok(learner.put("/v1/me/analytics-consent", json={"granted": False}))
    assert stored(world) == 0


@pytest.mark.parametrize(
    "event",
    [
        ev("onboarding_step_viewed", {"step": "level", "note": "free text"}),  # unknown prop
        ev("onboarding_step_viewed", {"step": "Tell us about yourself"}),  # not an enum value
        ev("plan_chosen", {"plan_code": "My Plan"}),  # not a code
        ev("search_typed", {"query": "Hallo"}),  # not in the taxonomy
        ev("feature_opened", {"feature": "tutor"}, platform="desktop"),
        ev("feature_opened", {"feature": "tutor"}, email="a@b.c"),
    ],
)
def test_the_schema_refuses_free_text_and_unknown_fields(
    world: World, event: dict[str, Any]
) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/analytics-consent", json={"granted": True}))
    response = learner.post("/v1/analytics/events", json={"events": [event]})
    assert response.status_code == 400, response.text
    assert stored(world) == 0


def test_events_are_pseudonymous_but_leave_with_the_learner(world: World) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/analytics-consent", json={"granted": True}))
    ok(
        learner.post(
            "/v1/analytics/events",
            json={"events": [ev("feature_opened", {"feature": "writing"})]},
        ),
        202,
    )

    async def subject_ids(session: AsyncSession) -> tuple[uuid.UUID, uuid.UUID]:
        subject = (await session.scalars(select(Subject))).one()
        event = (await session.scalars(select(Event))).one()
        return subject.id, event.subject_id

    subject, on_event = world.run(subject_ids)
    assert subject == on_event
    assert subject != learner.user_id

    support = world.user(Role.SUPPORT)
    export = ok(
        support.post(
            f"/v1/admin/support/users/{learner.user_id}/export", json={"reason": "DPDP request"}
        )
    )
    assert export["tables"]["analytics.events"][0]["name"] == "feature_opened"
    assert export["tables"]["analytics.consents"][0]["granted"] is True

    async def delete(session: AsyncSession) -> None:
        await session.execute(
            text("DELETE FROM identity.users WHERE id = :u"), {"u": learner.user_id}
        )

    world.run(delete)
    assert stored(world) == 0


def test_dashboards_are_for_analysts_and_views_are_audited(world: World) -> None:
    for role in (None, Role.SUPPORT, Role.CONTENT_EDITOR):
        actor = world.user(role) if role else world.user()
        assert actor.get("/v1/admin/analytics/dashboard").status_code == 403
    analyst = world.user(Role.PRODUCT_ANALYST)
    board = ok(analyst.get("/v1/admin/analytics/dashboard", params={"days": 14}))
    assert board["days"] == 14
    assert board["min_group"] == 10
    assert ok(world.user(Role.FINANCE).get("/v1/admin/analytics/dashboard"))["days"] == 30
    definitions = ok(analyst.get("/v1/admin/analytics/metrics"))
    assert {m["key"] for m in definitions} >= {"d7_retention", "activation", "ai_cost_ratio"}

    async def views(session: AsyncSession) -> int:
        return int(
            await session.scalar(
                select(func.count())
                .select_from(AuditEvent)
                .where(
                    AuditEvent.actor_id == analyst.user_id, AuditEvent.action == "analytics.view"
                )
            )
            or 0
        )

    assert world.run(views) == 1


# --- KPIs on seeded learners ----------------------------------------------------------------


@pytest.fixture
def small(db: str, integration_settings: Settings) -> Iterator[World]:
    """The API with no minimum group, so a handful of test learners are shown."""
    settings = integration_settings.model_copy(update={"analytics_min_group": 1})
    with TestClient(create_app(settings)) as client:
        yield World(client, db)


def noon(day: date) -> datetime:
    return datetime.combine(day, time(12, 0), IST)


def seed_learner(
    world: World, signed_up: date, active_days: list[date], *, onboarded: bool
) -> Actor:
    learner = world.user()
    if onboarded:
        ok(learner.put("/v1/me/profile", json={"display_name": "Test"}))

    async def seed(session: AsyncSession) -> None:
        await session.execute(
            text("UPDATE identity.users SET created_at = :t WHERE id = :u"),
            {"t": noon(signed_up), "u": learner.user_id},
        )
        tutor = TutorRepository(session, learner.user_id)
        conversation = await tutor.create_conversation(ConversationMode.QA, title="Dativ")
        for day in active_days:
            message = await tutor.add_message(conversation.id, MessageRole.USER, "Warum?")
            await session.execute(
                text("UPDATE tutor.ai_messages SET created_at = :t WHERE id = :m"),
                {"t": noon(day), "m": message.id},
            )

    world.run(seed)
    return learner


def test_launch_kpis_funnel_and_cohorts(small: World, monkeypatch: pytest.MonkeyPatch) -> None:
    today = datetime.now(IST).date()
    signed = today - timedelta(days=8)
    a = seed_learner(
        small, signed, [signed + timedelta(days=1), signed + timedelta(days=7)], onboarded=True
    )
    seed_learner(small, signed, [], onboarded=False)
    seed_learner(small, today, [], onboarded=True)
    small.user(Role.CONTENT_EDITOR)  # staff are not learners

    async def lessons(session: AsyncSession, since: datetime) -> list[tuple[uuid.UUID, datetime]]:
        return [(a.user_id, noon(signed + timedelta(days=i))) for i in (0, 1, 2)]

    async def texts(session: AsyncSession, tz: str, since: datetime) -> set[tuple[uuid.UUID, date]]:
        return {(a.user_id, signed + timedelta(days=2))}

    monkeypatch.setattr(learning_public, "lesson_completions", lessons)
    monkeypatch.setattr(writing_public, "active_user_days", texts)

    analyst = small.user(Role.PRODUCT_ANALYST)
    board = ok(analyst.get("/v1/admin/analytics/dashboard"))
    m = {x["key"]: x for x in board["metrics"]}
    assert m["onboarding_completion"]["value"] == pytest.approx(66.67)
    assert (m["d1_retention"]["numerator"], m["d1_retention"]["denominator"]) == (1, 2)
    assert m["d7_retention"]["value"] == 50.0
    assert m["d7_retention"]["meets"] == "stretch"
    assert m["d30_retention"]["status"] == "no_data"
    assert (m["activation"]["value"], m["activation"]["meets"]) == (50.0, "stretch")
    assert m["weekly_actives"]["value"] == 1.0
    assert m["nps"]["status"] == "outside"
    funnel = {s["label"]: s["learners"] for s in board["funnel"]}
    assert funnel["Signed up"] == 3
    assert funnel["Finished onboarding"] == 2
    assert funnel["Came back on a later day"] == 1
    assert funnel["Spoke or wrote"] == 1
    cohort = next(c for c in board["cohorts"] if c["learners"] == 2)
    assert cohort["d1"] == 50.0
    assert cohort["d30"] is None
    features = {f["feature"]: f["learners"] for f in board["features"]}
    assert features["AI tutor"] == 1


def test_small_groups_are_hidden(world: World) -> None:
    today = datetime.now(IST).date()
    seed_learner(world, today - timedelta(days=3), [today - timedelta(days=2)], onboarded=True)
    board = ok(world.user(Role.PRODUCT_ANALYST).get("/v1/admin/analytics/dashboard"))
    m = {x["key"]: x for x in board["metrics"]}
    assert m["onboarding_completion"]["status"] == "too_few"
    assert m["onboarding_completion"]["value"] is None
    assert {s["label"]: s["learners"] for s in board["funnel"]}["Signed up"] is None


# --- weekly summary -------------------------------------------------------------------------


def test_weekly_summary_on_demand_and_on_monday(world: World) -> None:
    today = datetime.now(IST).date()
    last_monday = today - timedelta(days=today.weekday() + 7)
    learner = seed_learner(world, last_monday, [last_monday + timedelta(days=1)], onboarded=True)
    ok(learner.put("/v1/me/profile", json={"timezone": "Asia/Kolkata"}))
    summary = ok(learner.get("/v1/me/weekly-summary"))
    assert summary["week_start"] == last_monday.isoformat()
    assert summary["which"] == "last"
    assert summary["active_days"] == 1
    assert summary["minutes"] >= 1
    assert summary["planned_minutes"] == 7 * 15
    current = ok(learner.get("/v1/me/weekly-summary", params={"week": "current"}))
    assert current["week_start"] == (last_monday + timedelta(days=7)).isoformat()

    monday_10 = datetime.combine(last_monday + timedelta(days=7), time(10, 0), IST)
    sender = LogPush()
    settings = world.client.app.state.settings

    async def run(session: AsyncSession, at: datetime = monday_10) -> int:
        return await send_weekly_summaries(session, settings, sender, at)

    assert world.run(lambda s: run(s, monday_10 - timedelta(hours=2))) == 0  # before 09:00
    assert world.run(run) == 1
    assert world.run(run) == 0  # once a week
    note = ok(learner.get("/v1/notifications"))["items"][0]
    assert note["data"]["kind"] == "weekly_summary"
    assert note["data"]["url"] == "/progress#week"
    assert note["body"].startswith("Last week:")

    # Turned off in reminder settings: nothing next week.
    prefs = ok(learner.get("/v1/me/reminder-settings"))
    assert prefs["weekly_summary"] is True
    ok(learner.put("/v1/me/reminder-settings", json={**prefs, "weekly_summary": False}))
    next_monday = monday_10 + timedelta(days=7)
    assert world.run(lambda s: run(s, next_monday)) == 0
    # Saving other reminder settings without the field keeps it off.
    without = {k: v for k, v in prefs.items() if k != "weekly_summary"}
    assert ok(learner.put("/v1/me/reminder-settings", json=without))["weekly_summary"] is False


def test_error_profile_for_a_scripted_learner_with_50_mistakes(world: World) -> None:
    """PRD M11 acceptance: the error profile shows the right categories and trend."""
    learner = world.user()
    now = datetime.now(UTC)

    async def seed(session: AsyncSession) -> None:
        plan = [("gender", 1, 30), ("case", 2, 15), ("case", 20, 5)]  # (category, days ago, n)
        for category, days_ago, n in plan:
            for _ in range(n):
                session.add(
                    LearnerMistake(
                        user_id=learner.user_id,
                        source=MistakeSource.EXERCISE,
                        category=ErrorCategory(category),
                        occurred_at=now - timedelta(days=days_ago),
                    )
                )

    world.run(seed)
    summary = {s["category"]: s for s in ok(learner.get("/v1/mistakes/summary"))}
    assert list(summary) == ["gender", "case"]
    assert (summary["gender"]["total"], summary["gender"]["last_14_days"]) == (30, 30)
    assert (summary["case"]["last_14_days"], summary["case"]["previous_14_days"]) == (15, 5)
