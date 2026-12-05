"""Offline learning, push devices and reminders through the API with real PostgreSQL
(docs/OFFLINE.md).

Checked here: a chapter download with lessons, exercises and answer keys and a version that
changes only when the content does; offline answers scored again by the server once, however
often they are uploaded, in the order they happened; an attempt started online finished
offline; invalid and overtaken events; push devices and the app's minimum version; reminders
one learning reminder a day with a deep link.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from deutschai.modules.engagement.push import LogPush, send_reminders
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import build_course, ok

pytestmark = pytest.mark.integration
RIGHT = {
    "single": {"option_id": "b"},
    "gap": {"gaps": ["dem"]},
    "order": {"order": ["weil", "ich", "müde", "bin"]},
}


def event(type_: str, payload: dict[str, Any], at: datetime | None = None) -> dict[str, Any]:
    return {
        "id": str(uuid.uuid4()),
        "type": type_,
        "occurred_at": (at or datetime.now(UTC)).isoformat(),
        "payload": payload,
    }


def published(world: World):  # type: ignore[no-untyped-def]
    return build_course(
        world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER), word_list=True
    )


def test_a_chapter_downloads_with_its_lessons_and_answer_keys(world: World) -> None:
    course = published(world)
    learner = world.user()
    pack = ok(learner.get(f"/v1/offline/chapters/{course.module_id}"))
    assert (pack["module_title"], pack["course_title"]) == ("Getting around", "A2 Foundations")
    (lesson,) = pack["lessons"]
    assert lesson["lesson"]["title"] == "In der Stadt"
    assert lesson["lesson"]["vocabulary"][0]["lemma"] == "Stadt"
    (exercise,) = lesson["exercises"]
    keys = {k["question_id"]: k for k in exercise["keys"]}
    assert keys[course.questions["single"]]["answer"] == {"correct_option_id": "b"}
    assert keys[course.questions["free"]]["answer"] is None
    questions = {q["id"]: q for q in exercise["exercise"]["questions"]}
    assert "correct_option_id" not in questions[course.questions["single"]]["payload"]
    assert pack["audio"] == []
    version = ok(learner.get(f"/v1/offline/chapters/{course.module_id}/version"))
    assert version["version"] == pack["version"]  # stable while nothing changes
    assert learner.get(f"/v1/offline/chapters/{uuid.uuid4()}").status_code == 404


def test_offline_answers_are_scored_by_the_server_once(world: World) -> None:
    course = published(world)
    learner = world.user()
    q = course.questions
    start = datetime.now(UTC) - timedelta(minutes=10)
    answered = event(
        "exercise.submitted",
        {
            "exercise_id": course.exercise_id,
            "responses": [
                {"question_id": q["single"], "response": RIGHT["single"]},
                {"question_id": q["gap"], "response": RIGHT["gap"]},
                {"question_id": q["order"], "response": RIGHT["order"]},
                {
                    "question_id": q["free"],
                    "response": {"text": "Meine Stadt ist klein und schön."},
                },
            ],
        },
        start,
    )
    completed = event(
        "lesson.completed", {"lesson_id": course.lesson_id}, start + timedelta(minutes=1)
    )
    # Uploaded out of order: the server applies them in the order they happened.
    out = ok(learner.post("/v1/sync/events", json={"events": [completed, answered]}))
    by_id = {o["id"]: o for o in out["outcomes"]}
    assert [o["id"] for o in out["outcomes"]] == [completed["id"], answered["id"]]
    scored = by_id[answered["id"]]
    assert scored["status"] == "applied"
    assert scored["result"]["score_percent"] == 80.0  # free text waits for a person
    assert by_id[completed["id"]]["status"] == "applied"
    assert by_id[completed["id"]]["result"]["review_cards_added"] >= 1

    attempts = ok(learner.get("/v1/attempts"))["items"]
    assert len(attempts) == 1
    # The same batch again (a retry after a lost response): nothing is applied twice.
    again = ok(learner.post("/v1/sync/events", json={"events": [answered, completed]}))
    assert {o["status"] for o in again["outcomes"]} == {"applied"}
    assert len(ok(learner.get("/v1/attempts"))["items"]) == 1

    # A review made offline is scheduled from when it happened.
    cards = ok(learner.get("/v1/review/queue"))
    meaning = next(c for c in cards if c["kind"] == "meaning")
    reviewed = event("review.answered", {"card_id": meaning["id"], "rating": "good"})
    result = ok(learner.post("/v1/sync/events", json={"events": [reviewed]}))["outcomes"][0]
    assert result["status"] == "applied"
    assert datetime.fromisoformat(result["result"]["due_at"]) > datetime.now(UTC)
    # Reviewed on another device meanwhile: the card isn't due any more, so it is skipped.
    late = event("review.answered", {"card_id": meaning["id"], "rating": "again"})
    skipped = ok(learner.post("/v1/sync/events", json={"events": [late]}))["outcomes"][0]
    assert (skipped["status"], skipped["result"]["code"]) == ("skipped", "card_not_due")


def test_an_attempt_started_online_is_finished_offline(world: World) -> None:
    course = published(world)
    learner = world.user()
    q = course.questions
    attempt = ok(learner.post(f"/v1/exercises/{course.exercise_id}/attempts", json={}), 201)
    ok(
        learner.post(
            f"/v1/attempts/{attempt['id']}/answers",
            json={"question_id": q["single"], "response": {"option_id": "a"}},  # wrong, online
        )
    )
    offline = event(
        "exercise.submitted",
        {
            "exercise_id": course.exercise_id,
            "responses": [
                {"question_id": q["single"], "response": RIGHT["single"]},  # already answered
                {"question_id": q["gap"], "response": RIGHT["gap"]},
                {"question_id": q["order"], "response": RIGHT["order"]},
            ],
        },
    )
    outcome = ok(learner.post("/v1/sync/events", json={"events": [offline]}))["outcomes"][0]
    assert outcome["status"] == "applied"
    assert outcome["result"]["attempt_id"] == attempt["id"]
    assert outcome["result"]["score_percent"] == 60.0  # the online answer stands


def test_invalid_events_are_rejected_and_ids_belong_to_one_learner(world: World) -> None:
    course = published(world)
    learner, other = world.user(), world.user()
    bad_shape = event("exercise.submitted", {"exercise_id": "not-a-uuid", "responses": []})
    unknown = event("lesson.completed", {"lesson_id": str(uuid.uuid4())})
    not_passed = event("lesson.completed", {"lesson_id": course.lesson_id})
    out = ok(learner.post("/v1/sync/events", json={"events": [bad_shape, unknown, not_passed]}))
    results = {o["id"]: o for o in out["outcomes"]}
    assert results[bad_shape["id"]]["result"]["code"] == "invalid_payload"
    assert results[unknown["id"]]["status"] == "rejected"
    assert results[not_passed["id"]]["status"] == "rejected"
    # The rejection is stored too: the device doesn't retry it forever.
    assert (
        ok(learner.post("/v1/sync/events", json={"events": [unknown]}))["outcomes"][0]["status"]
        == "rejected"
    )
    stolen = ok(other.post("/v1/sync/events", json={"events": [unknown]}))["outcomes"][0]
    assert stolen["result"]["code"] == "event_id_taken"
    too_many = learner.post(
        "/v1/sync/events",
        json={"events": [event("lesson.completed", {"lesson_id": course.lesson_id})] * 101},
    )
    assert too_many.status_code == 400


def test_push_devices_and_the_minimum_app_version(world: World) -> None:
    config = world.client.get("/v1/app-config").json()  # no sign-in needed
    assert config == {
        "min_supported_version": "0.1.0",
        "push_delivery": "off",
        "staff_mfa_required": True,
        "features": {"tutor": True, "writing": True, "speaking": True},
    }
    learner, other = world.user(), world.user()
    body = {"token": "fcm-token-abcdef", "platform": "android", "app_version": "0.2.0"}
    assert ok(learner.put("/v1/me/push-devices", json=body))["registered"] is True
    # The same phone signed in to another account moves to it.
    ok(other.put("/v1/me/push-devices", json=body))
    removed = learner.post("/v1/me/push-devices/remove", json={"token": body["token"]})
    assert removed.status_code == 204

    async def owner(session):  # type: ignore[no-untyped-def]
        from sqlalchemy import select

        from deutschai.modules.engagement.models import PushDevice

        return await session.scalar(select(PushDevice.user_id))

    assert world.run(owner) == other.user_id  # only the owner can remove it
    assert (
        learner.put("/v1/me/push-devices", json={**body, "platform": "windows"}).status_code == 400
    )


def test_a_reminder_is_pushed_once_a_day_with_a_deep_link(world: World) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"timezone": "UTC"}))
    exam_day = (datetime.now(UTC) + timedelta(days=8)).date().isoformat()
    ok(learner.put("/v1/exams/plan", json={"blueprint_id": "goethe_a1", "exam_date": exam_day}))
    ok(
        learner.put(
            "/v1/me/push-devices", json={"token": "fcm-token-123456", "platform": "android"}
        )
    )
    settings = world.client.app.state.settings
    evening = datetime.combine(
        datetime.now(UTC).date() + timedelta(days=1), datetime.min.time(), UTC
    ) + timedelta(hours=19, minutes=5)

    async def remind(session):  # type: ignore[no-untyped-def]
        return await send_reminders(session, settings, LogPush(), evening)

    # The exam has no published paper here, but the countdown still applies.
    assert world.run(remind) == 1
    assert world.run(remind) == 0  # once a day
    (note,) = ok(learner.get("/v1/notifications"))["items"]
    assert note["data"] == {
        "kind": "daily_reminder",
        "url": "/exams",
        "reason": "exam_7",
        "day": evening.date().isoformat(),
    }
    assert note["title"] == "Your Goethe A1 exam is in 7 days"
