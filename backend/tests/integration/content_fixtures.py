"""Builds a small, fully published course through the staff API."""

from dataclasses import dataclass
from typing import Any

from tests.integration.conftest import Actor

ADMIN = "/v1/admin/content"


def ok(response: Any, status: int = 200) -> dict[str, Any]:
    assert response.status_code == status, response.text
    return response.json()  # type: ignore[no-any-return]


@dataclass
class Published:
    course_id: str
    module_id: str
    lesson_id: str
    exercise_id: str
    topic_id: str
    vocab_id: str
    questions: dict[str, str]


def build_course(editor: Actor, reviewer: Actor, *, word_list: bool = False) -> Published:
    """``word_list`` also gives the lesson a vocabulary-list block with its word."""
    topic = ok(
        editor.post(
            f"{ADMIN}/grammar-topics",
            json={
                "slug": "dativ-nach-praepositionen",
                "title": "Dative after prepositions",
                "cefr_level": "A2",
                "summary": {"en": "Some prepositions always take the dative."},
                "explanation": {"en": "mit, aus, bei, nach, seit, von, zu", "hi": "डेटिव"},
            },
        ),
        201,
    )
    vocab = ok(
        editor.post(
            f"{ADMIN}/vocabulary",
            json={
                "lemma": "Stadt",
                "article": "die",
                "plural": "Städte",
                "part_of_speech": "noun",
                "cefr_level": "A1",
                "translations": {"en": "city", "ml": "നഗരം"},
            },
        ),
        201,
    )
    course = ok(
        editor.post(
            f"{ADMIN}/courses",
            json={"slug": "a2-foundations", "title": "A2 Foundations", "cefr_level": "A2"},
        ),
        201,
    )
    module = ok(
        editor.post(
            f"{ADMIN}/modules",
            json={"course_id": course["id"], "title": "Getting around", "position": 1},
        ),
        201,
    )
    lesson = ok(
        editor.post(
            f"{ADMIN}/lessons",
            json={
                "module_id": module["id"],
                "title": "In der Stadt",
                "objective": "Say where you live and how you travel.",
                "position": 1,
                "grammar_topic_ids": [topic["id"]],
            },
        ),
        201,
    )
    ok(
        editor.post(
            f"{ADMIN}/lesson-contents",
            json={
                "lesson_id": lesson["id"],
                "position": 1,
                "block": {
                    "kind": "text",
                    "text": {"en": "Use the dative after 'in' for location."},
                },
            },
        ),
        201,
    )
    if word_list:
        ok(
            editor.post(
                f"{ADMIN}/lesson-contents",
                json={
                    "lesson_id": lesson["id"],
                    "position": 9,
                    "block": {"kind": "vocabulary_list", "vocabulary_item_ids": [vocab["id"]]},
                },
            ),
            201,
        )
    exercise = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "lesson_id": lesson["id"],
                "position": 1,
                "grammar_topic_id": topic["id"],
                "title": "Dative practice",
                "kind": "drill",
                "skill": "grammar",
                "cefr_level": "A2",
                "instructions": {"en": "Choose or write the correct form."},
                "pass_mark_percent": 60,
            },
        ),
        201,
    )
    specs: dict[str, dict[str, Any]] = {
        "single": {
            "prompt": "Ich wohne in ___ Stadt.",
            "error_category": "case",
            "vocabulary_item_id": vocab["id"],
            "spec": {
                "type": "single_choice",
                "options": [{"id": "a", "text": "die"}, {"id": "b", "text": "der"}],
                "correct_option_id": "b",
            },
        },
        "gap": {
            "prompt": "Fill the gap.",
            "points": 2,
            "error_category": "gender",
            "spec": {"type": "gap_fill", "text": "Ich fahre mit ___ Bus.", "accepted": [["dem"]]},
        },
        "order": {
            "prompt": "Put the words in order.",
            "error_category": "verb_position",
            "spec": {
                "type": "word_order",
                "tokens": ["bin", "müde", "weil", "ich"],
                "accepted_orders": [["weil", "ich", "müde", "bin"]],
            },
        },
        "free": {
            "prompt": "Describe your town in two sentences.",
            "spec": {"type": "free_text", "min_words": 5},
        },
    }
    questions = {}
    for position, (name, body) in enumerate(specs.items(), start=1):
        created = ok(
            editor.post(
                f"{ADMIN}/questions",
                json={"exercise_id": exercise["id"], "position": position, **body},
            ),
            201,
        )
        questions[name] = created["id"]

    for path, item in [
        ("grammar-topics", topic),
        ("vocabulary", vocab),
        ("courses", course),
        ("modules", module),
        ("lessons", lesson),
        ("exercises", exercise),
    ]:
        ok(editor.post(f"{ADMIN}/{path}/{item['id']}/submit"))
        ok(reviewer.post(f"{ADMIN}/{path}/{item['id']}/publish"))

    return Published(
        course_id=course["id"],
        module_id=module["id"],
        lesson_id=lesson["id"],
        exercise_id=exercise["id"],
        topic_id=topic["id"],
        vocab_id=vocab["id"],
        questions=questions,
    )
