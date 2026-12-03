"""Request and response models for the content catalogue."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from deutschai.modules.content.models import (
    Article,
    BlockKind,
    ErrorCategory,
    ExerciseKind,
    PartOfSpeech,
    QuestionType,
    Skill,
)
from deutschai.platform.types import CefrLevel, ExplanationLanguage, PublicationStatus

Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=80)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10000)]
Position = Annotated[int, Field(ge=1, le=32767)]


def _require_english(value: dict[ExplanationLanguage, str]) -> dict[ExplanationLanguage, str]:
    if ExplanationLanguage.EN not in value:
        raise ValueError("an English ('en') text is required; other languages are optional")
    return value


Translations = Annotated[dict[ExplanationLanguage, LongText], AfterValidator(_require_english)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class PublishableOut(Read):
    id: uuid.UUID
    status: PublicationStatus
    published_at: datetime | None
    submitted_at: datetime | None
    reviewed_by: uuid.UUID | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime


class PublishIn(Strict):
    """A reviewer's note when approving content, for example who checked the German."""

    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


# --- Courses and modules -------------------------------------------------------------------


class CourseCreate(Strict):
    slug: Slug
    title: Title
    description: LongText | None = None
    cefr_level: CefrLevel


class CourseUpdate(Strict):
    slug: Slug | None = None
    title: Title | None = None
    description: LongText | None = None
    cefr_level: CefrLevel | None = None


class CourseOut(PublishableOut):
    slug: str
    title: str
    description: str | None
    cefr_level: CefrLevel


class ModuleCreate(Strict):
    course_id: uuid.UUID
    title: Title
    description: LongText | None = None
    position: Position


class ModuleUpdate(Strict):
    title: Title | None = None
    description: LongText | None = None
    position: Position | None = None


class ModuleOut(PublishableOut):
    course_id: uuid.UUID
    title: str
    description: str | None
    position: int


# --- Lessons and content blocks --------------------------------------------------------------


class LessonCreate(Strict):
    module_id: uuid.UUID
    title: Title
    objective: LongText | None = None
    estimated_minutes: int = Field(default=10, ge=1, le=120)
    position: Position
    grammar_topic_ids: list[uuid.UUID] = Field(default_factory=list, max_length=20)


class LessonUpdate(Strict):
    title: Title | None = None
    objective: LongText | None = None
    estimated_minutes: int | None = Field(default=None, ge=1, le=120)
    position: Position | None = None
    grammar_topic_ids: list[uuid.UUID] | None = Field(default=None, max_length=20)


class LessonOut(PublishableOut):
    module_id: uuid.UUID
    title: str
    objective: str | None
    estimated_minutes: int
    position: int
    grammar_topic_ids: list[uuid.UUID]


class TextBlock(Strict):
    kind: Literal[BlockKind.TEXT] = BlockKind.TEXT
    text: Translations


class ExampleBlock(Strict):
    kind: Literal[BlockKind.EXAMPLE] = BlockKind.EXAMPLE
    german: LongText
    translations: Translations
    note: Translations | None = None


class GrammarNoteBlock(Strict):
    kind: Literal[BlockKind.GRAMMAR_NOTE] = BlockKind.GRAMMAR_NOTE
    grammar_topic_id: uuid.UUID


class VocabularyListBlock(Strict):
    kind: Literal[BlockKind.VOCABULARY_LIST] = BlockKind.VOCABULARY_LIST
    vocabulary_item_ids: list[uuid.UUID] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def _unique(self) -> "VocabularyListBlock":
        if len(set(self.vocabulary_item_ids)) != len(self.vocabulary_item_ids):
            raise ValueError("vocabulary_item_ids must not repeat")
        return self


class ExerciseBlock(Strict):
    kind: Literal[BlockKind.EXERCISE] = BlockKind.EXERCISE
    exercise_id: uuid.UUID


ContentBlock = Annotated[
    TextBlock | ExampleBlock | GrammarNoteBlock | VocabularyListBlock | ExerciseBlock,
    Field(discriminator="kind"),
]


class LessonContentCreate(Strict):
    lesson_id: uuid.UUID
    position: Position
    block: ContentBlock


class LessonContentUpdate(Strict):
    position: Position | None = None
    block: ContentBlock | None = None


