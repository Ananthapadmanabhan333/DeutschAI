"""Structured output models, by the name tasks.yaml uses.

Write them closed (``extra="forbid"``) with every field required and no defaults, so the same
JSON schema works for OpenAI's strict mode and for Gemini. Answers are validated against these
models; an invalid answer gets one repair attempt, then the next route.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


class Output(BaseModel):
    model_config = ConfigDict(extra="forbid")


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
    def _consistent(self) -> "Correction":
        if self.is_correct and self.errors:
            raise ValueError("a correct sentence has no errors")
        if not self.is_correct and not self.errors:
            raise ValueError("an incorrect sentence needs at least one error")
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
    meanings: list[Short] = Field(min_length=1, max_length=4)
    examples: list[Example] = Field(min_length=1, max_length=3)
    notes: list[Short] = Field(max_length=3)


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


OUTPUT_MODELS: dict[str, type[Output]] = {
    "ConnectivityCheck": ConnectivityCheck,
    "Correction": Correction,
    "GrammarExplanation": GrammarExplanation,
    "Translation": Translation,
    "WordExplanation": WordExplanation,
    "SentenceBuilding": SentenceBuilding,
    "ExerciseSet": ExerciseSet,
    "WritingEvaluation": WritingEvaluation,
}
