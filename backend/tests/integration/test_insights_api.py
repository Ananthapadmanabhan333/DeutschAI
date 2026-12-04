"""Learner intelligence through the API with real PostgreSQL: the learner model from scored
answers only, AI observations kept apart, practice sessions, recommendations, and the
practice experiment's assignment and report."""

from collections.abc import Iterator
from typing import Any

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.permissions import Role
from deutschai.modules.insights.experiment import EXPERIMENT, assign_arm
from deutschai.modules.insights.models import Arm, ExperimentAssignment
from deutschai.modules.tutor.models import ConversationMode, MessageKind, MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import Published, build_course, ok
from tests.integration.test_learning_engine import RIGHT, WRONG, answer_all

pytestmark = pytest.mark.integration


def course(world: World) -> Published:
    return build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))


@pytest.fixture
def experiment_on(world: World) -> Iterator[None]:
    app = world.client.app
    original = app.state.settings
    app.state.settings = original.model_copy(update={"practice_experiment_enabled": True})
    yield
    app.state.settings = original


def take_quiz_with_two_mistakes(learner: Actor, published: Published) -> None:
    # Single choice (case) and gap fill (gender) wrong, word order right; free text is left
    # for a person and is not evidence.
    answer_all(
        learner,
        published,
        {"single": WRONG["single"], "gap": WRONG["gap"], "order": RIGHT["order"]},
    )


def test_the_learner_model_uses_scored_answers_and_keeps_ai_observations_apart(
    world: World,
) -> None:
    published = course(world)
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"current_level": "A2", "explanation_language": "en"}))

    empty = ok(learner.get("/v1/insights"))
    assert empty["topics"] == []
    assert empty["accuracy_last_30_days"] == {"correct": 0, "answers": 0, "percent": None}
    assert empty["forecast"]["status"] == "not_enough_activity"
    assert empty["forecast"]["remaining_lessons"] == 1  # the A2 course's one lesson

    take_quiz_with_two_mistakes(learner, published)

    # The tutor reports two case errors: an AI observation, not evidence.
    async def tutor_noticed(session: AsyncSession) -> None:
        repo = TutorRepository(session, learner.user_id)
        conversation = await repo.create_conversation(ConversationMode.QA)
        payload = {
            "is_correct": False,
            "corrected": "x",
            "errors": [
                {"category": "case", "wrong": "a", "right": "b", "explanation": "e"},
                {"category": "case", "wrong": "c", "right": "d", "explanation": "e"},
            ],
            "explanation": "e",
            "examples": [],
            "exercises": [],
        }
        await repo.add_message(
            conversation.id,
            MessageRole.ASSISTANT,
            "x",
            kind=MessageKind.CORRECTION,
            payload=payload,
            provider="gemini",
            model="m",
            prompt_version="tutor/correct@1",
        )

    world.run(tutor_noticed)

    found = ok(learner.get("/v1/insights"))
    [topic] = found["topics"]
    assert topic["key"] == published.topic_id
    assert topic["title"] == "Dative after prepositions"
    assert topic["href"] == f"/grammar/{published.topic_id}"
    assert (topic["answers"], topic["correct"]) == (3, 1)
    assert topic["status"] == "needs_work"
    assert topic["estimate_percent"] == 40  # (1 + 1) / (2 + 3), all answers recent
    assert "1 of 3 answers right" in topic["explanation"]
    by_category = {c["key"]: c for c in found["categories"]}
    assert set(by_category) == {"case", "gender", "verb_position"}
    assert by_category["case"]["status"] == "not_enough_evidence"
    assert by_category["case"]["estimate_percent"] is None
    assert found["accuracy_last_30_days"] == {"correct": 1, "answers": 3, "percent": 33}
    assert found["unresolved_mistakes"] == {"case": 1, "gender": 1}
    # The AI's two case errors are reported, labelled, and changed nothing above.
    assert found["ai_observations"]["categories"] == {"case": 2}
    assert "Nobody checked these" in found["ai_observations"]["note"]
    assert by_category["case"]["answers"] == 1
    assert "only from results DeutschAI checked" in found["evidence_note"]


