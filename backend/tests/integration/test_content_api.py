import pytest

from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import ADMIN, build_course, ok

pytestmark = pytest.mark.integration


def test_learners_see_the_published_course_but_never_answers(world: World) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()

    courses = ok(learner.get("/v1/courses"))
    assert [c["id"] for c in courses["items"]] == [published.course_id]

    course = ok(learner.get(f"/v1/courses/{published.course_id}"))
    assert course["modules"][0]["lessons"][0]["id"] == published.lesson_id

    lesson = ok(learner.get(f"/v1/lessons/{published.lesson_id}"))
    assert lesson["course_id"] == published.course_id
    assert lesson["grammar_topic_ids"] == [published.topic_id]
    assert lesson["contents"][0]["kind"] == "text"
    assert [e["id"] for e in lesson["exercises"]] == [published.exercise_id]

    response = learner.get(f"/v1/exercises/{published.exercise_id}")
    exercise = ok(response)
    assert len(exercise["questions"]) == 4
    for forbidden in ("correct_option_id", "accepted", "accepted_orders", '"answer"'):
        assert forbidden not in response.text

    topic = ok(learner.get(f"/v1/grammar-topics/{published.topic_id}"))
    assert topic["explanation"]["hi"] == "डेटिव"


def test_drafts_are_invisible_to_learners(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    draft = ok(
        editor.post(
            f"{ADMIN}/courses", json={"slug": "draft-course", "title": "Draft", "cefr_level": "A1"}
        ),
        201,
    )
    learner = world.user()
    assert learner.get(f"/v1/courses/{draft['id']}").status_code == 404
    assert ok(learner.get("/v1/courses"))["items"] == []
    assert learner.get(f"{ADMIN}/courses/{draft['id']}").status_code == 403
    assert ok(editor.get(f"{ADMIN}/courses/{draft['id']}"))["status"] == "draft"


def test_publishing_permissions_are_separate(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    reviewer = world.user(Role.CONTENT_REVIEWER)
    course = ok(
        editor.post(f"{ADMIN}/courses", json={"slug": "c1", "title": "C", "cefr_level": "A1"}), 201
    )
    assert editor.post(f"{ADMIN}/courses/{course['id']}/publish").status_code == 403
    assert (
        reviewer.post(
            f"{ADMIN}/courses", json={"slug": "c2", "title": "C", "cefr_level": "A1"}
        ).status_code
        == 403
    )
    # A reviewer only publishes what an editor has submitted.
    unsubmitted = reviewer.post(f"{ADMIN}/courses/{course['id']}/publish")
    assert unsubmitted.json()["code"] == "not_submitted"
    ok(editor.post(f"{ADMIN}/courses/{course['id']}/submit"))
    published = ok(reviewer.post(f"{ADMIN}/courses/{course['id']}/publish"))
    assert published["status"] == "published"
    assert published["published_at"]
    again = reviewer.post(f"{ADMIN}/courses/{course['id']}/publish")
    assert again.json()["code"] == "invalid_status_transition"
    archived = ok(reviewer.post(f"{ADMIN}/courses/{course['id']}/archive"))
    assert archived["status"] == "archived"


def test_empty_lessons_and_exercises_cannot_be_published(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    reviewer = world.user(Role.CONTENT_REVIEWER)
    course = ok(
        editor.post(f"{ADMIN}/courses", json={"slug": "c", "title": "C", "cefr_level": "A1"}), 201
    )
    module = ok(
        editor.post(
            f"{ADMIN}/modules", json={"course_id": course["id"], "title": "M", "position": 1}
        ),
        201,
    )
    lesson = ok(
        editor.post(
            f"{ADMIN}/lessons", json={"module_id": module["id"], "title": "L", "position": 1}
        ),
        201,
    )
    exercise = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "title": "E",
                "kind": "quiz",
                "skill": "vocabulary",
                "cefr_level": "A1",
                "instructions": {"en": "Go"},
            },
        ),
        201,
    )
    assert reviewer.post(f"{ADMIN}/lessons/{lesson['id']}/publish").json()["code"] == "lesson_empty"
    assert (
        reviewer.post(f"{ADMIN}/exercises/{exercise['id']}/publish").json()["code"]
        == "exercise_empty"
    )


