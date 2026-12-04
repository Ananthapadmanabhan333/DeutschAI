import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, declared_attr, mapped_column

from deutschai.platform.models import Base, Timestamps, UUIDPrimaryKey, str_enum
from deutschai.platform.types import CefrLevel, PublicationStatus

SCHEMA = "content"
USERS = "identity.users.id"


class BlockKind(StrEnum):
    TEXT = "text"
    EXAMPLE = "example"
    GRAMMAR_NOTE = "grammar_note"
    VOCABULARY_LIST = "vocabulary_list"
    EXERCISE = "exercise"
    AUDIO = "audio"


class PartOfSpeech(StrEnum):
    NOUN = "noun"
    VERB = "verb"
    ADJECTIVE = "adjective"
    ADVERB = "adverb"
    PRONOUN = "pronoun"
    PREPOSITION = "preposition"
    CONJUNCTION = "conjunction"
    ARTICLE = "article"
    NUMERAL = "numeral"
    PHRASE = "phrase"
    OTHER = "other"


class Article(StrEnum):
    DER = "der"
    DIE = "die"
    DAS = "das"


class ExerciseKind(StrEnum):
    DRILL = "drill"
    QUIZ = "quiz"
    UNIT_TEST = "unit_test"


class Skill(StrEnum):
    READING = "reading"
    LISTENING = "listening"
    WRITING = "writing"
    SPEAKING = "speaking"
    GRAMMAR = "grammar"
    VOCABULARY = "vocabulary"


class QuestionType(StrEnum):
    SINGLE_CHOICE = "single_choice"
    MULTIPLE_CHOICE = "multiple_choice"
    GAP_FILL = "gap_fill"
    WORD_ORDER = "word_order"
    FREE_TEXT = "free_text"  # stored and shown back; scoring arrives with the AI pipeline
    DICTATION = "dictation"  # type what you hear


class AudioLicence(StrEnum):
    """Licences an audio recording may be published under (phase 12, docs/LISTENING.md)."""

    CC0 = "cc0"
    PUBLIC_DOMAIN = "public_domain"
    CC_BY_4 = "cc_by_4"
    CC_BY_SA_4 = "cc_by_sa_4"
    # Recorded or commissioned for DeutschAI, with a signed release from the speaker.
    OWNED = "owned"


class AudioPurpose(StrEnum):
    """What a recording is for. Lesson audio is recorded by people (PRD CRS-NFR-02); exam
    listening texts may use computer-generated voices, labelled as such (docs/EXAMS.md)."""

    LESSON = "lesson"
    EXAM = "exam"


class ErrorCategory(StrEnum):
    """Mistake categories used for the learner's error profile (PRD GRM-FR-04)."""

    GENDER = "gender"
    CASE = "case"
    ADJECTIVE_ENDING = "adjective_ending"
    VERB_POSITION = "verb_position"
    CONJUGATION = "conjugation"
    PREPOSITION = "preposition"
    SPELLING = "spelling"
    VOCABULARY = "vocabulary"
    OTHER = "other"


class Publishable(Timestamps):
    """Draft, then submitted for review, then published by a reviewer, then archived.

    ``submitted_at`` marks a draft as ready for review. Publishing records who reviewed it and
    an optional note. Content imported for local development records in ``review_note`` that it
    was published without review (see deutschai.content_import).
    """

    status: Mapped[PublicationStatus] = mapped_column(
        str_enum(PublicationStatus, "status"), default=PublicationStatus.DRAFT, nullable=False
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_note: Mapped[str | None] = mapped_column(Text)

    @declared_attr
    def reviewed_by(cls) -> Mapped[uuid.UUID | None]:  # noqa: N805 (SQLAlchemy declared_attr)
        return mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class Course(UUIDPrimaryKey, Publishable, Base):
    __tablename__ = "courses"
    __table_args__ = (
        CheckConstraint("slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name="slug_format"),
        Index("ix_courses_status_level", "status", "cefr_level"),
        {"schema": SCHEMA},
    )

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class CourseModule(UUIDPrimaryKey, Publishable, Base):
    """A unit within a course (named CourseModule to avoid clashing with Python modules)."""

    __tablename__ = "course_modules"
    __table_args__ = (
        UniqueConstraint("course_id", "position"),
        CheckConstraint("position >= 1", name="position_positive"),
        {"schema": SCHEMA},
    )

    course_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.courses.id", ondelete="RESTRICT"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class Lesson(UUIDPrimaryKey, Publishable, Base):
    __tablename__ = "lessons"
    __table_args__ = (
        UniqueConstraint("module_id", "position"),
        CheckConstraint("position >= 1", name="position_positive"),
        CheckConstraint("estimated_minutes BETWEEN 1 AND 120", name="estimated_minutes_range"),
        {"schema": SCHEMA},
    )

    module_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.course_modules.id", ondelete="RESTRICT"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    objective: Mapped[str | None] = mapped_column(Text)  # the can-do statement
    estimated_minutes: Mapped[int] = mapped_column(SmallInteger, default=10, nullable=False)
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class LessonContent(UUIDPrimaryKey, Timestamps, Base):
    """An ordered content block of a lesson; ``body`` is validated per ``kind`` by the API."""

    __tablename__ = "lesson_contents"
    __table_args__ = (
        UniqueConstraint("lesson_id", "position"),
        CheckConstraint("position >= 1", name="position_positive"),
        CheckConstraint("jsonb_typeof(body) = 'object'", name="body_is_object"),
        {"schema": SCHEMA},
    )

    lesson_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.lessons.id", ondelete="CASCADE"), nullable=False
    )
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    kind: Mapped[BlockKind] = mapped_column(str_enum(BlockKind, "kind"), nullable=False)
    body: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)


