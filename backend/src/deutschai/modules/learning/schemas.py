import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from deutschai.modules.content.models import Article, ErrorCategory
from deutschai.modules.content.public import VocabularyPublic
from deutschai.modules.learning.models import (
    AttemptStatus,
    CardKind,
    Client,
    MistakeSource,
    ProgressStatus,
    Rating,
)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class SessionStart(Strict):
    client: Client


class SessionOut(Read):
    id: uuid.UUID
    client: Client
    started_at: datetime
    ended_at: datetime | None
    duration_seconds: int | None


class AttemptStart(Strict):
    session_id: uuid.UUID | None = None


class ResponseIn(Strict):
    question_id: uuid.UUID
    response: dict[str, Any] = Field(
        description="Shape depends on the question type, for example {'option_id': 'b'}"
    )


class AttemptSubmit(Strict):
    responses: list[ResponseIn] = Field(max_length=200)

    @model_validator(mode="after")
    def _unique_questions(self) -> "AttemptSubmit":
        ids = [r.question_id for r in self.responses]
        if len(set(ids)) != len(ids):
            raise ValueError("each question can be answered once per attempt")
        return self


class ResponseOut(BaseModel):
    question_id: uuid.UUID
    response: dict[str, Any] | None
    is_correct: bool | None
    points_awarded: int
    correct_answer: dict[str, Any] | None = Field(
        description="Shown after submission; null for free-text questions"
    )


class AttemptOut(BaseModel):
    id: uuid.UUID
    exercise_id: uuid.UUID
    session_id: uuid.UUID | None
    status: AttemptStatus
    started_at: datetime
    submitted_at: datetime | None
    score_points: int | None
    max_points: int | None
    score_percent: Decimal | None
    passed: bool | None
    pending_review_count: int
    responses: list[ResponseOut]


class ProgressIn(Strict):
    status: ProgressStatus
    progress_percent: int = Field(ge=0, le=100)

    @model_validator(mode="after")
    def _not_completed(self) -> "ProgressIn":
        # Completion is earned by passing the lesson's exercises: POST /v1/lessons/{id}/complete.
        if self.status is ProgressStatus.COMPLETED:
            raise ValueError("complete a lesson with POST /v1/lessons/{lesson_id}/complete")
        return self


class ProgressOut(Read):
    lesson_id: uuid.UUID
    status: ProgressStatus
    progress_percent: int
    started_at: datetime
    completed_at: datetime | None
    last_activity_at: datetime


class MistakeOut(Read):
    id: uuid.UUID
    source: MistakeSource
    category: ErrorCategory
    attempt_id: uuid.UUID | None
    question_id: uuid.UUID | None
    grammar_topic_id: uuid.UUID | None
    vocabulary_item_id: uuid.UUID | None
    learner_text: str | None
    expected_text: str | None
    occurred_at: datetime
    resolved_at: datetime | None


class MistakeSummaryItem(BaseModel):
    category: ErrorCategory
    unresolved: int
    total: int
    # New mistakes in the last 14 days and the 14 days before, for the trend (ANL-FR-03).
    last_14_days: int = 0
    previous_14_days: int = 0


# --- answering one question at a time -----------------------------------------------------


class AnswerResult(BaseModel):
    """Feedback for one answered question. The answer is stored and cannot be changed."""

    question_id: uuid.UUID
    response: dict[str, Any] | None
    is_correct: bool | None
    points_awarded: int
    correct_answer: dict[str, Any] | None
    explanation: dict[str, str]


# --- lesson completion --------------------------------------------------------------------


class LessonCompletion(BaseModel):
    progress: ProgressOut
    review_cards_added: int = Field(description="Words from this lesson added to your reviews")


# --- vocabulary review --------------------------------------------------------------------


class AddCardsIn(Strict):
    vocabulary_item_ids: list[uuid.UUID] = Field(min_length=1, max_length=200)


class AddCardsOut(BaseModel):
    added: int


class CardOut(BaseModel):
    id: uuid.UUID
    kind: CardKind
    due_at: datetime
    interval_minutes: int
    repetitions: int
    lapses: int
    last_reviewed_at: datetime | None
    word: VocabularyPublic


class AnswerCardIn(Strict):
    """Meaning cards are self-rated; article cards send the chosen article and are checked."""

    rating: Rating | None = None
    article: Article | None = None


class CardResult(BaseModel):
    card: CardOut
    rating: Rating
    correct: bool | None = Field(description="Article cards only: whether the article was right")
    correct_article: Article | None


class ReviewStats(BaseModel):
    due_now: int
    due_today: int
    total_cards: int
    new_cards: int
    reviewed_today: int


# --- collections --------------------------------------------------------------------------

CollectionName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]


class CollectionIn(Strict):
    name: CollectionName


class CollectionOut(BaseModel):
    id: uuid.UUID
    name: str
    word_count: int
    created_at: datetime
    updated_at: datetime


class CollectionDetail(CollectionOut):
    words: list[VocabularyPublic]


class CollectionWordsIn(Strict):
    vocabulary_item_ids: list[uuid.UUID] = Field(min_length=1, max_length=200)


# --- learning history ---------------------------------------------------------------------


class HistoryDay(BaseModel):
    date: date
    lessons_completed: int
    exercises_submitted: int
    cards_reviewed: int


class HistoryEvent(BaseModel):
    type: Literal["lesson_completed", "exercise_submitted"]
    at: datetime
    title: str
    lesson_id: uuid.UUID | None = None
    exercise_id: uuid.UUID | None = None
    score_percent: Decimal | None = None
    passed: bool | None = None


class History(BaseModel):
    days: list[HistoryDay] = Field(description="One entry per day with activity, newest first")
    events: list[HistoryEvent]
    streak_days: int = Field(description="Consecutive days up to today with any activity")
    lessons_completed_total: int
    cards_reviewed_total: int
