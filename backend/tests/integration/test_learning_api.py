import pytest

from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ADMIN, Published, build_course, ok

pytestmark = pytest.mark.integration


def _setup(world: World) -> tuple[Published, Actor]:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    return published, world.user()


def test_attempt_is_scored_on_the_server_and_mistakes_are_recorded(world: World) -> None:
    published, learner = _setup(world)
    session = ok(learner.post("/v1/learning-sessions", json={"client": "android"}), 201)
    attempt = ok(
        learner.post(
            f"/v1/exercises/{published.exercise_id}/attempts", json={"session_id": session["id"]}
        ),
        201,
    )
    resumed = learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={})
    assert resumed.status_code == 200
    assert resumed.json()["id"] == attempt["id"]

    q = published.questions
    result = ok(
        learner.post(
            f"/v1/attempts/{attempt['id']}/submit",
            json={
                "responses": [
                    {"question_id": q["single"], "response": {"option_id": "a"}},  # wrong
                    {"question_id": q["gap"], "response": {"gaps": [" dem "]}},  # right, 2 pts
                    {
                        "question_id": q["order"],
                        "response": {"order": ["ich", "weil", "müde", "bin"]},
                    },
                    {
                        "question_id": q["free"],
                        "response": {"text": "Meine Stadt ist klein und ruhig."},
                    },
                ]
            },
        )
    )
    assert result["status"] == "submitted"
    assert (result["score_points"], result["max_points"]) == (2, 5)
    assert result["score_percent"] == "40.00"
    assert result["pending_review_count"] == 1
    assert result["passed"] is None  # free text awaits review
    by_question = {r["question_id"]: r for r in result["responses"]}
    assert by_question[q["single"]]["is_correct"] is False
    assert by_question[q["single"]]["correct_answer"] == {"correct_option_id": "b"}
    assert by_question[q["gap"]]["response"] == {"gaps": [" dem "]}
    assert by_question[q["free"]]["is_correct"] is None

    mistakes = ok(learner.get("/v1/mistakes"))["items"]
    assert sorted(m["category"] for m in mistakes) == ["case", "verb_position"]
    case = next(m for m in mistakes if m["category"] == "case")
    assert (case["learner_text"], case["expected_text"]) == ("die", "der")
    assert case["vocabulary_item_id"] == published.vocab_id

    progress = ok(learner.get("/v1/progress/lessons"))["items"]
    assert progress[0]["lesson_id"] == published.lesson_id
    assert progress[0]["status"] == "in_progress"

    again = learner.post(f"/v1/attempts/{attempt['id']}/submit", json={"responses": []})
    assert again.json()["code"] == "attempt_already_submitted"


def test_unanswered_questions_score_zero_and_decide_pass_or_fail(world: World) -> None:
    published, learner = _setup(world)
    attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
    result = ok(learner.post(f"/v1/attempts/{attempt['id']}/submit", json={"responses": []}))
    assert result["score_points"] == 0
    assert result["passed"] is False
    assert result["pending_review_count"] == 0
    assert ok(learner.get("/v1/mistakes"))["items"] == []  # nothing was attempted


def test_bad_submissions_change_nothing(world: World) -> None:
    published, learner = _setup(world)
    attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
    wrong_shape = learner.post(
        f"/v1/attempts/{attempt['id']}/submit",
        json={
            "responses": [
                {"question_id": published.questions["single"], "response": {"gaps": ["x"]}}
            ]
        },
    )
    assert wrong_shape.json()["code"] == "invalid_response"
    foreign = learner.post(
        f"/v1/attempts/{attempt['id']}/submit",
        json={"responses": [{"question_id": published.topic_id, "response": {"option_id": "a"}}]},
    )
    assert foreign.json()["code"] == "unknown_question"
    duplicated = learner.post(
        f"/v1/attempts/{attempt['id']}/submit",
        json={
            "responses": [
                {"question_id": published.questions["single"], "response": {"option_id": "a"}},
                {"question_id": published.questions["single"], "response": {"option_id": "b"}},
            ]
        },
    )
    assert duplicated.status_code == 400
    assert ok(learner.get(f"/v1/attempts/{attempt['id']}"))["status"] == "in_progress"


def test_draft_exercises_cannot_be_attempted(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    exercise = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "title": "Draft",
                "kind": "quiz",
                "skill": "grammar",
                "cefr_level": "A1",
                "instructions": {"en": "Go"},
            },
        ),
        201,
    )
    response = world.user().post(f"/v1/exercises/{exercise['id']}/attempts", json={})
    assert response.status_code == 404


def test_lesson_progress_never_moves_backwards(world: World) -> None:
    published, learner = _setup(world)
    path = f"/v1/progress/lessons/{published.lesson_id}"
    assert (
        ok(learner.put(path, json={"status": "in_progress", "progress_percent": 40}))[
            "progress_percent"
        ]
        == 40
    )
    assert (
        ok(learner.put(path, json={"status": "in_progress", "progress_percent": 10}))[
            "progress_percent"
        ]
        == 40
    )
    # Completion is earned through POST /v1/lessons/{id}/complete, never reported directly.
    refused = learner.put(path, json={"status": "completed", "progress_percent": 100})
    assert refused.status_code == 400
    progress = ok(learner.get("/v1/progress/lessons"))["items"]
    assert [(p["status"], p["progress_percent"]) for p in progress] == [("in_progress", 40)]
    unknown = learner.put(
        "/v1/progress/lessons/0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11",
        json={"status": "in_progress", "progress_percent": 5},
    )
    assert unknown.status_code == 404


def test_mistake_summary_and_resolution(world: World) -> None:
    published, learner = _setup(world)
    for _ in range(2):
        attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
        ok(
            learner.post(
                f"/v1/attempts/{attempt['id']}/submit",
                json={
                    "responses": [
                        {
                            "question_id": published.questions["single"],
                            "response": {"option_id": "a"},
                        }
                    ]
                },
            )
        )
    summary = ok(learner.get("/v1/mistakes/summary"))
    assert summary == [
        {
            "category": "case",
            "unresolved": 2,
            "total": 2,
            "last_14_days": 2,
            "previous_14_days": 0,
        }
    ]

    first = ok(learner.get("/v1/mistakes"))["items"][0]
    resolved = ok(learner.post(f"/v1/mistakes/{first['id']}/resolve"))
    assert resolved["resolved_at"]
    again = ok(learner.post(f"/v1/mistakes/{first['id']}/resolve"))
    assert again["resolved_at"] == resolved["resolved_at"]  # idempotent
    assert len(ok(learner.get("/v1/mistakes", params={"unresolved": True}))["items"]) == 1
    assert ok(learner.get("/v1/mistakes/summary")) == [
        {
            "category": "case",
            "unresolved": 1,
            "total": 2,
            "last_14_days": 2,
            "previous_14_days": 0,
        }
    ]


def test_learning_sessions(world: World) -> None:
    learner = world.user()
    started = ok(learner.post("/v1/learning-sessions", json={"client": "web"}), 201)
    assert started["ended_at"] is None
    ended = ok(learner.post(f"/v1/learning-sessions/{started['id']}/end"))
    assert ended["duration_seconds"] >= 0
    again = learner.post(f"/v1/learning-sessions/{started['id']}/end")
    assert again.json()["code"] == "session_already_ended"
    assert learner.post("/v1/learning-sessions", json={"client": "fax"}).status_code == 400