class GrammarTopic(UUIDPrimaryKey, Publishable, Base):
    __tablename__ = "grammar_topics"
    __table_args__ = (
        CheckConstraint("slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'", name="slug_format"),
        Index("ix_grammar_topics_status_level", "status", "cefr_level"),
        CheckConstraint("jsonb_typeof(examples) = 'array'", name="examples_is_array"),
        {"schema": SCHEMA},
    )

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    summary: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False)  # by language
    explanation: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False)  # by language
    # [{"german": "...", "translations": {"en": "..."}, "note": {"en": "..."} | null}]
    examples: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class LessonGrammarTopic(Base):
    __tablename__ = "lesson_grammar_topics"
    __table_args__ = (
        Index("ix_lesson_grammar_topics_topic", "grammar_topic_id"),
        {"schema": SCHEMA},
    )

    lesson_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.lessons.id", ondelete="CASCADE"), primary_key=True
    )
    grammar_topic_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.grammar_topics.id", ondelete="RESTRICT"), primary_key=True
    )


class VocabularyItem(UUIDPrimaryKey, Publishable, Base):
    __tablename__ = "vocabulary_items"
    __table_args__ = (
        UniqueConstraint("lemma", "part_of_speech", "article", postgresql_nulls_not_distinct=True),
        CheckConstraint(
            "article IS NULL OR part_of_speech = 'noun'", name="article_only_for_nouns"
        ),
        Index("ix_vocabulary_items_status_level", "status", "cefr_level"),
        Index(
            "ix_vocabulary_items_lemma_trgm",
            "lemma",
            postgresql_using="gin",
            postgresql_ops={"lemma": "extensions.gin_trgm_ops"},
        ),
        {"schema": SCHEMA},
    )

    lemma: Mapped[str] = mapped_column(String(120), nullable=False)
    article: Mapped[Article | None] = mapped_column(str_enum(Article, "article", 3))
    plural: Mapped[str | None] = mapped_column(String(120))
    part_of_speech: Mapped[PartOfSpeech] = mapped_column(
        str_enum(PartOfSpeech, "part_of_speech", 16), nullable=False
    )
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    translations: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False)
    example_de: Mapped[str | None] = mapped_column(Text)
    example_translations: Mapped[dict[str, str]] = mapped_column(
        JSONB, default=dict, nullable=False
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class Exercise(UUIDPrimaryKey, Publishable, Base):
    __tablename__ = "exercises"
    __table_args__ = (
        UniqueConstraint("lesson_id", "position"),
        CheckConstraint("pass_mark_percent BETWEEN 0 AND 100", name="pass_mark_range"),
        CheckConstraint("position IS NULL OR position >= 1", name="position_positive"),
        CheckConstraint("(lesson_id IS NULL) = (position IS NULL)", name="position_only_in_lesson"),
        Index("ix_exercises_grammar_topic", "grammar_topic_id"),
        Index("ix_exercises_status_level", "status", "cefr_level"),
        {"schema": SCHEMA},
    )

    lesson_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.lessons.id", ondelete="RESTRICT")
    )
    grammar_topic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.grammar_topics.id", ondelete="RESTRICT")
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    kind: Mapped[ExerciseKind] = mapped_column(str_enum(ExerciseKind, "kind"), nullable=False)
    skill: Mapped[Skill] = mapped_column(str_enum(Skill, "skill"), nullable=False)
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    instructions: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False)
    pass_mark_percent: Mapped[int] = mapped_column(SmallInteger, default=70, nullable=False)
    position: Mapped[int | None] = mapped_column(SmallInteger)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class Question(UUIDPrimaryKey, Timestamps, Base):
    """``payload`` is shown to learners; ``answer`` never leaves the API before it is answered."""

    __tablename__ = "questions"
    __table_args__ = (
        UniqueConstraint("exercise_id", "position"),
        CheckConstraint("position >= 1", name="position_positive"),
        CheckConstraint("points BETWEEN 1 AND 100", name="points_range"),
        CheckConstraint(
            "(type = 'free_text') = (answer IS NULL)", name="answer_required_when_auto_scored"
        ),
        Index("ix_questions_grammar_topic", "grammar_topic_id"),
        Index("ix_questions_vocabulary_item", "vocabulary_item_id"),
        Index("ix_questions_audio_asset", "audio_asset_id"),
        CheckConstraint("jsonb_typeof(explanation) = 'object'", name="explanation_is_object"),
        {"schema": SCHEMA},
    )

    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(f"{SCHEMA}.exercises.id", ondelete="CASCADE"), nullable=False
    )
    position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    type: Mapped[QuestionType] = mapped_column(str_enum(QuestionType, "type"), nullable=False)
    prompt: Mapped[str] = mapped_column(String(2000), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    answer: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    points: Mapped[int] = mapped_column(SmallInteger, default=1, nullable=False)
    # Shown to the learner after answering, by language.
    explanation: Mapped[dict[str, str]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    error_category: Mapped[ErrorCategory | None] = mapped_column(
        str_enum(ErrorCategory, "error_category", 24)
    )
    grammar_topic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.grammar_topics.id", ondelete="RESTRICT")
    )
    vocabulary_item_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.vocabulary_items.id", ondelete="RESTRICT")
    )
    # The recording the question plays (its clip is in payload["audio"]).
    audio_asset_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.audio_assets.id", ondelete="RESTRICT")
    )


