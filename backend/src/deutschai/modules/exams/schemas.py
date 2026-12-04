import uuid
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from deutschai.platform.types import CefrLevel

# Shown on every exam screen and report (PRD EXM-FR-12, X-NFR-14).
NON_AFFILIATION = (
    "DeutschAI is independent. It is not affiliated with the Goethe-Institut, telc gGmbH, ÖSD "
    "or the TestDaF-Institut, issues no certificates and cannot guarantee a pass. Exam names "
    "only describe which format a practice paper follows."
)
# Every score until the calibration rule is met (PRD EXM-FR-11).
PRACTICE_ESTIMATE = (
    "Practice estimate: from DeutschAI's own papers and scoring. It is not an exam result or a "
    "prediction of one, and has not been checked against real exam results."
)
READINESS_ESTIMATE = (
    "Readiness estimate: DeutschAI's mock scores for this module have matched learners' real "
    "results closely enough (at least 200 results, rank correlation 0.7 or more). It is still "
    "an estimate, with the range shown."
)
VOICE_NOTE = (
    "The listening texts in this paper are read by computer-generated voices, not recorded by "
    "people. Real exam recordings sound different."
)
SPEAKING_NOTE = (
    "Speaking practice score: the share of each task's points the AI heard you cover. It does "
    "not judge pronunciation, grammar or fluency the way an examiner does; book a mock oral "
    "with a human examiner for that."
)
WRITING_NOTE = (
    "Writing is scored by AI on DeutschAI's own exam-style rubric, which no examiner has "
    "validated yet. Your full feedback is under Writing."
)
REPEAT_NOTE = (
    "You have taken this paper as a mock before, so you have seen its items: this result is "
    "not counted in your readiness."
)
UNSCORED_CRITERIA_NOTE = (
    "Some criteria of this module (for example pronunciation) are not scored by DeutschAI and "
    "are left out of the percentage."
)

Key = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{1,40}$")]


class _Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- blueprints ---------------------------------------------------------------------------


class BlueprintPartOut(_Out):
    key: str
    title: str
    task: str
    description: str
    items: int
    points: float
    max_points: float
    plays: int | None
    preparation_minutes: int | None


class BlueprintModuleOut(_Out):
    key: str
    title: str
    skill: str
    reported_max: float
    minutes: int  # of the block it is in
    block: str
    parts: list[BlueprintPartOut]
    unscored_criteria: list[str]


class BlueprintBlockOut(_Out):
    key: str
    title: str
    minutes: int
    modules: list[str]


class BlueprintPassRuleOut(_Out):
    title: str
    modules: list[str]
    min_percent: int


class BlueprintVerificationOut(_Out):
    checked_on: str
    sources: list[str]
    confirmed: list[str]
    to_confirm: list[str]
    signed_off: bool


class BlueprintOut(_Out):
    id: str
    key: str
    certifier: str
    level: CefrLevel
    exam_name: str
    short_name: str
    official_url: str
    modular: bool
    speaking_format: str
    total_minutes: int
    blocks: list[BlueprintBlockOut]
    modules: list[BlueprintModuleOut]
    pass_rules: list[BlueprintPassRuleOut]
    verification: BlueprintVerificationOut
    papers: int  # published practice papers in this format
    note: str = NON_AFFILIATION


# --- plan ---------------------------------------------------------------------------------


class ExamPlanIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    blueprint_id: Key
    exam_date: date | None = None
    focus_modules: list[Key] = Field(default_factory=list, max_length=6)


Phase = Literal["preparing", "sprint", "final_days", "after_exam"]


class ExamPlanOut(BaseModel):
    blueprint_id: str | None  # None: no plan yet
    short_name: str | None
    exam_date: date | None
    focus_modules: list[str]
    days_left: int | None
    # sprint: the last 28 days; final_days: the last 2 (PRD EXM-FR-07).
    phase: Phase | None
    # From the profile's exam and target level, when there is no plan yet.
    suggested_blueprint_id: str | None


# --- papers -------------------------------------------------------------------------------


class ExamPaperSummary(BaseModel):
    id: uuid.UUID
    title: str
    blueprint_id: str
    short_name: str
    cefr_level: CefrLevel
    synthetic_voices: bool
    mocks_taken: int  # completed mocks of this paper by this learner
    practised_parts: list[str]  # "module.part" keys practised at least once