class LessonContentOut(Read):
    id: uuid.UUID
    lesson_id: uuid.UUID
    position: int
    kind: BlockKind
    body: dict[str, Any]
    created_at: datetime
    updated_at: datetime


def block_to_columns(block: BaseModel) -> dict[str, Any]:
    data = block.model_dump(mode="json")
    kind = data.pop("kind")
    return {"kind": kind, "body": data}


# --- Grammar topics and vocabulary -----------------------------------------------------------


class GrammarExample(Strict):
    german: LongText
    translations: Translations
    note: Translations | None = None


class GrammarTopicCreate(Strict):
    slug: Slug
    title: Title
    cefr_level: CefrLevel
    summary: Translations
    explanation: Translations
    examples: list[GrammarExample] = Field(default_factory=list, max_length=30)


class GrammarTopicUpdate(Strict):
    slug: Slug | None = None
    title: Title | None = None
    cefr_level: CefrLevel | None = None
    summary: Translations | None = None
    explanation: Translations | None = None
    examples: list[GrammarExample] | None = Field(default=None, max_length=30)


class GrammarTopicOut(PublishableOut):
    slug: str
    title: str
    cefr_level: CefrLevel
    summary: dict[str, str]
    explanation: dict[str, str]
    examples: list[dict[str, Any]]


Word = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class VocabularyFields(Strict):
    @model_validator(mode="after")
    def _article_only_for_nouns(self) -> "VocabularyFields":
        article = getattr(self, "article", None)
        pos = getattr(self, "part_of_speech", None)
        if article is not None and pos is not None and pos is not PartOfSpeech.NOUN:
            raise ValueError("only nouns have an article")
        return self


class VocabularyCreate(VocabularyFields):
    lemma: Word
    article: Article | None = None
    plural: Word | None = None
    part_of_speech: PartOfSpeech
    cefr_level: CefrLevel
    translations: Translations
    example_de: LongText | None = None
    example_translations: dict[ExplanationLanguage, LongText] = Field(default_factory=dict)


class VocabularyUpdate(VocabularyFields):
    lemma: Word | None = None
    article: Article | None = None
    plural: Word | None = None
    part_of_speech: PartOfSpeech | None = None
    cefr_level: CefrLevel | None = None
    translations: Translations | None = None
    example_de: LongText | None = None
    example_translations: dict[ExplanationLanguage, LongText] | None = None


class VocabularyOut(PublishableOut):
    lemma: str
    article: Article | None
    plural: str | None
    part_of_speech: PartOfSpeech
    cefr_level: CefrLevel
    translations: dict[str, str]
    example_de: str | None
    example_translations: dict[str, str]


# --- Exercises and questions -----------------------------------------------------------------


class ExerciseCreate(Strict):
    lesson_id: uuid.UUID | None = None
    position: Position | None = None
    grammar_topic_id: uuid.UUID | None = None
    title: Title
    kind: ExerciseKind
    skill: Skill
    cefr_level: CefrLevel
    instructions: Translations
    pass_mark_percent: int = Field(default=70, ge=0, le=100)

    @model_validator(mode="after")
    def _position_with_lesson(self) -> "ExerciseCreate":
        if (self.lesson_id is None) != (self.position is None):
            raise ValueError("lesson_id and position must be given together")
        return self


class ExerciseUpdate(Strict):
    grammar_topic_id: uuid.UUID | None = None
    title: Title | None = None
    skill: Skill | None = None
    cefr_level: CefrLevel | None = None
    instructions: Translations | None = None
    pass_mark_percent: int | None = Field(default=None, ge=0, le=100)
    position: Position | None = None


class ExerciseOut(PublishableOut):
    lesson_id: uuid.UUID | None
    position: int | None
    grammar_topic_id: uuid.UUID | None
    title: str
    kind: ExerciseKind
    skill: Skill
    cefr_level: CefrLevel
    instructions: dict[str, str]
    pass_mark_percent: int


OptionId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]{1,8}$")]
Answer = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
GAP_MARKER = "___"


class ChoiceOption(Strict):
    id: OptionId
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


def _unique_option_ids(options: list[ChoiceOption]) -> set[str]:
    ids = [o.id for o in options]
    if len(set(ids)) != len(ids):
        raise ValueError("option ids must be unique")
    return set(ids)