class AudioAsset(UUIDPrimaryKey, Publishable, Base):
    """A recording for listening lessons, with its transcript and licence.

    A draft may be a script awaiting its recording (no file yet). Publishing needs a file, a
    transcript in timed segments, complete licence metadata and a human speaker: lesson audio
    is recorded by people, not generated (PRD CRS-NFR-02).
    """

    __tablename__ = "audio_assets"
    __table_args__ = (
        CheckConstraint("(storage_key IS NULL) = (sha256 IS NULL)", name="file_fields_together"),
        CheckConstraint("duration_ms IS NULL OR duration_ms > 0", name="duration_positive"),
        CheckConstraint("jsonb_typeof(segments) = 'array'", name="segments_is_array"),
        CheckConstraint("jsonb_typeof(speakers) = 'array'", name="speakers_is_array"),
        UniqueConstraint("sha256"),
        Index("ix_audio_assets_status_level", "status", "cefr_level"),
        {"schema": SCHEMA},
    )

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    # The file in private object storage, named by its SHA-256 (published files never change).
    storage_key: Mapped[str | None] = mapped_column(String(200))
    mime: Mapped[str | None] = mapped_column(String(60))
    sha256: Mapped[str | None] = mapped_column(String(64))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    transcript: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # [{"start_ms": 0, "end_ms": 1800, "text": "..."}], sentence by sentence.
    segments: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    # Who speaks, for example ["Anna (native speaker, Berlin)"].
    speakers: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    purpose: Mapped[AudioPurpose] = mapped_column(
        str_enum(AudioPurpose, "purpose", 8),
        nullable=False,
        default=AudioPurpose.LESSON,
        server_default=AudioPurpose.LESSON.value,
    )
    licence: Mapped[AudioLicence | None] = mapped_column(str_enum(AudioLicence, "licence", 16))
    licence_url: Mapped[str | None] = mapped_column(String(500))
    attribution: Mapped[str | None] = mapped_column(String(500))
    source_url: Mapped[str | None] = mapped_column(String(500))
    notes: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))


class ExamPaper(UUIDPrimaryKey, Publishable, Base):
    """An original practice paper in an exam's format (docs/EXAMS.md).

    ``blueprint`` names the format ("goethe_a1@1"); ``body`` holds the modules, parts, texts,
    recordings, items and answers, validated by ``exam_papers.PaperBody``. A paper can only
    be published when it matches its blueprint and every recording it plays is published.
    """

    __tablename__ = "exam_papers"
    __table_args__ = (
        CheckConstraint("jsonb_typeof(body) = 'object'", name="body_is_object"),
        Index("ix_exam_papers_blueprint_status", "blueprint", "status"),
        {"schema": SCHEMA},
    )

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    blueprint: Mapped[str] = mapped_column(String(60), nullable=False)
    cefr_level: Mapped[CefrLevel] = mapped_column(
        str_enum(CefrLevel, "cefr_level", 2), nullable=False
    )
    body: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(USERS, ondelete="SET NULL"))
