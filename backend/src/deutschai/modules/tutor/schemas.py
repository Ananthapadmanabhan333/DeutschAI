import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from deutschai.modules.ai.outputs import (
    Correction,
    ExerciseSet,
    GrammarExplanation,
    SentenceBuilding,
    Translation,
    WordExplanation,
)
from deutschai.modules.tutor.models import (
    ConversationMode,
    ConversationStatus,
    MessageKind,
    MessageRole,
)
from deutschai.platform.types import CefrLevel, ExplanationLanguage


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


Text1000 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Text500 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Text200 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text80 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


# --- scenarios and conversations -------------------------------------------------------------


class PhraseOut(BaseModel):
    german: str
    english: str


class ScenarioOut(BaseModel):
    code: str
    title: str
    summary: str
    tutor_role: str
    learner_role: str
    goals: list[str]
    phrases: list[PhraseOut]
    min_level: CefrLevel
    reviewed: bool  # reviewed by a qualified German teacher


class ConversationCreate(Strict):
    mode: ConversationMode
    scenario_code: str | None = None

    @model_validator(mode="after")
    def _scenario(self) -> "ConversationCreate":
        if self.mode is ConversationMode.ROLE_PLAY and not self.scenario_code:
            raise ValueError("a role-play conversation needs a scenario_code")
        if self.mode is ConversationMode.QA and self.scenario_code:
            raise ValueError("only role-play conversations have a scenario")
        return self


class ConversationOut(Read):
    id: uuid.UUID
    mode: ConversationMode
    title: str | None
    scenario_code: str | None
    status: ConversationStatus
    created_at: datetime
    last_message_at: datetime | None


class TeachingContext(BaseModel):
    """What the tutor adapts to, so the learner can see and change it in their profile."""

    level: CefrLevel
    level_is_known: bool
    explanation_language: ExplanationLanguage


# --- messages --------------------------------------------------------------------------------


class VerifiedWord(Read):
    """A reviewed DeutschAI vocabulary entry, shown beside the AI's explanation."""

    id: uuid.UUID
    lemma: str
    article: str | None
    plural: str | None
    part_of_speech: str
    cefr_level: CefrLevel
    translations: dict[str, str]


class WordOut(WordExplanation):
    # Answers stored before explain_word@2 have no recognised or suggestion field.
    recognised: bool = True
    suggestion: str | None = None
    verified: list[VerifiedWord]


class MessageOut(BaseModel):
    """One message. A tool answer carries its structured result in the field named by
    ``kind``; a learner's tool request may carry its ``options`` (for example a direction)."""

    id: uuid.UUID
    conversation_id: uuid.UUID
    role: MessageRole
    kind: MessageKind
    content: str
    created_at: datetime
    reply_to_id: uuid.UUID | None
    ai_generated: bool
    model: str | None
    prompt_version: str | None
    options: dict[str, str] | None = None
    correction: Correction | None = None
    grammar: GrammarExplanation | None = None
    translation: Translation | None = None
    word: WordOut | None = None
    sentences: SentenceBuilding | None = None
    exercises: ExerciseSet | None = None


class ToolResultOut(BaseModel):
    conversation: ConversationOut
    request: MessageOut
    answer: MessageOut


# --- requests --------------------------------------------------------------------------------

Direction = Literal["to_german", "from_german"]


class SendMessageIn(Strict):
    text: Text1000


class ToolIn(Strict):
    conversation_id: uuid.UUID | None = None  # an "Ask the tutor" conversation to add to


class CorrectIn(ToolIn):
    text: Text1000


class GrammarIn(ToolIn):
    question: Text500


class TranslateIn(ToolIn):
    text: Text1000
    direction: Direction


class WordIn(ToolIn):
    word: Text80


class SentenceIn(ToolIn):
    idea: Text500


class ExercisesIn(ToolIn):
    topic: Text200
