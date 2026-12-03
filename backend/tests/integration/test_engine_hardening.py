"""Regression tests for problems found in the learning-engine review."""

import base64
import json

import pytest

from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import ADMIN, build_course, ok

pytestmark = pytest.mark.integration


def test_a_pending_free_text_answer_cannot_rescue_a_failed_attempt(world: World) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()
    q = published.questions
    attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
    result = ok(
        learner.post(
            f"/v1/attempts/{attempt['id']}/submit",
            json={"responses": [{"question_id": q["free"], "response": {"text": "x"}}]},
        )
    )
    # 0 of 5 points so far; full marks on the free text (1 point) still can't reach 60 %.
    assert (result["pending_review_count"], result["passed"]) == (1, False)
    blocked = learner.post(f"/v1/lessons/{published.lesson_id}/complete")
    assert blocked.json()["code"] == "lesson_not_finished"


def test_oversized_answers_are_rejected_not_crashing(world: World) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()
    attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
    response = learner.post(
        f"/v1/attempts/{attempt['id']}/answers",
        json={"question_id": published.questions["gap"], "response": {"gaps": ["a" * 3000]}},
    )
    assert (response.status_code, response.json()["code"]) == (400, "invalid_response")


def test_cards_for_archived_words_leave_the_queue_and_the_counts(world: World) -> None:
    editor, reviewer = world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER)
    published = build_course(editor, reviewer)
    learner = world.user()
    other = ok(
        editor.post(
            f"{ADMIN}/vocabulary",
            json={
                "lemma": "Bahnhof",
                "article": "der",
                "part_of_speech": "noun",
                "cefr_level": "A1",
                "translations": {"en": "station"},
            },
        ),
        201,
    )
    ok(editor.post(f"{ADMIN}/vocabulary/{other['id']}/submit"))
    ok(reviewer.post(f"{ADMIN}/vocabulary/{other['id']}/publish"))
    ok(
        learner.post(
            "/v1/review/cards", json={"vocabulary_item_ids": [published.vocab_id, other["id"]]}
        )
    )
    assert ok(learner.get("/v1/review/stats", params={"tz": "UTC"}))["due_now"] == 4

    ok(reviewer.post(f"{ADMIN}/vocabulary/{published.vocab_id}/archive"))
    # Only the Bahnhof cards remain, even with a limit that the archived ones would fill.
    queue = ok(learner.get("/v1/review/queue", params={"limit": 2}))
    assert {c["word"]["lemma"] for c in queue} == {"Bahnhof"}
    assert len(queue) == 2
    assert ok(learner.get("/v1/review/stats", params={"tz": "UTC"}))["due_now"] == 2


def test_a_forged_cursor_is_a_client_error(world: World) -> None:
    learner = world.user()
    forged = base64.urlsafe_b64encode(json.dumps(["x", "y"]).encode()).rstrip(b"=").decode()
    response = learner.get("/v1/attempts", params={"cursor": forged})
    assert (response.status_code, response.json()["code"]) == (400, "invalid_cursor")


def test_starting_an_attempt_twice_resumes_the_same_one(world: World) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()
    first = learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={})
    second = learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={})
    assert (first.status_code, second.status_code) == (201, 200)
    assert first.json()["id"] == second.json()["id"]
