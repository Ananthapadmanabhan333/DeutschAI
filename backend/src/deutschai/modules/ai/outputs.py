"""Structured output models, by the name tasks.yaml uses.

Write them closed (``extra="forbid"``) with every field required and no defaults, so the same
JSON schema works for OpenAI's strict mode and for Gemini. Answers are validated against these
models; an invalid answer gets one repair attempt, then the next route.
"""

import re
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationInfo,
    model_validator,
)


class Output(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _input(info: ValidationInfo, name: str) -> str | None:
    """A prompt variable as the model was sent it (the gateway passes them as validation
    context), or None when validating without one, for example a stored answer."""
    inputs = (info.context or {}).get("inputs") or {}
    value = inputs.get(name)
    return value if isinstance(value, str) else None


_WORD = re.compile(r"[^\W\d_]+")


def _words(text: str) -> set[str]:
    return {w.casefold() for w in _WORD.findall(text)}


# Preposition and article contractions: "ins" is fine when "in" and "das" are both there.
_CONTRACTIONS = {
    "am": ("an", "dem"),
    "ans": ("an", "das"),
    "aufs": ("auf", "das"),
    "beim": ("bei", "dem"),
    "im": ("in", "dem"),
    "ins": ("in", "das"),
    "ums": ("um", "das"),
    "vom": ("von", "dem"),
    "zum": ("zu", "dem"),
    "zur": ("zu", "der"),
}


class ConnectivityCheck(Output):
    article: Literal["der", "die", "das"]
    english: str = Field(min_length=1, max_length=60)


# --- AI tutor (phase 7) ----------------------------------------------------------------------
# The error categories are the learner error profile's (content.ErrorCategory), so tutor
# feedback and exercise mistakes describe errors in the same terms.

ErrorCategory = Literal[
    "gender",
    "case",
    "adjective_ending",
    "verb_position",
    "conjugation",
    "preposition",
    "spelling",
    "vocabulary",
    "other",
]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
Sentence = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
Paragraph = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class Example(Output):
    german: Sentence
    translation: Sentence


class PracticeItem(Output):
    """A short follow-up exercise. The answer is shown only when the learner asks for it."""

    instruction: Short
    question: Sentence
    answer: Sentence


class CorrectionError(Output):
    category: ErrorCategory
    wrong: Short  # the words as the learner wrote them
    right: Short  # the corrected words
    explanation: Paragraph


class Correction(Output):
    is_correct: bool
    corrected: Paragraph
    errors: list[CorrectionError] = Field(max_length=8)
    explanation: Paragraph
    examples: list[Example] = Field(max_length=3)
    exercises: list[PracticeItem] = Field(max_length=3)

    @model_validator(mode="after")
    def _consistent(self, info: ValidationInfo) -> "Correction":
        if self.is_correct and self.errors:
            raise ValueError("a correct sentence has no errors")
        if not self.is_correct and not self.errors:
            raise ValueError("an incorrect sentence needs at least one error")
        # Every word the correction adds must come from a listed error (or contract words that
        # do: "ins" for "in" and "das"), so the learner sees each change and no unexplained (or
        # wrong) word slips in. The AI benchmark found a correction that silently turned
        # "will" into "vill".
        text = _input(info, "text")
        if text is not None:
            known = _words(text).union(*(_words(e.right) for e in self.errors))
            unlisted = {
                w
                for w in _words(self.corrected) - known
                if not set(_CONTRACTIONS.get(w, ("",))) <= known
            }
            if unlisted:
                raise ValueError(
                    "corrected contains words that are neither in the learner's text nor in "
                    f"any error's right: {', '.join(sorted(unlisted))}. List every change as "
                    "an error, or leave the words as they were"
                )
        return self


class GrammarRule(Output):
    rule: Paragraph
    example: Example


class GrammarExplanation(Output):
    topic: Short
    summary: Paragraph
    rules: list[GrammarRule] = Field(min_length=1, max_length=6)
    common_mistakes: list[Short] = Field(max_length=4)
    exercises: list[PracticeItem] = Field(min_length=1, max_length=3)


class Translation(Output):
    translation: Paragraph
    alternatives: list[Paragraph] = Field(max_length=3)
    notes: list[Short] = Field(max_length=4)


class WordExplanation(Output):
    # False when the asked word is not German (nor a recognisable form or misspelling of a
    # German word): then there are no meanings or examples, only notes and perhaps a
    # suggestion. The AI benchmark found invented meanings for made-up words.
    recognised: bool
    suggestion: Short | None  # a real word the learner may have meant
    lemma: Short
    part_of_speech: Literal[
        "noun",
        "verb",
        "adjective",
        "adverb",
        "preposition",
        "conjunction",
        "pronoun",
        "phrase",
        "other",
    ]
    article: Literal["der", "die", "das"] | None
    plural: Short | None
    meanings: list[Short] = Field(max_length=4)
    examples: list[Example] = Field(max_length=3)
    notes: list[Short] = Field(max_length=3)

    @model_validator(mode="after")
    def _consistent(self) -> "WordExplanation":
        if self.recognised and not (self.meanings and self.examples):
            raise ValueError("a recognised word needs at least one meaning and one example")
        if not self.recognised and (self.meanings or self.examples or self.article or self.plural):
            raise ValueError(
                "an unrecognised word has no meanings, examples, article or plural; never "
                "invent them"
            )
        return self


class BuiltSentence(Output):
    german: Sentence
    translation: Sentence
    note: Paragraph


class SentenceBuilding(Output):
    sentences: list[BuiltSentence] = Field(min_length=1, max_length=3)
    explanation: Paragraph


class ExerciseItem(Output):
    kind: Literal["gap_fill", "choice", "transform"]
    instruction: Short
    question: Sentence
    options: list[Short] = Field(max_length=4)  # only for "choice"
    answer: Sentence
    explanation: Paragraph

    @model_validator(mode="after")
    def _options(self) -> "ExerciseItem":
        if self.kind == "choice":
            if len(self.options) < 2:
                raise ValueError("a choice item needs at least two options")
            if self.answer not in self.options:
                raise ValueError("the answer of a choice item must be one of its options")
        elif self.options:
            raise ValueError("only choice items have options")
        return self


class ExerciseSet(Output):
    topic: Short
    items: list[ExerciseItem] = Field(min_length=3, max_length=6)


# --- writing evaluation (phase 9) ---------------------------------------------------------------
# The rubric's criteria are passed in the prompt; the writing module checks that every
# criterion is scored once and within its range (the schema can't know the rubric).

Long = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
Level = Literal["A1", "A2", "B1", "B2", "C1", "C2"]


class CriterionScore(Output):
    criterion: Annotated[str, StringConstraints(pattern=r"^[a-z_]{2,40}$")]
    score: int = Field(ge=0, le=10)
    justification: Paragraph


class ContentPoint(Output):
    point: Short  # the content point as given in the task
    addressed: bool
    comment: Short


class WritingError(Output):
    category: ErrorCategory
    wrong: Short
    right: Short
    explanation: Paragraph


class WritingEvaluation(Output):
    criteria: list[CriterionScore] = Field(min_length=1, max_length=10)
    content_points: list[ContentPoint] = Field(max_length=8)
    errors: list[WritingError] = Field(max_length=20)
    corrected_text: Long
    improved_text: Long
    strengths: list[Short] = Field(min_length=1, max_length=4)
    improvements: list[Short] = Field(min_length=1, max_length=4)
    level_estimate: Level
    summary: Paragraph
    exercises: list[PracticeItem] = Field(min_length=1, max_length=3)


# --- speaking (phase 11) ---------------------------------------------------------------------


def _word_list(text: str) -> list[str]:
    return [w.casefold() for w in _WORD.findall(text)]


def _contains(words: list[str], phrase: list[str]) -> bool:
    n = len(phrase)
    return n > 0 and any(words[i : i + n] == phrase for i in range(len(words) - n + 1))


class ContentPointCheck(Output):
    point: Short
    status: Literal["covered", "partly", "missing"]
    note: Short


class SpeakingCorrection(Output):
    category: ErrorCategory
    wrong: Short  # the learner's words as transcribed
    right: Short
    explanation: Paragraph


class SpeakingFeedback(Output):
    summary: Paragraph
    content_points: list[ContentPointCheck] = Field(max_length=8)
    corrections: list[SpeakingCorrection] = Field(max_length=8)
    vocabulary: list[Short] = Field(max_length=4)
    strengths: list[Short] = Field(max_length=3)
    improvements: list[Short] = Field(max_length=3)
    better_version: Paragraph

    @model_validator(mode="after")
    def _grounded(self, info: ValidationInfo) -> "SpeakingFeedback":
        # A correction must quote what the recogniser heard, and must never touch a word it
        # was unsure of: low-confidence words are not learner errors (PRD SPK-FR-04).
        transcript = _input(info, "transcript")
        if transcript is not None:
            heard = _word_list(transcript)
            unsure = set(_word_list(_input(info, "unsure_words") or ""))
            for c in self.corrections:
                wrong = _word_list(c.wrong)
                if not _contains(heard, wrong):
                    raise ValueError(f"correction {c.wrong!r} is not in the transcript")
                if unsure & set(wrong):
                    raise ValueError(
                        f"correction {c.wrong!r} touches a word the recogniser was unsure of; "
                        "leave unclear words alone"
                    )
        points = _input(info, "point_count")
        if points is not None and len(self.content_points) != int(points):
            raise ValueError(f"give exactly {points} content_points, one per task point")
        return self


OUTPUT_MODELS: dict[str, type[Output]] = {
    "ConnectivityCheck": ConnectivityCheck,
    "Correction": Correction,
    "GrammarExplanation": GrammarExplanation,
    "Translation": Translation,
    "WordExplanation": WordExplanation,
    "SentenceBuilding": SentenceBuilding,
    "ExerciseSet": ExerciseSet,
    "WritingEvaluation": WritingEvaluation,
    "SpeakingFeedback": SpeakingFeedback,
}
