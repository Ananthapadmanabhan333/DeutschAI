import uuid
from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from deutschai.modules.content.public import QuestionPublic
from deutschai.modules.insights.models import Arm
from deutschai.platform.types import CefrLevel


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class MasteryOut(BaseModel):
    """How well a learner knows a grammar topic or an error category, from scored answers."""

    key: str  # topic ID or category
    title: str
    href: str | None
    answers: int
    correct: int
    estimate_percent: int | None = Field(description="None while there is not enough evidence")
    confidence: Literal["low", "medium", "high"]
    status: Literal["not_enough_evidence", "needs_work", "developing", "secure"]
    trend_points: int | None = Field(
        description="Change in percentage points over the last 14 days, if measurable"
    )
    last_practised: datetime
    recent: list[bool] = Field(description="Latest answers, newest first")
    explanation: str


class Accuracy(BaseModel):
    correct: int
    answers: int
    percent: int | None


class WeakWordOut(BaseModel):
    vocabulary_item_id: uuid.UUID
    lemma: str
    article: str | None
    translation: str | None
    status: Literal["new", "weak", "learning", "strong"]
    reason: str
    due_at: datetime


class WordSummary(BaseModel):
    counts: dict[str, int]
    weak: list[WeakWordOut]


class AiObservations(BaseModel):
    """Error categories the AI tutor noticed. Not checked by anyone, so they never change the
    learner model; shown so the learner can decide whether to practise them."""

    since: datetime
    categories: dict[str, int]
    note: str


class ForecastOut(BaseModel):
    status: Literal["done", "not_enough_activity", "forecast"]
    target_level: CefrLevel
    remaining_lessons: int
    lessons_per_week: float | None
    expected_date: date | None
    earliest_date: date | None
    latest_date: date | None
    exam_date: date | None
    on_track_for_exam: bool | None
    needed_per_week: float | None
    explanation: str
    levels_without_lessons: list[CefrLevel]


class Goals(BaseModel):
    current_level: CefrLevel | None
    target_level: CefrLevel | None
    target_exam: str | None
    exam_date: date | None
    daily_goal_minutes: int


class Activity(BaseModel):
    streak_days: int
    lessons_completed: int
    reviews_due_now: int
    practice_sessions_completed: int


class ExamModuleOut(BaseModel):
    key: str
    title: str
    status: Literal["no_evidence", "not_ready", "getting_close", "practice_ready"]
    latest_percent: int | None
    target_percent: int
    label: Literal["practice_estimate", "readiness_estimate"]


class ExamSummary(BaseModel):
    """Exam readiness from mock exams (docs/EXAMS.md): practice estimates, not predictions."""

    short_name: str
    phase: Literal["preparing", "sprint", "final_days", "after_exam"] | None
    days_left: int | None
    modules: list[ExamModuleOut]
    note: str


class LearnerInsights(BaseModel):
    """The learner model: what DeutschAI knows about this learner, and from what."""

    generated_at: datetime
    goals: Goals
    activity: Activity
    accuracy_last_30_days: Accuracy
    accuracy_previous_30_days: Accuracy
    topics: list[MasteryOut]
    categories: list[MasteryOut]
    # By skill (listening, reading, grammar, ...), from the exercises' skill (phase 12).
    skills: list[MasteryOut] = Field(default_factory=list)
    unresolved_mistakes: dict[str, int]
    words: WordSummary
    forecast: ForecastOut
    ai_observations: AiObservations
    # The exam the learner prepares for and its readiness per module (phase 13).
    exam: ExamSummary | None = None
    practice_personalised: bool = Field(
        description="False for learners in the general arm of the practice experiment"
    )
    evidence_note: str


class RecommendationOut(BaseModel):
    kind: str
    title: str
    reason: str
    evidence: list[str]
    href: str
    basis: Literal["checked_results", "your_goals", "ai_observation"]
    action: dict[str, str]


# --- practice --------------------------------------------------------------------------------


class PracticeCreate(Strict):
    topic_id: uuid.UUID | None = None  # practise one grammar topic


class PracticeItemOut(BaseModel):
    id: uuid.UUID
    position: int
    reason: str
    question: QuestionPublic
    answered: bool
    is_correct: bool | None
    response: dict[str, Any] | None
    correct_answer: dict[str, Any] | None = Field(description="Shown once answered")
    explanation: dict[str, str] | None = Field(description="Shown once answered")


class PracticeSessionOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    completed_at: datetime | None
    personalised: bool
    focus_topic: str | None
    item_count: int
    correct_count: int
    items: list[PracticeItemOut]


class PracticeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    created_at: datetime
    completed_at: datetime | None
    item_count: int
    correct_count: int


class PracticeAnswerIn(Strict):
    response: dict[str, Any]


# --- experiment (staff) ------------------------------------------------------------------------


class ArmResult(BaseModel):
    arm: Arm
    assigned: int
    with_outcome: int
    mean_outcome: float | None


class ExperimentReport(BaseModel):
    experiment: str
    enabled: bool
    design: str
    arms: list[ArmResult]
    difference: float | None
    ci_low: float | None
    ci_high: float | None
    p_value: float | None
    conclusion: str