def test_practice_uses_done_exercises_and_feeds_the_model(world: World) -> None:
    published = course(world)
    learner, other = world.user(), world.user()

    early = learner.post("/v1/practice-sessions", json={})
    assert (early.status_code, early.json()["code"]) == (409, "practice_not_available")

    take_quiz_with_two_mistakes(learner, published)
    session = ok(learner.post("/v1/practice-sessions", json={}), 201)
    assert session["personalised"] is True
    # Three automatically scored questions; free text is never practised.
    items = session["items"]
    assert len(items) == session["item_count"] == 3
    assert {i["question"]["id"] for i in items} == {
        published.questions[k] for k in ("single", "gap", "order")
    }
    assert all(i["correct_answer"] is None and not i["answered"] for i in items)
    assert "Dative after prepositions is 40%" in items[0]["reason"]
    # Word-order tokens are shown shuffled, never in an accepted order.
    order = next(i for i in items if i["question"]["type"] == "word_order")
    assert order["question"]["payload"]["tokens"] != ["weil", "ich", "müde", "bin"]

    by_question = {i["question"]["id"]: i for i in items}
    key_by_id = {v: k for k, v in published.questions.items()}
    path = f"/v1/practice-sessions/{session['id']}/items"
    for question_id, item in by_question.items():
        answered = ok(
            learner.post(
                f"{path}/{item['id']}/answer", json={"response": RIGHT[key_by_id[question_id]]}
            )
        )
        assert answered["is_correct"] is True
        assert answered["correct_answer"] is not None
    again = learner.post(f"{path}/{items[0]['id']}/answer", json={"response": {"option_id": "b"}})
    assert (again.status_code, again.json()["code"]) == (409, "question_already_answered")
    bad = learner.post(f"/v1/practice-sessions/{session['id']}", json={})
    assert bad.status_code == 405

    done = ok(learner.get(f"/v1/practice-sessions/{session['id']}"))
    assert done["completed_at"] is not None
    assert done["correct_count"] == 3
    assert ok(learner.get("/v1/practice-sessions"))[0]["id"] == session["id"]

    # Practice answers are checked results too: the topic now has six answers, four right.
    [topic] = ok(learner.get("/v1/insights"))["topics"]
    assert (topic["answers"], topic["correct"]) == (6, 4)
    assert ok(learner.get("/v1/insights"))["activity"]["practice_sessions_completed"] == 1

    # Focused practice on the topic; another learner can't see or answer this session.
    focused = ok(learner.post("/v1/practice-sessions", json={"topic_id": published.topic_id}), 201)
    assert focused["focus_topic"] == "Dative after prepositions"
    assert other.get(f"/v1/practice-sessions/{session['id']}").status_code == 404
    stolen = other.post(f"{path}/{items[0]['id']}/answer", json={"response": {"option_id": "b"}})
    assert stolen.status_code == 404


def test_recommendations_explain_themselves(world: World) -> None:
    published = course(world)
    learner = world.user()
    recs = ok(learner.get("/v1/insights/recommendations"))
    assert recs[0]["kind"] == "set_level"
    assert recs[0]["basis"] == "your_goals"

    ok(learner.put("/v1/me/profile", json={"current_level": "A2"}))
    take_quiz_with_two_mistakes(learner, published)
    recs = {r["kind"]: r for r in ok(learner.get("/v1/insights/recommendations"))}
    topic = recs["practise_topic"]
    assert topic["title"] == "Practise Dative after prepositions"
    assert topic["reason"].startswith("2 of your 3 answers on Dative after prepositions were wrong")
    assert topic["action"] == {"practice_topic_id": published.topic_id}
    assert topic["basis"] == "checked_results"
    # Answers submitted together share a timestamp, so only their mix is certain.
    [recent] = [e for e in topic["evidence"] if e.startswith("Recent answers:")]
    assert (recent.count("wrong"), recent.count("right")) == (2, 1)
    assert recs["continue_lesson"]["href"] == f"/lessons/{published.lesson_id}"
    assert "practice" in recs
    # Recommendations never come from AI observations unless labelled as such.
    assert all(r["basis"] != "ai_observation" for r in recs.values())


def test_the_experiment_fixes_an_arm_with_a_baseline_and_reports_only_aggregates(
    world: World, experiment_on: None
) -> None:
    published = course(world)
    learners: dict[Arm, Actor] = {}
    while len(learners) < 2:
        candidate = world.user()
        learners.setdefault(assign_arm(candidate.user_id), candidate)
    personalised, general = learners[Arm.PERSONALISED], learners[Arm.GENERAL]
    for learner in (personalised, general):
        take_quiz_with_two_mistakes(learner, published)
        ok(learner.get("/v1/insights/recommendations"))  # first exposure: assignment

    async def assignments(session: AsyncSession) -> list[ExperimentAssignment]:
        rows = await session.scalars(
            select(ExperimentAssignment).where(ExperimentAssignment.experiment == EXPERIMENT)
        )
        return list(rows.all())

    stored = {a.user_id: a for a in world.run(assignments)}
    assert stored[personalised.user_id].arm is Arm.PERSONALISED
    assert stored[general.user_id].arm is Arm.GENERAL
    baseline: dict[str, Any] = stored[general.user_id].baseline
    assert baseline["weak_topic_ids"] == [published.topic_id]
    assert (baseline["answers"], baseline["accuracy"]) == (3, pytest.approx(0.3333, abs=1e-3))

    # The general arm gets random practice, and no topic-targeted practice or advice.
    general_recs = {r["kind"] for r in ok(general.get("/v1/insights/recommendations"))}
    assert "practise_topic" not in general_recs
    assert "practice" in general_recs
    session = ok(general.post("/v1/practice-sessions", json={}), 201)
    assert session["personalised"] is False
    assert all(i["reason"].startswith("A random question") for i in session["items"])
    refused = general.post("/v1/practice-sessions", json={"topic_id": published.topic_id})
    assert (refused.status_code, refused.json()["code"]) == (409, "practice_focus_unavailable")
    assert ok(personalised.post("/v1/practice-sessions", json={}), 201)["personalised"] is True

    report_path = "/v1/admin/insights/experiments/practice"
    assert personalised.get(report_path).status_code == 403
    report = ok(world.user(Role.ADMIN).get(report_path))
    assert report["enabled"] is True
    assert {a["arm"]: a["assigned"] for a in report["arms"]} == {
        "personalised": 1,
        "general": 1,
    }
    assert report["difference"] is None
    assert "Not enough data" in report["conclusion"]
    assert "Primary outcome" in report["design"]
    # Aggregates only: no learner IDs in the report.
    assert str(personalised.user_id) not in str(report)
