"""Daily goal, streak, XP, milestones and reminders through the API with real PostgreSQL
(docs/MOTIVATION.md).

Checked here: offline work credited on the day it happened; minutes, XP and a streak from
completed work; a changed goal leaving past days alone; milestones awarded once with a
notification; reminder settings and "fewer reminders"; reminders at the chosen time, never in
quiet hours, at most one a day, with the exam countdown first.
"""

import uuid
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

import pytest

from deutschai.modules.engagement.motivation import MotivationService, ensure_milestones
from deutschai.modules.engagement.push import LogPush, reminder_for, send_reminders
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import build_course, ok

pytestmark = pytest.mark.integration
RIGHT = {
    "single": {"option_id": "b"},
    "gap": {"gaps": ["dem"]},
    "order": {"order": ["weil", "ich", "müde", "bin"]},
}


def event(type_: str, payload: dict[str, Any], at: datetime) -> dict[str, Any]:
    return {
        "id": str(uuid.uuid4()),
        "type": type_,
        "occurred_at": at.isoformat(),
        "payload": payload,
    }


def published(world: World):  # type: ignore[no-untyped-def]
    return build_course(
        world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER), word_list=True
    )


def answers(course: Any) -> list[dict[str, Any]]:
    q = course.questions
    return [
        {"question_id": q["single"], "response": RIGHT["single"]},
        {"question_id": q["gap"], "response": RIGHT["gap"]},
        {"question_id": q["order"], "response": RIGHT["order"]},
        {"question_id": q["free"], "response": {"text": "Meine Stadt ist klein."}},
    ]


def learner_with_goal(world: World, minutes: int) -> Actor:
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"daily_goal_minutes": minutes, "timezone": "UTC"}))
    return learner


def noon(days_ago: int) -> datetime:
    today = datetime.now(UTC).date()
    return datetime.combine(today - timedelta(days=days_ago), time(12, 0), UTC)


def earlier_today() -> datetime:
    """A few minutes ago, still today (the server moves future events to now)."""
    now = datetime.now(UTC)
    return max(now - timedelta(minutes=5), datetime.combine(now.date(), time(0, 0), UTC))


def test_offline_work_counts_on_its_day_and_builds_a_streak(world: World) -> None:
    course = published(world)
    learner = learner_with_goal(world, 5)
    exercise = {"exercise_id": course.exercise_id, "responses": answers(course)}
    two_days_ago, yesterday = noon(2), noon(1)
    events = [
        # Two days ago: the exercise (4 answers, 2 minutes) and the lesson (3 minutes).
        event("exercise.submitted", exercise, two_days_ago),
        event(
            "lesson.completed",
            {"lesson_id": course.lesson_id},
            two_days_ago + timedelta(minutes=1),
        ),
        # Yesterday: the exercise three times (6 minutes).
        *[
            event("exercise.submitted", exercise, yesterday + timedelta(minutes=i))
            for i in range(3)
        ],
    ]
    out = ok(learner.post("/v1/sync/events", json={"events": events}))
    assert {o["status"] for o in out["outcomes"]} == {"applied"}, out

    m = ok(learner.get("/v1/me/motivation"))
    week = {d["date"]: d for d in m["week"]}
    assert week[two_days_ago.date().isoformat()]["minutes"] == 5
    assert week[yesterday.date().isoformat()]["minutes"] == 6
    assert all(week[d.date().isoformat()]["goal_met"] for d in (two_days_ago, yesterday))
    assert m["today"] == {
        "date": datetime.now(UTC).date().isoformat(),
        "minutes": 0,
        "goal_minutes": 5,
        "goal_met": False,
        "minutes_left": 5,
        "xp": 0,
    }
    assert m["streak"]["current"] == 2
    assert m["streak"]["status"] == "keep_going"
    assert m["streak"]["freezes_left"] == 2
    assert m["xp_total"] > 0
    assert m["goal_choices"] == [5, 15, 30, 45, 60]
    assert [x["code"] for x in m["new_milestones"]] == ["first_lesson"]
    # Awarded once, with a notification.
    assert ok(learner.get("/v1/me/motivation"))["new_milestones"] == []
    earned = ok(learner.get("/v1/me/achievements"))
    assert [e["achievement"]["code"] for e in earned] == ["first_lesson"]
    notes = ok(learner.get("/v1/notifications"))["items"]
    assert any(n["data"].get("code") == "first_lesson" for n in notes)

    # A higher goal from today on leaves the days already counted alone.
    ok(learner.put("/v1/me/profile", json={"daily_goal_minutes": 60, "timezone": "UTC"}))
    m = ok(learner.get("/v1/me/motivation"))
    assert m["today"]["goal_minutes"] == 60
    assert m["streak"]["current"] == 2
    week = {d["date"]: d for d in m["week"]}
    assert week[yesterday.date().isoformat()]["goal_minutes"] == 5


def test_a_retired_milestone_is_not_awarded(world: World) -> None:
    course = published(world)
    manager = world.user(Role.ADMIN)
    world.run(ensure_milestones)  # each test starts from an empty database
    catalogue = ok(manager.get("/v1/admin/achievements", params={"limit": 100}))["items"]
    first = next(a for a in catalogue if a["code"] == "first_lesson")
    ok(manager.patch(f"/v1/admin/achievements/{first['id']}", json={"status": "retired"}))
    learner = learner_with_goal(world, 5)
    exercise = {"exercise_id": course.exercise_id, "responses": answers(course)}
    ok(
        learner.post(
            "/v1/sync/events",
            json={
                "events": [
                    event("exercise.submitted", exercise, earlier_today()),
                    event(
                        "lesson.completed",
                        {"lesson_id": course.lesson_id},
                        earlier_today() + timedelta(minutes=1),
                    ),
                ]
            },
        )
    )
    assert ok(learner.get("/v1/me/motivation"))["new_milestones"] == []