def test_questions_are_frozen_once_the_exercise_is_published(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    published = build_course(editor, world.user(Role.CONTENT_REVIEWER))
    question_id = published.questions["single"]
    edit = editor.patch(f"{ADMIN}/questions/{question_id}", json={"points": 5})
    assert edit.status_code == 409
    assert edit.json()["code"] == "exercise_not_draft"
    add = editor.post(
        f"{ADMIN}/questions",
        json={
            "exercise_id": published.exercise_id,
            "position": 9,
            "prompt": "Late question",
            "spec": {"type": "free_text"},
        },
    )
    assert add.status_code == 409
    staff_view = ok(editor.get(f"{ADMIN}/questions/{question_id}"))
    assert staff_view["spec"]["correct_option_id"] == "b"  # staff can see answers


def test_deletion_rules(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    published = build_course(editor, world.user(Role.CONTENT_REVIEWER))
    blocked = editor.delete(f"{ADMIN}/courses/{published.course_id}")
    assert blocked.json()["code"] == "only_drafts_deletable"

    topic = ok(
        editor.post(
            f"{ADMIN}/grammar-topics",
            json={
                "slug": "perfekt",
                "title": "Perfekt",
                "cefr_level": "A2",
                "summary": {"en": "Past tense"},
                "explanation": {"en": "haben/sein + participle"},
            },
        ),
        201,
    )
    # Published lessons are frozen; a new draft lesson uses the topic instead.
    frozen = editor.patch(
        f"{ADMIN}/lessons/{published.lesson_id}", json={"grammar_topic_ids": [topic["id"]]}
    )
    assert frozen.status_code == 409
    assert frozen.json()["code"] == "not_draft"
    draft = ok(
        editor.post(
            f"{ADMIN}/lessons",
            json={
                "module_id": published.module_id,
                "title": "Perfekt",
                "position": 2,
                "grammar_topic_ids": [topic["id"]],
            },
        ),
        201,
    )
    in_use = editor.delete(f"{ADMIN}/grammar-topics/{topic['id']}")
    assert in_use.status_code == 409
    assert in_use.json()["code"] == "reference_conflict"

    ok(editor.patch(f"{ADMIN}/lessons/{draft['id']}", json={"grammar_topic_ids": []}))
    assert editor.delete(f"{ADMIN}/grammar-topics/{topic['id']}").status_code == 204


def test_validation_and_reference_errors(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    missing_parent = editor.post(
        f"{ADMIN}/modules",
        json={"course_id": "0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11", "title": "M", "position": 1},
    )
    assert missing_parent.status_code == 422
    assert missing_parent.json()["code"] == "invalid_reference"

    course = {"slug": "dup", "title": "C", "cefr_level": "A1"}
    ok(editor.post(f"{ADMIN}/courses", json=course), 201)
    duplicate = editor.post(f"{ADMIN}/courses", json=course)
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "conflict"

    bad_slug = editor.post(f"{ADMIN}/courses", json={**course, "slug": "Not A Slug"})
    assert bad_slug.status_code == 400

    bad_question = editor.post(
        f"{ADMIN}/questions",
        json={
            "exercise_id": "0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11",
            "position": 1,
            "prompt": "x",
            "spec": {"type": "gap_fill", "text": "no gap", "accepted": [["a"]]},
        },
    )
    assert bad_question.status_code == 400
    assert any("gap" in e["msg"] for e in bad_question.json()["errors"])


def test_vocabulary_search_and_pagination(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    reviewer = world.user(Role.CONTENT_REVIEWER)
    for lemma in ["Haus", "Hausaufgabe", "Bahnhof", "Krankenhaus", "Apfel"]:
        item = ok(
            editor.post(
                f"{ADMIN}/vocabulary",
                json={
                    "lemma": lemma,
                    "article": "das" if lemma != "Hausaufgabe" else "die",
                    "part_of_speech": "noun",
                    "cefr_level": "A1",
                    "translations": {"en": lemma.lower()},
                },
            ),
            201,
        )
        ok(editor.post(f"{ADMIN}/vocabulary/{item['id']}/submit"))
        ok(reviewer.post(f"{ADMIN}/vocabulary/{item['id']}/publish"))

    learner = world.user()
    lemmas, cursor, pages = [], None, 0
    while True:
        params = {"limit": 2, **({"cursor": cursor} if cursor else {})}
        page = ok(learner.get("/v1/vocabulary", params=params))
        lemmas += [i["lemma"] for i in page["items"]]
        pages += 1
        cursor = page["next_cursor"]
        if cursor is None:
            break
    assert lemmas == ["Apfel", "Bahnhof", "Haus", "Hausaufgabe", "Krankenhaus"]
    assert pages == 3

    found = ok(learner.get("/v1/vocabulary", params={"q": "haus"}))
    assert [i["lemma"] for i in found["items"]] == ["Haus", "Hausaufgabe", "Krankenhaus"]
    assert (
        learner.get("/v1/vocabulary", params={"cursor": "garbage"}).json()["code"]
        == "invalid_cursor"
    )
