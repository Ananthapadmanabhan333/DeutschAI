import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from deutschai.modules.ai.outputs import SpeakingFeedback
from deutschai.platform.types import CefrLevel

# Raise when the consent text below changes: learners are asked again.
CONSENT_VERSION = 1
CONSENT_TEXT = [
    "To practise speaking, DeutschAI processes your voice: each recording is turned into text "
    "on DeutschAI's own server. It is not sent to an AI company for that.",
    "The text of what you said may be sent to the AI tutor's provider for feedback, like a "
    "typed answer, without your name or email address.",
    "Recordings are kept only if you allow it, so you can replay them. They are stored "
    "privately and deleted automatically after {days} days. You can delete any recording, or "
    "all of them, at any time.",
    "You can withdraw this consent in the speaking settings. Kept recordings are then deleted.",
]
PRACTICE_NOTE = (
    "Clarity is how much of the sentence the speech recogniser understood: a practice "
    "estimate, not a pronunciation grade, and not checked by a teacher."
)
FeedbackStatus = Literal["ready", "not_requested", "unavailable", "skipped"]


class ConsentIn(BaseModel):
    processing: bool
    keep_recordings: bool = False


class ConsentOut(BaseModel):
    processing: bool
    keep_recordings: bool
    version: int | None  # the version agreed to; None if never asked
    current_version: int
    retention_days: int
    text: list[str]
    updated_at: datetime | None


class SentenceSetOut(BaseModel):
    id: str
    kind: Literal["pronunciation", "repeat"]
    level: CefrLevel
    title: str
    focus: str
    sentences: list[str]
    reviewed: bool


class SpeakingTaskOut(BaseModel):
    id: str
    level: CefrLevel
    title: str
    prompt_de: str
    instructions: str
    content_points: list[str]
    prep_seconds: int
    max_seconds: int
    min_words: int
    reviewed: bool


class WordResultOut(BaseModel):
    word: str
    status: Literal["clear", "unsure", "different", "missing"]
    heard: str | None
    probability: float | None


class FluencyOut(BaseModel):
    words: int
    speaking_seconds: float
    words_per_minute: int | None
    pauses: int
    longest_pause_seconds: float


class SpeechAttemptOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    kind: Literal["pronunciation", "repeat", "task", "shadowing"]
    item_id: str
    title: str
    level: CefrLevel
    target_text: str | None
    transcript: str
    outcome: Literal["scored", "repeat", "no_speech"]
    hint: str | None
    clarity_percent: int | None
    words: list[WordResultOut] | None  # sentences: each target word and how it was heard
    extra_words: list[str]
    unsure_words: list[str]  # free answers: words the recogniser was unsure of
    fluency: FluencyOut
    feedback: SpeakingFeedback | None
    feedback_status: FeedbackStatus
    note: str
    stt_model: str
    feedback_model: str | None
    has_recording: bool
    recording_expires_at: datetime | None


class SpeechAttemptSummary(BaseModel):
    id: uuid.UUID
    created_at: datetime
    kind: Literal["pronunciation", "repeat", "task", "shadowing"]
    item_id: str
    title: str
    level: CefrLevel
    outcome: Literal["scored", "repeat", "no_speech"]
    clarity_percent: int | None
    words_per_minute: int | None
    has_recording: bool


class TranscriptionOut(BaseModel):
    """A voice turn for the role play: shown to the learner to confirm before it is sent."""

    transcript: str
    marked: str
    unsure_words: list[str]
    outcome: Literal["scored", "repeat", "no_speech"]
    hint: str | None
    duration_seconds: float


class WeekOut(BaseModel):
    week_start: date
    attempts: int
    clarity_avg: int | None
    words_per_minute_avg: int | None


class WordCount(BaseModel):
    word: str
    count: int


class SetProgress(BaseModel):
    set_id: str
    title: str
    attempts: int
    best_clarity: int | None


class SpeechProgressOut(BaseModel):
    attempts: int
    scored: int
    clarity_avg: int | None
    words_per_minute_avg: int | None
    weeks: list[WeekOut]
    hardest_words: list[WordCount]
    sets: list[SetProgress]
    seconds_today: int
    daily_limit_seconds: int
    note: str


class SpeakIn(BaseModel):
    text: str = Field(min_length=1, max_length=400)
