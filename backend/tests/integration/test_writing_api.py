"""Writing evaluation through the API with real PostgreSQL; the AI provider is scripted.

Checked here: tasks and rubrics, what is stored and when, the rubric checks (with one retry),
scores computed in code and labelled as practice scores, rewrites, ownership, the
scaffolding rule, and writing feedback reaching the learner model only as AI observations.
"""

import json
from collections.abc import Iterator
from typing import Any

import pytest

from deutschai.modules.ai.types import Provider
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import build_course, ok
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_writing import evaluation

pytestmark = pytest.mark.integration
W = "/v1/writing"
TEXT = (
    "Lieber Jonas, vielen Dank für deine Einladung! Leider ich kann am Samstag nicht kommen, "
    "weil meine Eltern zu Besuch kommen. Können wir uns am Sonntag im Café treffen? "
    "Viele Grüße, Anna"
)
GOETHE_OK = {"fulfilment": 4, "coherence": 3, "vocabulary": 3, "structures": 2}


@pytest.fixture
def gemini(world: World) -> Iterator[Scripted]:
    gateway = world.client.app.state.ai
    provider = Scripted(Provider.GEMINI, [])
    saved = dict(gateway.providers)
    gateway.providers.clear()
    gateway.providers[Provider.GEMINI] = provider
    yield provider
    gateway.providers.clear()
    gateway.providers.update(saved)


def answer(scores: dict[str, int], **overrides: Any) -> str:
    return json.dumps(evaluation(scores, **overrides))


def test_tasks_and_rubrics_say_what_they_are(world: World) -> None:
    learner = world.user()
    tasks = ok(learner.get(f"{W}/tasks"))
    assert {t["exam"] for t in tasks} == {"general", "goethe", "telc", "testdaf", "osd"}
    goethe = ok(learner.get(f"{W}/tasks", params={"exam": "goethe", "level": "A2"}))
    assert [t["id"] for t in goethe] == ["goethe_a2_party"]
    task = goethe[0]
    assert task["rubric"]["validated"] is False
    assert task["reviewed"] is False
    assert len(task["content_points"]) == 3
    rubric = ok(learner.get(f"{W}/rubrics/goethe_writing/1"))
    assert [c["id"] for c in rubric["criteria"]] == list(GOETHE_OK)
    assert "not been compared with the official" in rubric["basis"]
    assert learner.get(f"{W}/rubrics/goethe_writing/9").status_code == 404


def test_a_text_is_evaluated_scored_in_code_and_stored(world: World, gemini: Scripted) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"current_level": "A2", "explanation_language": "ta"}))
    gemini.script.append(answer(GOETHE_OK))
    result = ok(
        learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT}), 201
    )
    assert result["score"]["points"] == 12
    assert result["score"]["max_points"] == 16
    assert result["score"]["percent"] == 75
    assert "not an official exam result" in result["score"]["note"]
    assert [c["id"] for c in result["criteria"]] == list(GOETHE_OK)
    assert result["criteria"][3]["band"] == "Frequent errors; meaning sometimes unclear."
    assert result["categories"]["grammar"] == 50
    assert result["length"] == {"words": 31, "min_words": 30, "max_words": 50, "within": True}
    assert result["level_estimate"] == "A2"
    assert "not a certified level" in result["level_estimate_note"]
    assert result["ai_generated"] is True
    assert result["prompt_version"] == "writing/evaluate@1"

    # The prompt carries the task, its points, the rubric, the level and the language; the
    # learner's text only in the user message.
    [request] = gemini.requests
    assert "Geburtstagsparty" in request.system
    assert "Schlagen Sie ein Treffen" in request.system
    assert "- structures (0 to 4)" in request.system
    assert "Tamil" in request.system
    assert "Leider ich kann" not in request.system
    assert "Leider ich kann" in request.messages[-1].text

    history = ok(learner.get(f"{W}/submissions"))["items"]
    assert [(h["task_id"], h["points"]) for h in history] == [("goethe_a2_party", 12)]
    again = ok(learner.get(f"{W}/submissions/{result['id']}"))
    assert again["criteria"] == result["criteria"]


def test_an_evaluation_off_the_rubric_gets_one_retry_then_nothing_is_stored(
    world: World, gemini: Scripted
) -> None:
    learner = world.user()
    missing = {k: v for k, v in GOETHE_OK.items() if k != "structures"}
    gemini.script += [answer(missing), answer(GOETHE_OK)]
    retried = ok(
        learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT}), 201
    )
    assert retried["score"]["points"] == 12
    assert len(gemini.requests) == 2

    gemini.script += [answer(missing), answer({**GOETHE_OK, "fulfilment": 9})]
    failed = learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT})
    assert (failed.status_code, failed.json()["code"]) == (502, "writing_evaluation_invalid")
    assert len(ok(learner.get(f"{W}/submissions"))["items"]) == 1


