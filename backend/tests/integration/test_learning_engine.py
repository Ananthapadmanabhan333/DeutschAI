"""The learning engine: quizzes answered one question at a time, lesson completion, vocabulary
review (spaced repetition), collections, history, the lesson player and the Grammar Academy."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ADMIN, Published, build_course, ok

pytestmark = pytest.mark.integration
WRONG = {
    "single": {"option_id": "a"},
    "gap": {"gaps": ["den"]},
    "order": {"order": ["ich", "weil", "müde", "bin"]},
}
RIGHT = {
    "single": {"option_id": "b"},
    "gap": {"gaps": ["dem"]},
    "order": {"order": ["weil", "ich", "müde", "bin"]},
    "free": {"text": "Ich wohne in einer kleinen Stadt."},
}


def setup(world: World) -> tuple[Published, Actor, Actor]:
    editor = world.user(Role.CONTENT_EDITOR)
    # The lesson also teaches its word, as a vocabulary list.
    published = build_course(editor, world.user(Role.CONTENT_REVIEWER), word_list=True)
    return published, world.user(), editor


def start(learner: Actor, published: Published) -> str:
    response = learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={})
    assert response.status_code in (200, 201), response.text
    return str(response.json()["id"])


def answer_all(
    learner: Actor, published: Published, answers: dict[str, dict[str, object]]
) -> dict[str, object]:
    attempt = start(learner, published)
    responses = [{"question_id": published.questions[k], "response": v} for k, v in answers.items()]
    return ok(learner.post(f"/v1/attempts/{attempt}/submit", json={"responses": responses}))


# --- quizzes ------------------------------------------------------------------------------------


def test_questions_can_be_answered_one_at_a_time(world: World) -> None:
    published, learner, _ = setup(world)
    attempt = start(learner, published)
    q = published.questions

    first = ok(
        learner.post(
            f"/v1/attempts/{attempt}/answers",
            json={"question_id": q["single"], "response": {"option_id": "a"}},
        )
    )
    assert first["is_correct"] is False
    assert first["correct_answer"] == {"correct_option_id": "b"}
    assert first["points_awarded"] == 0

    again = learner.post(
        f"/v1/attempts/{attempt}/answers",
        json={"question_id": q["single"], "response": {"option_id": "b"}},
    )
    assert (again.status_code, again.json()["code"]) == (409, "question_already_answered")

    ok(
        learner.post(
            f"/v1/attempts/{attempt}/answers",
            json={"question_id": q["gap"], "response": {"gaps": ["dem"]}},
        )
    )
    # The attempt so far shows the answered questions, with their correct answers.
    so_far = ok(learner.get(f"/v1/attempts/{attempt}"))
    assert so_far["status"] == "in_progress"
    assert len(so_far["responses"]) == 2

    resubmitted = learner.post(
        f"/v1/attempts/{attempt}/submit",
        json={"responses": [{"question_id": q["gap"], "response": {"gaps": ["dem"]}}]},
    )
    assert resubmitted.json()["code"] == "question_already_answered"

    result = ok(
        learner.post(
            f"/v1/attempts/{attempt}/submit",
            json={"responses": [{"question_id": q["order"], "response": RIGHT["order"]}]},
        )
    )
    # gap (2 points) + order (1) of 5; free text unanswered scores zero.
    assert (result["score_points"], result["max_points"], result["passed"]) == (3, 5, True)
    mistakes = ok(learner.get("/v1/mistakes"))["items"]
    assert [m["category"] for m in mistakes] == ["case"]


def test_word_order_tokens_never_reveal_the_answer(world: World) -> None:
    published, learner, _ = setup(world)
    exercise = ok(learner.get(f"/v1/exercises/{published.exercise_id}"))
    order = next(q for q in exercise["questions"] if q["type"] == "word_order")
    assert order["payload"]["tokens"] != ["weil", "ich", "müde", "bin"]
    assert sorted(order["payload"]["tokens"]) == sorted(["weil", "ich", "müde", "bin"])
    # The same shuffle every time, so the page does not jump around on reload.
    again = ok(learner.get(f"/v1/exercises/{published.exercise_id}"))
    assert next(q for q in again["questions"] if q["type"] == "word_order") == order


# --- lessons ------------------------------------------------------------------------------------


def test_the_lesson_player_gets_everything_in_one_response(world: World) -> None:
    published, learner, _ = setup(world)
    lesson = ok(learner.get(f"/v1/lessons/{published.lesson_id}"))
    assert lesson["course_title"] == "A2 Foundations"
    assert lesson["cefr_level"] == "A2"
    assert [w["lemma"] for w in lesson["vocabulary"]] == ["Stadt"]
    assert [t["slug"] for t in lesson["grammar_topics"]] == ["dativ-nach-praepositionen"]
    assert lesson["previous_lesson_id"] is None
    assert lesson["next_lesson_id"] is None


def test_a_lesson_is_completed_by_passing_its_exercises(world: World) -> None:
    published, learner, _ = setup(world)
    path = f"/v1/lessons/{published.lesson_id}/complete"

    not_started = learner.post(path)
    assert (not_started.status_code, not_started.json()["code"]) == (409, "lesson_not_finished")
    assert not_started.json()["remaining_exercise_ids"] == [published.exercise_id]

    failed = answer_all(learner, published, WRONG)
    assert failed["passed"] is False
    assert learner.post(path).json()["code"] == "lesson_not_finished"

    passed = answer_all(learner, published, RIGHT)
    assert passed["passed"] is None  # the free-text answer awaits review, which is enough
    done = ok(learner.post(path))
    assert done["progress"]["status"] == "completed"
    assert done["review_cards_added"] == 2  # Stadt: its meaning and its article

    again = ok(learner.post(path))
    assert again["review_cards_added"] == 0
    assert again["progress"]["completed_at"] == done["progress"]["completed_at"]


# --- vocabulary review ------------------------------------------------------------------------


def test_article_cards_are_checked_and_meaning_cards_are_self_rated(world: World) -> None:
    published, learner, _ = setup(world)
    assert ok(
        learner.post("/v1/review/cards", json={"vocabulary_item_ids": [published.vocab_id]})
    ) == {"added": 2}
    assert ok(
        learner.post("/v1/review/cards", json={"vocabulary_item_ids": [published.vocab_id]})
    ) == {"added": 0}

    queue = ok(learner.get("/v1/review/queue"))
    assert sorted(c["kind"] for c in queue) == ["article", "meaning"]
    assert queue[0]["word"]["lemma"] == "Stadt"
    article = next(c for c in queue if c["kind"] == "article")
    meaning = next(c for c in queue if c["kind"] == "meaning")

    wrong = ok(learner.post(f"/v1/review/cards/{article['id']}/answer", json={"article": "der"}))
    assert (wrong["correct"], wrong["correct_article"], wrong["rating"]) == (False, "die", "again")
    due = datetime.fromisoformat(wrong["card"]["due_at"])
    assert timedelta(minutes=9) < due - datetime.now(UTC) <= timedelta(minutes=10)

    # Not due again for 10 minutes, so it can't be reviewed yet ...
    early = learner.post(f"/v1/review/cards/{article['id']}/answer", json={"article": "die"})
    assert (early.status_code, early.json()["code"]) == (409, "card_not_due")
    assert [c["id"] for c in ok(learner.get("/v1/review/queue"))] == [meaning["id"]]

    # ... until those 10 minutes have passed.
    async def come_due(session: AsyncSession) -> None:
        await session.execute(
            text("UPDATE learning.review_cards SET due_at = now() WHERE id = :id"),
            {"id": article["id"]},
        )
        await session.commit()

    world.run(come_due)
    right = ok(learner.post(f"/v1/review/cards/{article['id']}/answer", json={"article": "die"}))
    assert (right["correct"], right["rating"], right["card"]["interval_minutes"]) == (
        True,
        "good",
        24 * 60,
    )

    unrated = learner.post(f"/v1/review/cards/{meaning['id']}/answer", json={})
    assert unrated.json()["code"] == "rating_required"
    easy = ok(learner.post(f"/v1/review/cards/{meaning['id']}/answer", json={"rating": "easy"}))
    assert easy["card"]["interval_minutes"] == 4 * 24 * 60

    assert ok(learner.get("/v1/review/queue")) == []
    stats = ok(learner.get("/v1/review/stats", params={"tz": "Asia/Kolkata"}))
    assert stats == {
        "due_now": 0,
        "due_today": stats["due_today"],
        "total_cards": 2,
        "new_cards": 0,
        "reviewed_today": 3,
    }
    assert (
        learner.get("/v1/review/stats", params={"tz": "Mars/Base"}).json()["code"]
        == "invalid_time_zone"
    )

    cards = ok(learner.get("/v1/review/cards", params={"vocabulary_item_id": published.vocab_id}))
    assert len(cards) == 2

    other = world.user()
    assert (
        other.post(f"/v1/review/cards/{meaning['id']}/answer", json={"rating": "good"}).status_code
        == 404
    )
    assert other.delete(f"/v1/review/cards/{meaning['id']}").status_code == 404
    assert ok(other.get("/v1/review/queue")) == []
    assert learner.delete(f"/v1/review/cards/{meaning['id']}").status_code == 204


def test_learning_history_counts_each_day(world: World) -> None:
    published, learner, _ = setup(world)
    answer_all(learner, published, RIGHT)
    ok(learner.post(f"/v1/lessons/{published.lesson_id}/complete"))
    card = ok(learner.get("/v1/review/queue"))[0]
    ok(
        learner.post(
            f"/v1/review/cards/{card['id']}/answer", json={"rating": "good", "article": "die"}
        )
    )

    history = ok(learner.get("/v1/history", params={"tz": "Asia/Kolkata"}))
    assert history["streak_days"] == 1
    assert history["lessons_completed_total"] == 1
    assert history["cards_reviewed_total"] == 1
    (today,) = history["days"]
    assert (today["lessons_completed"], today["exercises_submitted"], today["cards_reviewed"]) == (
        1,
        1,
        1,
    )
    assert [e["type"] for e in history["events"]] == ["lesson_completed", "exercise_submitted"]
    assert history["events"][0]["title"] == "In der Stadt"
    assert ok(world.user().get("/v1/history"))["days"] == []


# --- collections and vocabulary ---------------------------------------------------------------


def test_collections_belong_to_one_learner(world: World) -> None:
    published, learner, _ = setup(world)
    created = ok(learner.post("/v1/collections", json={"name": "Hospital words"}), 201)
    duplicate = learner.post("/v1/collections", json={"name": "hospital WORDS"})
    assert (duplicate.status_code, duplicate.json()["code"]) == (409, "collection_exists")

    path = f"/v1/collections/{created['id']}"
    detail = ok(
        learner.post(
            f"{path}/words", json={"vocabulary_item_ids": [published.vocab_id, published.vocab_id]}
        )
    )
    assert [w["lemma"] for w in detail["words"]] == ["Stadt"]
    assert ok(learner.get("/v1/collections"))[0]["word_count"] == 1
    missing = learner.post(f"{path}/words", json={"vocabulary_item_ids": [published.topic_id]})
    assert missing.json()["code"] == "invalid_reference"

    other = world.user()
    assert other.get(path).status_code == 404
    assert (
        other.post(f"{path}/words", json={"vocabulary_item_ids": [published.vocab_id]}).status_code
        == 404
    )
    assert ok(other.get("/v1/collections")) == []

    renamed = ok(learner.patch(path, json={"name": "Ward words"}))
    assert renamed["name"] == "Ward words"
    assert learner.delete(f"{path}/words/{published.vocab_id}").status_code == 204
    assert ok(learner.get(path))["words"] == []
    assert learner.delete(path).status_code == 204
    assert learner.get(path).status_code == 404


def test_vocabulary_search_matches_german_and_english(world: World) -> None:
    published, learner, _ = setup(world)
    for query in ("Sta", "city", "CITY"):
        items = ok(learner.get("/v1/vocabulary", params={"q": query}))["items"]
        assert [w["lemma"] for w in items] == ["Stadt"], query
    assert (
        ok(learner.get("/v1/vocabulary", params={"q": "city", "part_of_speech": "verb"}))["items"]
        == []
    )
    assert ok(learner.get(f"/v1/vocabulary/{published.vocab_id}"))["plural"] == "Städte"
    assert learner.get(f"/v1/vocabulary/{published.topic_id}").status_code == 404


def test_grammar_academy_topic_page(world: World) -> None:
    published, learner, editor = setup(world)
    drill = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "grammar_topic_id": published.topic_id,
                "title": "Practice: dative",
                "kind": "drill",
                "skill": "grammar",
                "cefr_level": "A2",
                "instructions": {"en": "Choose."},
            },
        ),
        201,
    )
    ok(
        editor.post(
            f"{ADMIN}/questions",
            json={
                "exercise_id": drill["id"],
                "position": 1,
                "prompt": "mit ___ Bus",
                "explanation": {"en": "mit takes the dative: dem Bus."},
                "spec": {
                    "type": "single_choice",
                    "options": [{"id": "a", "text": "den"}, {"id": "b", "text": "dem"}],
                    "correct_option_id": "b",
                },
            },
        ),
        201,
    )
    ok(world.user(Role.CONTENT_EDITOR).post(f"{ADMIN}/exercises/{drill['id']}/submit"))
    ok(world.user(Role.CONTENT_REVIEWER).post(f"{ADMIN}/exercises/{drill['id']}/publish"))
    topic = ok(learner.get(f"/v1/grammar-topics/{published.topic_id}"))
    assert [e["title"] for e in topic["exercises"]] == ["Practice: dative"]
    assert [lesson["title"] for lesson in topic["lessons"]] == ["In der Stadt"]
    assert topic["examples"] == []

    attempt = start(learner, Published(**{**published.__dict__, "exercise_id": drill["id"]}))
    question = ok(learner.get(f"/v1/exercises/{drill['id']}"))["questions"][0]
    result = ok(
        learner.post(
            f"/v1/attempts/{attempt}/answers",
            json={"question_id": question["id"], "response": {"option_id": "a"}},
        )
    )
    assert result["explanation"] == {"en": "mit takes the dative: dem Bus."}


# --- the content review workflow ----------------------------------------------------------------


def test_editors_submit_and_reviewers_publish_with_a_note(world: World) -> None:
    editor, reviewer = world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER)
    course = ok(
        editor.post(
            f"{ADMIN}/courses", json={"slug": "b1-review", "title": "B1", "cefr_level": "B1"}
        ),
        201,
    )
    path = f"{ADMIN}/courses/{course['id']}"
    assert ok(editor.get(f"{ADMIN}/courses", params={"awaiting_review": True}))["items"] == []

    submitted = ok(editor.post(f"{path}/submit"))
    assert submitted["submitted_at"]
    assert reviewer.post(f"{path}/submit").status_code == 403  # submitting needs content:write
    waiting = ok(reviewer.get(f"{ADMIN}/courses", params={"awaiting_review": True}))["items"]
    assert [c["id"] for c in waiting] == [course["id"]]

    assert editor.post(f"{path}/publish", json={"note": "x"}).status_code == 403
    published = ok(reviewer.post(f"{path}/publish", json={"note": "Checked by a DaF teacher."}))
    assert published["status"] == "published"
    assert published["reviewed_by"] == str(reviewer.user_id)
    assert published["review_note"] == "Checked by a DaF teacher."
    assert ok(reviewer.get(f"{ADMIN}/courses", params={"awaiting_review": True}))["items"] == []
    assert editor.post(f"{path}/submit").json()["code"] == "invalid_status_transition"

    empty = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "title": "Empty",
                "kind": "drill",
                "skill": "grammar",
                "cefr_level": "A1",
                "instructions": {"en": "Go"},
            },
        ),
        201,
    )
    assert editor.post(f"{ADMIN}/exercises/{empty['id']}/submit").json()["code"] == "exercise_empty"
