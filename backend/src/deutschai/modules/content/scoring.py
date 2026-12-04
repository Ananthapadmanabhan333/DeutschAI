"""Deterministic scoring for auto-marked question types.

Free-text answers are stored but not scored here: they need teacher review or the AI writing
pipeline, which does not exist yet, so their correctness is ``None`` ("pending").
"""

import re
from dataclasses import dataclass
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from deutschai.modules.content.models import QuestionType


class _Response(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SingleChoiceResponse(_Response):
    option_id: str = Field(max_length=8)


# One answer word or phrase. Real answers are far shorter; the cap stops oversized input.
Item = Annotated[str, Field(max_length=200)]


class MultipleChoiceResponse(_Response):
    option_ids: list[Annotated[str, Field(max_length=8)]] = Field(max_length=8)


class GapFillResponse(_Response):
    gaps: list[Item] = Field(max_length=10)


class WordOrderResponse(_Response):
    order: list[Item] = Field(max_length=20)


class FreeTextResponse(_Response):
    text: str = Field(min_length=1, max_length=5000)


class DictationResponse(_Response):
    text: str = Field(max_length=1000)


RESPONSE_MODELS: dict[QuestionType, type[_Response]] = {
    QuestionType.SINGLE_CHOICE: SingleChoiceResponse,
    QuestionType.MULTIPLE_CHOICE: MultipleChoiceResponse,
    QuestionType.GAP_FILL: GapFillResponse,
    QuestionType.WORD_ORDER: WordOrderResponse,
    QuestionType.FREE_TEXT: FreeTextResponse,
    QuestionType.DICTATION: DictationResponse,
}


class InvalidResponseError(ValueError):
    pass


@dataclass(frozen=True)
class Score:
    is_correct: bool | None  # None: needs review (free text)
    points: int


_WHITESPACE = re.compile(r"\s+")


def normalise(text: str) -> str:
    """Trim and collapse whitespace. Case is kept: German capitalises nouns."""
    return _WHITESPACE.sub(" ", text).strip()


_PUNCTUATION = re.compile('[][.,!?;:"\u201e\u201c\u201d\u00ab\u00bb()\u2013\u2014\u2026]')


def dictation_text(text: str) -> str:
    """What counts in a dictation: the words, their spelling and capitals. Punctuation and
    spacing don't, and typographic apostrophes equal plain ones."""
    return normalise(_PUNCTUATION.sub(" ", text.replace("\u2019", "'")))


def validate_response(question_type: QuestionType, response: dict[str, Any]) -> dict[str, Any]:
    try:
        return RESPONSE_MODELS[question_type].model_validate(response).model_dump()
    except ValidationError as exc:
        message = f"response does not match a {question_type.value} question"
        raise InvalidResponseError(message) from exc


def score(
    question_type: QuestionType,
    answer: dict[str, Any] | None,
    points: int,
    response: dict[str, Any],
) -> Score:
    """Score a validated response. Wrong or partial answers score zero (no partial credit)."""
    if question_type is QuestionType.FREE_TEXT or answer is None:
        return Score(is_correct=None, points=0)
    match question_type:
        case QuestionType.SINGLE_CHOICE:
            correct = response["option_id"] == answer["correct_option_id"]
        case QuestionType.MULTIPLE_CHOICE:
            correct = set(response["option_ids"]) == set(answer["correct_option_ids"])
        case QuestionType.GAP_FILL:
            accepted: list[list[str]] = answer["accepted"]
            given: list[str] = response["gaps"]
            correct = len(given) == len(accepted) and all(
                normalise(value) in {normalise(v) for v in variants}
                for value, variants in zip(given, accepted, strict=True)
            )
        case QuestionType.WORD_ORDER:
            # Learners only rearrange the given tokens, so case can't be wrong; ignoring it
            # lets "Ich wohne in Kochi" and "In Kochi wohne ich" share the same tokens.
            given_order = [normalise(t).casefold() for t in response["order"]]
            correct = any(
                given_order == [normalise(t).casefold() for t in order]
                for order in answer["accepted_orders"]
            )
        case QuestionType.DICTATION:
            given_text = dictation_text(response["text"])
            correct = any(given_text == dictation_text(a) for a in answer["accepted"])
        case _:
            return Score(is_correct=None, points=0)
    return Score(is_correct=correct, points=points if correct else 0)