def test_reminder_settings_and_fewer_reminders(world: World) -> None:
    learner = world.user()
    assert ok(learner.get("/v1/me/reminder-settings")) == {
        "frequency": "daily",
        "remind_at": "19:00",
        "quiet_from": "22:00",
        "quiet_until": "07:00",
        "weekly_summary": True,
    }
    chosen = {
        "frequency": "daily",
        "remind_at": "08:30",
        "quiet_from": "23:00",
        "quiet_until": "06:00",
    }
    assert ok(learner.put("/v1/me/reminder-settings", json=chosen)) == {
        **chosen,
        "weekly_summary": True,
    }
    assert (
        learner.put("/v1/me/reminder-settings", json={**chosen, "remind_at": "25:00"}).status_code
        == 400
    )
    assert ok(learner.post("/v1/me/reminder-settings/fewer"))["frequency"] == "fewer"
    assert ok(learner.post("/v1/me/reminder-settings/fewer"))["frequency"] == "off"
    assert ok(learner.get("/v1/me/reminder-settings"))["remind_at"] == "08:30"


def at(d: date, hh: int, mm: int = 0) -> datetime:
    return datetime.combine(d, time(hh, mm), UTC)


def test_reminders_respect_time_quiet_hours_and_the_daily_cap(world: World) -> None:
    course = published(world)
    learner = learner_with_goal(world, 15)
    ok(learner.post("/v1/review/cards", json={"vocabulary_item_ids": [course.vocab_id]}))
    settings = world.client.app.state.settings
    user_id = learner.user_id
    tomorrow = datetime.now(UTC).date() + timedelta(days=1)

    def remind(now: datetime) -> Any:
        async def work(session):  # type: ignore[no-untyped-def]
            return await reminder_for(session, settings, user_id, now, due=1)

        return world.run(work)

    def send(now: datetime) -> int:
        async def work(session):  # type: ignore[no-untyped-def]
            return await send_reminders(session, settings, LogPush(), now)

        return world.run(work)

    assert remind(at(tomorrow, 18, 30)) is None  # before the chosen time (19:00)
    first = remind(at(tomorrow, 19, 5))
    assert (first.reason, first.url) == ("reviews", "/review")
    assert first.title == "1 word to review"
    assert send(at(tomorrow, 19, 5)) == 1
    assert send(at(tomorrow, 20, 5)) == 0  # one a day
    assert remind(at(tomorrow + timedelta(days=1), 22, 30)) is None  # quiet hours
    notes = [
        n
        for n in ok(learner.get("/v1/notifications"))["items"]
        if n["data"]["kind"] == "daily_reminder"
    ]
    assert len(notes) == 1
    assert notes[0]["data"]["reason"] == "reviews"

    # "Fewer": the next one only after three days.
    ok(learner.post("/v1/me/reminder-settings/fewer"))
    assert remind(at(tomorrow + timedelta(days=2), 19, 5)) is None
    assert remind(at(tomorrow + timedelta(days=3), 19, 5)) is not None
    # Off: none at all.
    ok(learner.post("/v1/me/reminder-settings/fewer"))
    assert remind(at(tomorrow + timedelta(days=5), 19, 5)) is None


def test_the_exam_countdown_comes_first(world: World) -> None:
    learner = learner_with_goal(world, 15)
    exam_day = datetime.now(UTC).date() + timedelta(days=8)
    ok(
        learner.put(
            "/v1/exams/plan", json={"blueprint_id": "goethe_a1", "exam_date": exam_day.isoformat()}
        )
    )
    settings = world.client.app.state.settings
    user_id = learner.user_id
    tomorrow = datetime.now(UTC).date() + timedelta(days=1)  # 7 days before the exam

    async def work(session):  # type: ignore[no-untyped-def]
        return await reminder_for(session, settings, user_id, at(tomorrow, 19, 5), due=3)

    reminder = world.run(work)
    assert (reminder.reason, reminder.url) == ("exam_7", "/exams")
    assert reminder.title == "Your Goethe A1 exam is in 7 days"


def test_goal_met_today_means_no_reminder(world: World) -> None:
    course = published(world)
    learner = learner_with_goal(world, 5)
    exercise = {"exercise_id": course.exercise_id, "responses": answers(course)}
    today_noon = earlier_today()
    ok(
        learner.post(
            "/v1/sync/events",
            json={
                "events": [
                    event("exercise.submitted", exercise, today_noon),
                    event(
                        "lesson.completed",
                        {"lesson_id": course.lesson_id},
                        today_noon + timedelta(minutes=1),
                    ),
                ]
            },
        )
    )
    settings = world.client.app.state.settings
    user_id = learner.user_id
    evening = at(today_noon.date(), 19, 5)

    async def work(session):  # type: ignore[no-untyped-def]
        snap = await MotivationService(session, settings, user_id, evening).snapshot()
        reminder = await reminder_for(session, settings, user_id, evening, due=1)
        return snap, reminder

    snap, reminder = world.run(work)
    assert snap.days[today_noon.date()].goal_met
    assert reminder is None
