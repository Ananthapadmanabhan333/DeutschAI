import pytest

from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import ADMIN, build_course, ok

pytestmark = pytest.mark.integration
MISSING = "0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11"


def _draft_exercise(world: World) -> tuple[object, str, str]:
    editor = world.user(Role.CONTENT_EDITOR)
    exercise = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "title": "Standalone drill",
                "kind": "drill",
                "skill": "grammar",
                "cefr_level": "A1",
                "instructions": {"en": "Choose."},
            },
        ),
        201,
    )
    question = ok(
        editor.post(
            f"{ADMIN}/questions",
            json={
                "exercise_id": exercise["id"],
                "position": 1,
                "prompt": "Das ist ___ Haus.",
                "spec": {
                    "type": "single_choice",
                    "options": [{"id": "a", "text": "der"}, {"id": "b", "text": "das"}],
                    "correct_option_id": "b",
                },
            },
        ),
        201,
    )
    return editor, exercise["id"], question["id"]


def test_draft_questions_can_be_rewritten(world: World) -> None:
    editor, exercise_id, question_id = _draft_exercise(world)
    path = f"{ADMIN}/questions/{question_id}"
    changed = ok(
        editor.patch(  # type: ignore[attr-defined]
            path,
            json={"spec": {"type": "gap_fill", "text": "Das ist ___ Haus.", "accepted": [["das"]]}},
        )
    )
    assert changed["spec"]["type"] == "gap_fill"
    assert changed["spec"]["accepted"] == [["das"]]
    bad_ref = editor.patch(path, json={"vocabulary_item_id": MISSING})  # type: ignore[attr-defined]
    assert (bad_ref.status_code, bad_ref.json()["code"]) == (422, "invalid_reference")

    # A standalone exercise has no position to change.
    moved = editor.patch(f"{ADMIN}/exercises/{exercise_id}", json={"position": 2})  # type: ignore[attr-defined]
    assert moved.status_code == 400

    # Questions of a draft can be deleted; of a published exercise they cannot.
    assert editor.delete(path).status_code == 204  # type: ignore[attr-defined]


def test_lesson_and_block_references_are_checked(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    published = build_course(editor, world.user(Role.CONTENT_REVIEWER))
    draft = ok(
        editor.post(
            f"{ADMIN}/lessons",
            json={"module_id": published.module_id, "title": "Neu", "position": 2},
        ),
        201,
    )
    lesson = f"{ADMIN}/lessons/{draft['id']}"
    assert editor.patch(lesson, json={"grammar_topic_ids": [MISSING]}).status_code == 422

    block = ok(
        editor.post(
            f"{ADMIN}/lesson-contents",
            json={
                "lesson_id": draft["id"],
                "position": 1,
                "block": {"kind": "vocabulary_list", "vocabulary_item_ids": [published.vocab_id]},
            },
        ),
        201,
    )
    block_path = f"{ADMIN}/lesson-contents/{block['id']}"
    for bad in (
        {"kind": "vocabulary_list", "vocabulary_item_ids": [MISSING]},
        {"kind": "grammar_note", "grammar_topic_id": MISSING},
        {"kind": "exercise", "exercise_id": MISSING},
    ):
        response = editor.patch(block_path, json={"block": bad})
        assert response.json()["code"] == "invalid_reference", bad
    moved = ok(
        editor.patch(
            block_path, json={"block": {"kind": "exercise", "exercise_id": published.exercise_id}}
        )
    )
    assert (moved["kind"], moved["body"]["exercise_id"]) == ("exercise", published.exercise_id)
    assert world.user().get(f"/v1/lessons/{draft['id']}").status_code == 404


def test_published_content_is_frozen(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    published = build_course(editor, world.user(Role.CONTENT_REVIEWER))
    for path, body in (
        (f"{ADMIN}/courses/{published.course_id}", {"title": "Changed"}),
        (f"{ADMIN}/lessons/{published.lesson_id}", {"title": "Changed"}),
        (f"{ADMIN}/vocabulary/{published.vocab_id}", {"article": "die"}),
    ):
        response = editor.patch(path, json=body)
        assert (response.status_code, response.json()["code"]) == (409, "not_draft"), path

    # Blocks of a published lesson can't be added, changed or removed either.
    added = editor.post(
        f"{ADMIN}/lesson-contents",
        json={
            "lesson_id": published.lesson_id,
            "position": 9,
            "block": {"kind": "text", "text": {"en": "Extra"}},
        },
    )
    assert added.json()["code"] == "not_draft"
    detail = ok(world.user().get(f"/v1/lessons/{published.lesson_id}"))
    (first,) = detail["contents"]
    removed = editor.delete(f"{ADMIN}/lesson-contents/{first['id']}")
    assert removed.json()["code"] == "not_draft"
    assert ok(world.user().get(f"/v1/lessons/{published.lesson_id}"))["contents"] == [first]


def test_only_nouns_keep_an_article(world: World) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    noun = ok(
        editor.post(
            f"{ADMIN}/vocabulary",
            json={
                "lemma": "Tisch",
                "article": "der",
                "part_of_speech": "noun",
                "cefr_level": "A1",
                "translations": {"en": "table"},
            },
        ),
        201,
    )
    path = f"{ADMIN}/vocabulary/{noun['id']}"
    response = editor.patch(path, json={"part_of_speech": "verb"})
    assert response.status_code == 400
    assert (
        ok(editor.patch(path, json={"part_of_speech": "verb", "article": None}))["article"] is None
    )


def test_archiving_hides_content_from_learners(world: World) -> None:
    editor, reviewer = world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER)
    published = build_course(editor, reviewer)
    learner = world.user()
    assert learner.get(f"/v1/courses/{published.course_id}").status_code == 200

    draft = ok(
        editor.post(
            f"{ADMIN}/courses", json={"slug": "b1-next", "title": "B1", "cefr_level": "B1"}
        ),
        201,
    )
    not_live = reviewer.post(f"{ADMIN}/courses/{draft['id']}/archive")
    assert not_live.json()["code"] == "invalid_status_transition"

    archived = ok(reviewer.post(f"{ADMIN}/courses/{published.course_id}/archive"))
    assert archived["status"] == "archived"
    assert learner.get(f"/v1/courses/{published.course_id}").status_code == 404
    assert learner.get(f"/v1/lessons/{published.lesson_id}").status_code == 404
    assert learner.get(f"/v1/exercises/{published.exercise_id}").status_code == 404
    listed = ok(editor.get(f"{ADMIN}/courses", params={"status": "archived"}))["items"]
    assert [c["id"] for c in listed] == [published.course_id]
