from typing import Any

import pytest
from pydantic import TypeAdapter, ValidationError

from deutschai.modules.content.models import QuestionType
from deutschai.modules.content.schemas import (
    LessonContentCreate,
    QuestionSpec,
    VocabularyCreate,
    columns_to_spec,
    spec_to_columns,
)
from deutschai.modules.content.scoring import InvalidResponseError, score, validate_response

SPEC = TypeAdapter(QuestionSpec)

SPECS: dict[str, dict[str, Any]] = {
    "single": {
        "type": "single_choice",
        "options": [{"id": "a", "text": "der"}, {"id": "b", "text": "die"}],
        "correct_option_id": "b",
    },
    "multiple": {
        "type": "multiple_choice",
        "options": [
            {"id": "a", "text": "mit"},
            {"id": "b", "text": "aus"},
            {"id": "c", "text": "für"},
        ],
        "correct_option_ids": ["a", "b"],
    },
    "gap": {
        "type": "gap_fill",
        "text": "Ich wohne in ___ Stadt.",
        "accepted": [["der"]],
    },
    "order": {
        "type": "word_order",
        "tokens": ["müde", "weil", "ich", "bin"],
        "accepted_orders": [["weil", "ich", "müde", "bin"]],
    },
    "free": {"type": "free_text", "min_words": 20, "max_words": 80},
}


@pytest.mark.parametrize("name", list(SPECS))
def test_specs_split_into_payload_and_hidden_answer_and_back(name: str) -> None:
    spec = SPEC.validate_python(SPECS[name])
    columns = spec_to_columns(spec)
    if name == "free":
        assert columns["answer"] is None
    else:
        hidden = set(columns["answer"])
        assert hidden.isdisjoint(columns["payload"]), "answers must not leak into the payload"
    assert columns_to_spec(columns["type"], columns["payload"], columns["answer"]) == SPECS[name]


@pytest.mark.parametrize(
    ("spec", "message"),
    [
        ({**SPECS["single"], "correct_option_id": "z"}, "one of the options"),
        ({**SPECS["multiple"], "correct_option_ids": ["a", "a"]}, "must not repeat"),
        ({**SPECS["gap"], "text": "no gap here"}, "at least one gap"),
        ({**SPECS["gap"], "accepted": [["der"], ["die"]]}, "1 gap"),
        (
            {**SPECS["order"], "accepted_orders": [["weil", "ich", "bin"]]},
            "exactly the given tokens",
        ),
        ({**SPECS["free"], "min_words": 90}, "cannot exceed"),
        (
            {**SPECS["single"], "options": [{"id": "a", "text": "x"}, {"id": "a", "text": "y"}]},
            "unique",
        ),
    ],
)
def test_invalid_specs_are_rejected(spec: dict[str, Any], message: str) -> None:
    with pytest.raises(ValidationError, match=message):
        SPEC.validate_python(spec)


def _answer(name: str) -> tuple[QuestionType, dict[str, Any] | None]:
    columns = spec_to_columns(SPEC.validate_python(SPECS[name]))
    return columns["type"], columns["answer"]


@pytest.mark.parametrize(
    ("name", "response", "correct"),
    [
        ("single", {"option_id": "b"}, True),
        ("single", {"option_id": "a"}, False),
        ("multiple", {"option_ids": ["b", "a"]}, True),
        ("multiple", {"option_ids": ["a"]}, False),
        ("gap", {"gaps": ["  der "]}, True),
        ("gap", {"gaps": ["Der"]}, False),  # case matters in German
        ("order", {"order": ["weil", "ich", "müde", "bin"]}, True),
        ("order", {"order": ["ich", "weil", "müde", "bin"]}, False),
    ],
)
def test_scoring(name: str, response: dict[str, Any], correct: bool) -> None:
    qtype, answer = _answer(name)
    result = score(qtype, answer, 3, validate_response(qtype, response))
    assert result.is_correct is correct
    assert result.points == (3 if correct else 0)


def test_free_text_is_pending_review() -> None:
    qtype, answer = _answer("free")
    result = score(qtype, answer, 5, validate_response(qtype, {"text": "Ich lerne Deutsch."}))
    assert result.is_correct is None
    assert result.points == 0


@pytest.mark.parametrize(
    ("qtype", "response"),
    [
        (QuestionType.SINGLE_CHOICE, {"option_ids": ["a"]}),
        (QuestionType.GAP_FILL, {"gaps": "der"}),
        (QuestionType.FREE_TEXT, {"text": ""}),
        (QuestionType.WORD_ORDER, {"order": ["a"], "extra": 1}),
    ],
)
def test_responses_must_match_the_question_type(
    qtype: QuestionType, response: dict[str, Any]
) -> None:
    with pytest.raises(InvalidResponseError):
        validate_response(qtype, response)


def test_translations_require_english() -> None:
    with pytest.raises(ValidationError, match="English"):
        LessonContentCreate.model_validate(
            {
                "lesson_id": "0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11",
                "position": 1,
                "block": {"kind": "text", "text": {"hi": "नमस्ते"}},
            }
        )


def test_only_nouns_have_articles() -> None:
    with pytest.raises(ValidationError, match="only nouns"):
        VocabularyCreate.model_validate(
            {
                "lemma": "gehen",
                "article": "der",
                "part_of_speech": "verb",
                "cefr_level": "A1",
                "translations": {"en": "to go"},
            }
        )


def test_word_order_ignores_case_because_tokens_are_given() -> None:
    from deutschai.modules.content.models import QuestionType
    from deutschai.modules.content.schemas import WordOrderSpec
    from deutschai.modules.content.scoring import score

    spec = WordOrderSpec(
        type=QuestionType.WORD_ORDER,
        tokens=["Ich", "wohne", "in", "Kochi"],
        accepted_orders=[["Ich", "wohne", "in", "Kochi"], ["In", "Kochi", "wohne", "ich"]],
    )
    answer = {"accepted_orders": spec.accepted_orders}
    alternative = {"order": ["in", "Kochi", "wohne", "Ich"]}
    assert score(QuestionType.WORD_ORDER, answer, 1, alternative).is_correct is True
    wrong = {"order": ["Kochi", "in", "wohne", "Ich"]}
    assert score(QuestionType.WORD_ORDER, answer, 1, wrong).is_correct is False


def test_search_patterns_escape_wildcards() -> None:
    from deutschai.modules.content.repository import like_pattern

    assert like_pattern("Stadt") == "%Stadt%"
    assert like_pattern(r"50%_a\b") == r"%50\%\_a\\b%"
