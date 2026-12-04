import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

from deutschai.modules.ai.outputs import ContentPoint, PracticeItem, WritingError
from deutschai.platform.types import CefrLevel

PRACTICE_NOTE = (
    "A practice score on DeutschAI's own rubric, given by AI. It is not an official exam "
    "result and does not predict one."
)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RubricSummary(BaseModel):
    id: str
    version: int
    title: str
    basis: str
    validated: bool
    max_points: int


class CriterionOut(BaseModel):
    id: str
    name: str
    max: int
    bands: dict[int, str]
    assesses: list[str]


class RubricOut(RubricSummary):
    exam: str | None
    criteria: list[CriterionOut]


class WritingTaskOut(BaseModel):
    id: str
    exam: Literal["general", "goethe", "telc", "testdaf", "osd"]
    level: CefrLevel
    text_type: str
    tone: str  # the register: formal, informal or neutral
    title: str
    instructions: str
    prompt_de: str
    content_points: list[str]
    min_words: int
    max_words: int
    minutes: int
    rubric: RubricSummary
    reviewed: bool


class SubmissionCreate(Strict):
    task_id: Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{2,80}$")]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=6000)]
    # Free writing only: the kind of text.
    text_type: Literal["informal_email", "formal_email", "short_text", "opinion_text"] | None = None
    # A rewrite of an earlier submission on the same task.
    parent_id: uuid.UUID | None = None


class ScoredCriterionOut(BaseModel):
    id: str
    name: str
    score: int
    max: int
    justification: str
    band: str


class Score(BaseModel):
    points: int
    max_points: int
    percent: int
    note: str
    # The text didn't address the task: it scores 0 whatever its language (the rubric's task
    # gate); the criterion scores are still shown as feedback.
    off_task: bool


class Length(BaseModel):
    words: int
    min_words: int
    max_words: int
    within: bool


class SubmissionSummary(BaseModel):
    id: uuid.UUID
    task_id: str
    title: str
    exam: str
    level: str
    created_at: datetime
    points: int
    max_points: int
    parent_id: uuid.UUID | None


class SubmissionOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    parent_id: uuid.UUID | None
    task: WritingTaskOut
    text: str
    length: Length
    score: Score
    criteria: list[ScoredCriterionOut]
    categories: dict[str, int]  # assessment category -> percent of its criteria's points
    content_points: list[ContentPoint]
    errors: list[WritingError]
    corrected_text: str
    improved_text: str
    strengths: list[str]
    improvements: list[str]
    level_estimate: str
    level_estimate_note: str
    summary: str
    exercises: list[PracticeItem]
    ai_generated: bool
    model: str
    prompt_version: str
    previous_points: int | None  # the earlier version's score, for rewrites