# --- attempts -----------------------------------------------------------------------------


class ExamAttemptCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paper_id: uuid.UUID
    mode: Literal["mock", "practice"]
    # Mock: the modules to include (default all; a re-sit names its focus modules).
    modules: list[Key] | None = Field(default=None, max_length=6)
    # Practice: the one part to practise.
    module_key: Key | None = None
    part_key: Key | None = None


class PaperOptionOut(BaseModel):
    id: str
    text: str
    text_id: str | None


class PaperTextOut(BaseModel):
    id: str
    title: str | None
    body: str


class ExamAudioOut(BaseModel):
    id: str
    url: str | None  # signed; only while it may be played
    url_expires_at: datetime | None
    plays_allowed: int | None  # None: unlimited (practice)
    plays_used: int
    duration_ms: int | None
    speakers: list[str]
    synthetic: bool
    transcript: str | None  # after the block is submitted, or in practice once checked


class PaperItemOut(BaseModel):
    id: str
    prompt: str
    text_id: str | None
    audio_id: str | None
    options: list[PaperOptionOut] | None
    response: dict[str, Any] | None  # the saved answer
    # After submission:
    correct: bool | None
    answer: str | None  # the right option's id, or an accepted answer
    explanation: str | None


class ExamWritingTaskOut(BaseModel):
    id: str
    title: str
    text_type: str
    prompt_de: str
    instructions: str
    content_points: list[str]
    min_words: int
    max_words: int
    text: str | None  # the saved text


class ExamSpeakingTaskOut(BaseModel):
    id: str
    title: str
    prompt_de: str
    instructions: str
    content_points: list[str]
    prep_seconds: int
    max_seconds: int
    transcript: str | None  # once recorded
    speech_attempt_id: uuid.UUID | None


class ExamPartScoreOut(BaseModel):
    points: float
    max: float
    status: str
    detail: str | None
    source_id: uuid.UUID | None = None  # the writing submission or speech attempt


class PaperPartOut(BaseModel):
    key: str
    title: str
    task: str
    description: str
    instructions: str | None  # None until the block starts
    instructions_en: str | None
    texts: list[PaperTextOut]
    audio: list[ExamAudioOut]
    items: list[PaperItemOut]
    writing: ExamWritingTaskOut | None
    speaking: ExamSpeakingTaskOut | None
    score: ExamPartScoreOut | None


class PaperModuleOut(BaseModel):
    key: str
    title: str
    skill: str
    parts: list[PaperPartOut]


class ExamBlockOut(BaseModel):
    key: str
    title: str
    minutes: int | None  # None in practice (untimed)
    status: Literal["not_started", "in_progress", "submitted"]
    started_at: datetime | None
    deadline_at: datetime | None
    submitted_at: datetime | None
    modules: list[PaperModuleOut]


class ExamModuleResultOut(BaseModel):
    title: str
    points: float
    max: float
    percent: int
    complete: bool
    parts: dict[str, ExamPartScoreOut]


class ExamRuleResultOut(BaseModel):
    title: str
    modules: list[str]
    percent: int
    min_percent: int
    passed: bool


class ExamResultOut(BaseModel):
    modules: dict[str, ExamModuleResultOut]
    pass_rules: list[ExamRuleResultOut]
    label: Literal["practice_estimate", "readiness_estimate"]
    counts_for_readiness: bool
    notes: list[str]


class ExamAttemptOut(BaseModel):
    id: uuid.UUID
    mode: Literal["mock", "practice"]
    status: Literal["in_progress", "completed", "abandoned"]
    paper_id: uuid.UUID
    paper_title: str
    blueprint_id: str
    short_name: str
    modules: list[str]
    part_key: str | None
    created_at: datetime
    completed_at: datetime | None
    server_now: datetime  # for the countdown: deadline minus this, not the device clock
    blocks: list[ExamBlockOut]
    result: ExamResultOut | None
    notes: list[str]


class ExamAttemptSummary(BaseModel):
    id: uuid.UUID
    mode: Literal["mock", "practice"]
    status: str
    paper_title: str
    short_name: str
    modules: list[str]
    part_key: str | None
    created_at: datetime
    completed_at: datetime | None
    percent: int | None  # overall, when completed and scored


class ExamAnswersIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    answers: dict[Key, dict[str, Any]] = Field(default_factory=dict, max_length=60)
    texts: dict[Key, Annotated[str, StringConstraints(max_length=6000)]] = Field(
        default_factory=dict, max_length=6
    )


class ExamPlayIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    audio_id: Key


class ExamPlayOut(BaseModel):
    audio_id: str
    plays_used: int
    plays_left: int | None
    url: str
    url_expires_at: datetime


# --- readiness ----------------------------------------------------------------------------


class ReadinessMockPoint(BaseModel):
    attempt_id: uuid.UUID
    completed_at: datetime
    percent: int


class ReadinessPracticeLink(BaseModel):
    paper_id: uuid.UUID
    module_key: str
    part_key: str


class ReadinessGapOut(BaseModel):
    module_key: str
    part_key: str
    title: str  # "Hören Teil 2"
    percent: int
    practice: ReadinessPracticeLink | None


class ExamModuleReadinessOut(BaseModel):
    key: str
    title: str
    target_percent: int
    latest_percent: int | None
    trend: int | None  # change since the mock before
    status: Literal["no_evidence", "not_ready", "getting_close", "practice_ready"]
    mocks: list[ReadinessMockPoint]
    gaps: list[ReadinessGapOut]
    label: Literal["practice_estimate", "readiness_estimate"]
    band_percent: float | None


class ExamReadinessOut(BaseModel):
    plan: ExamPlanOut
    modules: list[ExamModuleReadinessOut]
    notes: list[str]


# --- reported results (PRD EXM-FR-09) -----------------------------------------------------

RESULT_CONSENT_VERSION = 1
RESULT_CONSENT = (
    "I agree that DeutschAI stores this result apart from my practice data and uses it only, "
    "together with other learners' results, to check how well its practice scores match real "
    "exam results. I can delete it at any time."
)


class ReportedModuleIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    passed: bool
    points: float | None = Field(default=None, ge=0, le=300)
    max: float | None = Field(default=None, gt=0, le=300)


class ResultReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    blueprint_id: Key
    exam_date: date
    modules: dict[Key, ReportedModuleIn] = Field(min_length=1, max_length=6)
    consent: Literal[True]


class ReportedResultOut(_Out):
    id: uuid.UUID
    blueprint_id: str
    exam_date: date
    modules: dict[str, Any]
    verification: str
    created_at: datetime


# --- human checkpoints (PRD EXM-FR-08) ----------------------------------------------------


class CheckpointIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    blueprint_id: Key
    availability: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)
    ]
    time_zone: Annotated[
        str, StringConstraints(pattern=r"^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$", max_length=60)
    ]


class CheckpointScore(BaseModel):
    part_key: str
    title: str
    points: float
    max: float


class CheckpointOut(BaseModel):
    id: uuid.UUID
    blueprint_id: str
    short_name: str
    status: Literal["requested", "scheduled", "completed", "cancelled"]
    availability: str
    time_zone: str
    scheduled_at: datetime | None
    meeting_url: str | None
    scores: list[CheckpointScore]
    total_percent: int | None
    report: str | None
    completed_at: datetime | None
    created_at: datetime
    note: str = NON_AFFILIATION


class CheckpointAdminOut(CheckpointOut):
    user_id: uuid.UUID
    learner_name: str | None
    examiner_id: uuid.UUID | None
    staff_note: str | None


class CheckpointScheduleIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scheduled_at: datetime
    meeting_url: Annotated[str, StringConstraints(pattern=r"^https://", max_length=500)]
    staff_note: Annotated[str, StringConstraints(max_length=2000)] | None = None


class CheckpointReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scores: dict[Key, float] = Field(min_length=1, max_length=8)
    report: Annotated[str, StringConstraints(strip_whitespace=True, min_length=20, max_length=6000)]


class ResultVerifyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    verification: Literal["verified", "rejected"]
    staff_note: Annotated[str, StringConstraints(max_length=2000)] | None = None


class ReportedResultAdminOut(ReportedResultOut):
    user_id: uuid.UUID
    staff_note: str | None
    verified_at: datetime | None


class CalibrationOut(_Out):
    blueprint_id: str
    module_key: str
    matched: int
    rho: float | None
    status: str
    band_percent: float | None
    created_at: datetime