class SingleChoiceSpec(Strict):
    type: Literal[QuestionType.SINGLE_CHOICE]
    options: list[ChoiceOption] = Field(min_length=2, max_length=8)
    correct_option_id: OptionId

    @model_validator(mode="after")
    def _check(self) -> "SingleChoiceSpec":
        if self.correct_option_id not in _unique_option_ids(self.options):
            raise ValueError("correct_option_id must be one of the options")
        return self


class MultipleChoiceSpec(Strict):
    type: Literal[QuestionType.MULTIPLE_CHOICE]
    options: list[ChoiceOption] = Field(min_length=2, max_length=8)
    correct_option_ids: list[OptionId] = Field(min_length=1, max_length=8)

    @model_validator(mode="after")
    def _check(self) -> "MultipleChoiceSpec":
        ids = _unique_option_ids(self.options)
        if len(set(self.correct_option_ids)) != len(self.correct_option_ids):
            raise ValueError("correct_option_ids must not repeat")
        if not set(self.correct_option_ids) <= ids:
            raise ValueError("every correct option must be one of the options")
        return self


class GapFillSpec(Strict):
    type: Literal[QuestionType.GAP_FILL]
    text: Annotated[str, StringConstraints(min_length=3, max_length=2000)]
    accepted: list[list[Answer]] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def _check(self) -> "GapFillSpec":
        gaps = self.text.count(GAP_MARKER)
        if gaps == 0:
            raise ValueError(f"text must contain at least one gap marked {GAP_MARKER}")
        if gaps != len(self.accepted):
            raise ValueError(f"text has {gaps} gap(s) but {len(self.accepted)} answer lists")
        if any(not variants for variants in self.accepted):
            raise ValueError("each gap needs at least one accepted answer")
        return self


class WordOrderSpec(Strict):
    type: Literal[QuestionType.WORD_ORDER]
    tokens: list[Answer] = Field(min_length=2, max_length=20)
    accepted_orders: list[list[Answer]] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def _check(self) -> "WordOrderSpec":
        tokens = sorted(t.casefold() for t in self.tokens)
        for order in self.accepted_orders:
            if sorted(t.casefold() for t in order) != tokens:
                raise ValueError("each accepted order must use exactly the given tokens")
        return self


class FreeTextSpec(Strict):
    type: Literal[QuestionType.FREE_TEXT]
    min_words: int | None = Field(default=None, ge=1, le=1000)
    max_words: int | None = Field(default=None, ge=1, le=1000)

    @model_validator(mode="after")
    def _check(self) -> "FreeTextSpec":
        if self.min_words and self.max_words and self.min_words > self.max_words:
            raise ValueError("min_words cannot exceed max_words")
        return self


QuestionSpec = Annotated[
    SingleChoiceSpec | MultipleChoiceSpec | GapFillSpec | WordOrderSpec | FreeTextSpec,
    Field(discriminator="type"),
]


def spec_to_columns(spec: BaseModel) -> dict[str, Any]:
    """Split a question spec into the learner-visible ``payload`` and the hidden ``answer``."""
    data = spec.model_dump(mode="json")
    qtype = QuestionType(data.pop("type"))
    match qtype:
        case QuestionType.SINGLE_CHOICE:
            answer = {"correct_option_id": data.pop("correct_option_id")}
        case QuestionType.MULTIPLE_CHOICE:
            answer = {"correct_option_ids": data.pop("correct_option_ids")}
        case QuestionType.GAP_FILL:
            answer = {"accepted": data.pop("accepted")}
            data["gap_count"] = len(answer["accepted"])
        case QuestionType.WORD_ORDER:
            answer = {"accepted_orders": data.pop("accepted_orders")}
        case QuestionType.FREE_TEXT:
            return {"type": qtype, "payload": data, "answer": None}
    return {"type": qtype, "payload": data, "answer": answer}


def columns_to_spec(
    qtype: QuestionType, payload: dict[str, Any], answer: dict[str, Any] | None
) -> dict[str, Any]:
    data = {k: v for k, v in payload.items() if k != "gap_count"}
    return {"type": qtype.value, **data, **(answer or {})}