def test_rules_before_any_ai_call(world: World, gemini: Scripted) -> None:
    learner, other = world.user(), world.user()
    short = learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": "Hallo."})
    assert (short.status_code, short.json()["code"]) == (422, "writing_too_short")
    assert "at least 30 words" in short.json()["detail"]
    free = learner.post(f"{W}/submissions", json={"task_id": "free", "text": TEXT})
    assert (free.status_code, free.json()["code"]) == (422, "writing_text_type_required")
    unknown = learner.post(f"{W}/submissions", json={"task_id": "no_such_task", "text": TEXT})
    assert unknown.status_code == 404
    assert gemini.requests == []

    gemini.script += [answer(GOETHE_OK), answer(GOETHE_OK)]
    first = ok(
        learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT}), 201
    )
    wrong_parent = learner.post(
        f"{W}/submissions",
        json={"task_id": "a1_weekend", "text": TEXT, "parent_id": first["id"]},
    )
    assert (wrong_parent.status_code, wrong_parent.json()["code"]) == (409, "writing_wrong_parent")
    assert other.get(f"{W}/submissions/{first['id']}").status_code == 404
    stolen = other.post(
        f"{W}/submissions",
        json={"task_id": "goethe_a2_party", "text": TEXT, "parent_id": first["id"]},
    )
    assert stolen.status_code == 404

    rewrite = ok(
        learner.post(
            f"{W}/submissions",
            json={"task_id": "goethe_a2_party", "text": TEXT, "parent_id": first["id"]},
        ),
        201,
    )
    assert (rewrite["parent_id"], rewrite["previous_points"]) == (first["id"], 12)
    assert learner.delete(f"{W}/submissions/{first['id']}").status_code == 204
    assert learner.get(f"{W}/submissions/{first['id']}").status_code == 404
    # The rewrite stays; it no longer points at a deleted text.
    assert ok(learner.get(f"{W}/submissions/{rewrite['id']}"))["parent_id"] is None


def test_free_writing_uses_the_general_rubric_and_a_fixed_task(
    world: World, gemini: Scripted
) -> None:
    learner = world.user()
    scores = {
        "task_completion": 3,
        "coherence": 3,
        "vocabulary": 2,
        "grammar": 2,
        "sentence_structure": 2,
        "spelling": 4,
        "level_fit": 3,
    }
    gemini.script.append(answer(scores, content_points=[]))
    result = ok(
        learner.post(
            f"{W}/submissions",
            json={"task_id": "free", "text": TEXT, "text_type": "informal_email"},
        ),
        201,
    )
    assert result["task"]["title"] == "Your own informal email"
    assert (result["score"]["points"], result["score"]["max_points"]) == (19, 28)
    assert set(result["categories"]) == {
        "grammar",
        "vocabulary",
        "spelling",
        "sentence_structure",
        "task_completion",
        "coherence",
        "cefr_appropriateness",
    }
    assert "chose their own topic" in gemini.requests[0].system


def test_graded_answers_are_refused_and_feedback_reaches_the_model_as_ai_observation(
    world: World, gemini: Scripted
) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()
    ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)
    # The quiz's gap sentence "Ich fahre mit ___ Bus.", filled in, inside a longer text.
    graded = "Ich fahre mit dem Bus. " + TEXT
    refused = learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": graded})
    assert (refused.status_code, refused.json()["code"]) == (409, "writing_graded_question")
    assert gemini.requests == []

    gemini.script.append(answer(GOETHE_OK))
    ok(learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT}), 201)
    insights = ok(learner.get("/v1/insights"))
    assert insights["ai_observations"]["categories"] == {"verb_position": 1}
    assert "writing feedback" in insights["ai_observations"]["note"]
    assert insights["categories"] == []  # no checked answers yet: nothing changed


def test_a_text_that_ignores_the_task_scores_zero_but_keeps_its_feedback(
    world: World, gemini: Scripted
) -> None:
    learner = world.user()
    off_task = {"fulfilment": 0, "coherence": 3, "vocabulary": 4, "structures": 4}
    gemini.script.append(answer(off_task))
    result = ok(
        learner.post(f"{W}/submissions", json={"task_id": "goethe_a2_party", "text": TEXT}), 201
    )
    assert (result["score"]["points"], result["score"]["off_task"]) == (0, True)
    assert [c["score"] for c in result["criteria"]] == [0, 3, 4, 4]
    assert "the whole text scores 0 points" in gemini.requests[0].system
    assert ok(learner.get(f"{W}/submissions"))["items"][0]["points"] == 0