class QuestionCreate(Strict):
    exercise_id: uuid.UUID
    position: Position
    prompt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    points: int = Field(default=1, ge=1, le=100)
    explanation: Translations | None = None
    error_category: ErrorCategory | None = None
    grammar_topic_id: uuid.UUID | None = None
    vocabulary_item_id: uuid.UUID | None = None
    spec: QuestionSpec


class QuestionUpdate(Strict):
    position: Position | None = None
    prompt: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
        | None
    ) = None
    points: int | None = Field(default=None, ge=1, le=100)
    explanation: Translations | None = None
    error_category: ErrorCategory | None = None
    grammar_topic_id: uuid.UUID | None = None
    vocabulary_item_id: uuid.UUID | None = None
    spec: QuestionSpec | None = None


class QuestionOut(Read):
    """Staff view, including the correct answer."""

    id: uuid.UUID
    exercise_id: uuid.UUID
    position: int
    type: QuestionType
    prompt: str
    points: int
    explanation: dict[str, str]
    error_category: ErrorCategory | None
    grammar_topic_id: uuid.UUID | None
    vocabulary_item_id: uuid.UUID | None
    spec: dict[str, Any]
    created_at: datetime
    updated_at: datetime


# --- Learner (published) views ---------------------------------------------------------------


class CourseSummary(Read):
    id: uuid.UUID
    slug: str
    title: str
    description: str | None
    cefr_level: CefrLevel


class LessonSummary(Read):
    id: uuid.UUID
    title: str
    objective: str | None
    estimated_minutes: int
    position: int


class ModuleWithLessons(Read):
    id: uuid.UUID
    title: str
    description: str | None
    position: int
    lessons: list[LessonSummary]


class CourseDetail(CourseSummary):
    modules: list[ModuleWithLessons]


class ExerciseSummary(Read):
    id: uuid.UUID
    title: str
    kind: ExerciseKind
    skill: Skill
    cefr_level: CefrLevel
    position: int | None


class LessonBlock(Read):
    id: uuid.UUID
    position: int
    kind: BlockKind
    body: dict[str, Any]


class GrammarTopicSummary(Read):
    id: uuid.UUID
    slug: str
    title: str
    cefr_level: CefrLevel
    summary: dict[str, str]


class GrammarTopicPublic(GrammarTopicSummary):
    explanation: dict[str, str]
    examples: list[dict[str, Any]]


class LessonRef(Read):
    id: uuid.UUID
    title: str


class GrammarTopicDetail(GrammarTopicPublic):
    """A Grammar Academy page: the explanation, practice drills and the lessons that teach it."""

    exercises: list[ExerciseSummary]
    lessons: list[LessonRef]


class VocabularyPublic(Read):
    id: uuid.UUID
    lemma: str
    article: Article | None
    plural: str | None
    part_of_speech: PartOfSpeech
    cefr_level: CefrLevel
    translations: dict[str, str]
    example_de: str | None
    example_translations: dict[str, str]


class LessonDetail(Read):
    """Everything the lesson player needs in one response."""

    id: uuid.UUID
    module_id: uuid.UUID
    module_title: str
    course_id: uuid.UUID
    course_title: str
    cefr_level: CefrLevel
    title: str
    objective: str | None
    estimated_minutes: int
    position: int
    grammar_topic_ids: list[uuid.UUID]
    contents: list[LessonBlock]
    exercises: list[ExerciseSummary]
    # Words and grammar referenced by the blocks, resolved so the player needs no extra calls.
    vocabulary: list[VocabularyPublic]
    grammar_topics: list[GrammarTopicPublic]
    previous_lesson_id: uuid.UUID | None
    next_lesson_id: uuid.UUID | None


class QuestionPublic(Read):
    """Learner view: never includes the answer."""

    id: uuid.UUID
    position: int
    type: QuestionType
    prompt: str
    points: int
    payload: dict[str, Any]


class ExercisePublic(Read):
    id: uuid.UUID
    lesson_id: uuid.UUID | None
    grammar_topic_id: uuid.UUID | None
    title: str
    kind: ExerciseKind
    skill: Skill
    cefr_level: CefrLevel
    instructions: dict[str, str]
    pass_mark_percent: int
    questions: list[QuestionPublic]
