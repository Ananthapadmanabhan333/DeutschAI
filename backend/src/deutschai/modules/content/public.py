"""What other modules may use from the content module (ADR-001: no cross-module table access)."""

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.exam_blueprints import BlueprintFile, blueprints
from deutschai.modules.content.exam_papers import PaperBody, PaperItem, PaperPart
from deutschai.modules.content.models import (
    AudioAsset,
    BlockKind,
    Course,
    CourseModule,
    ErrorCategory,
    ExamPaper,
    Exercise,
    ExerciseKind,
    GrammarTopic,
    Lesson,
    LessonContent,
    PartOfSpeech,
    Question,
    QuestionType,
    VocabularyItem,
)
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import QuestionPublic, VocabularyPublic
from deutschai.platform import media
from deutschai.platform.config import Settings
from deutschai.platform.types import CefrLevel, PublicationStatus

__all__ = [
    "BlueprintFile",
    "ExamAudio",
    "LessonRef",
    "LessonRequirements",
    "ListeningLesson",
    "PaperBody",
    "PaperItem",
    "PaperPart",
    "PracticeQuestion",
    "PublishedPaper",
    "QuestionPublic",
    "QuestionTags",
    "ScoringExercise",
    "ScoringQuestion",
    "TopicInfo",
    "VocabularyPublic",
    "blueprints",
    "exam_audio",
    "exam_audio_link",
    "exam_paper",
    "exercise_for_attempt",
    "find_words",
    "grammar_topics",
    "has_article",
    "learner_view",
    "lesson_is_visible",
    "lesson_requirements",
    "listening_lessons",
    "practice_pool",
    "published_audio_segment",
    "published_exam_paper",
    "published_exam_papers",
    "published_word_ids",
    "question_tags",
    "titles",
    "visible_lessons_in_order",
    "words",
]


@dataclass(frozen=True)
class ScoringQuestion:
    id: uuid.UUID
    type: QuestionType
    prompt: str
    payload: dict[str, Any]
    answer: dict[str, Any] | None
    points: int
    explanation: dict[str, str]
    error_category: ErrorCategory | None
    grammar_topic_id: uuid.UUID | None
    vocabulary_item_id: uuid.UUID | None


@dataclass(frozen=True)
class ScoringExercise:
    id: uuid.UUID
    lesson_id: uuid.UUID | None
    pass_mark_percent: int
    questions: tuple[ScoringQuestion, ...]
    grammar_topic_id: uuid.UUID | None = None
    cefr_level: CefrLevel | None = None


async def exercise_for_attempt(
    session: AsyncSession, exercise_id: uuid.UUID
) -> ScoringExercise | None:
    """A learner-visible exercise with its questions, with answers, for server-side scoring."""
    repo = ContentRepository(session)
    exercise = await repo.visible_exercise(exercise_id)
    if exercise is None:
        return None
    questions = await repo.questions(exercise.id)
    return ScoringExercise(
        id=exercise.id,
        lesson_id=exercise.lesson_id,
        pass_mark_percent=exercise.pass_mark_percent,
        grammar_topic_id=exercise.grammar_topic_id,
        cefr_level=exercise.cefr_level,
        questions=tuple(
            ScoringQuestion(
                id=q.id,
                type=q.type,
                prompt=q.prompt,
                payload=q.payload,
                answer=q.answer,
                points=q.points,
                explanation=q.explanation,
                error_category=q.error_category,
                grammar_topic_id=q.grammar_topic_id,
                vocabulary_item_id=q.vocabulary_item_id,
            )
            for q in questions
        ),
    )


async def lesson_is_visible(session: AsyncSession, lesson_id: uuid.UUID) -> bool:
    return await ContentRepository(session).visible_lesson(lesson_id) is not None


@dataclass(frozen=True)
class LessonRequirements:
    """What completing a lesson involves: its exercises, and the words it teaches."""

    lesson_id: uuid.UUID
    exercise_ids: tuple[uuid.UUID, ...]
    vocabulary_item_ids: tuple[uuid.UUID, ...]


async def lesson_requirements(
    session: AsyncSession, lesson_id: uuid.UUID
) -> LessonRequirements | None:
    """None when the lesson is not visible to learners."""
    repo = ContentRepository(session)
    if await repo.visible_lesson(lesson_id) is None:
        return None
    blocks = await repo.lesson_contents(lesson_id)
    word_ids = [
        uuid.UUID(str(word_id))
        for b in blocks
        if b.kind is BlockKind.VOCABULARY_LIST
        for word_id in b.body.get("vocabulary_item_ids", [])
    ]
    published_words = await repo.published_vocabulary_by_ids(word_ids)
    return LessonRequirements(
        lesson_id=lesson_id,
        exercise_ids=tuple(e.id for e in await repo.published_lesson_exercises(lesson_id)),
        vocabulary_item_ids=tuple(w.id for w in published_words),
    )


async def words(session: AsyncSession, ids: list[uuid.UUID]) -> dict[uuid.UUID, VocabularyPublic]:
    """Published words by ID, for review cards and collections."""
    rows = await ContentRepository(session).published_vocabulary_by_ids(ids)
    return {w.id: VocabularyPublic.model_validate(w) for w in rows}


async def find_words(session: AsyncSession, text: str) -> list[VocabularyPublic]:
    """Published words for a lemma the learner typed, with or without its article
    ("Haus", "das Haus"), for showing reviewed data next to AI explanations."""
    words = text.strip().split()
    if len(words) == 2 and words[0].casefold() in {"der", "die", "das"}:
        words = words[1:]
    lemma = " ".join(words)
    if not lemma or len(lemma) > 120:
        return []
    rows = await ContentRepository(session).published_vocabulary_by_lemma(lemma)
    return [VocabularyPublic.model_validate(w) for w in rows]


def published_word_ids() -> Select[uuid.UUID]:
    """A subquery of published word IDs, so other modules can filter in SQL."""
    return select(VocabularyItem.id).where(VocabularyItem.status == PublicationStatus.PUBLISHED)


def has_article(word: VocabularyPublic) -> bool:
    return word.part_of_speech is PartOfSpeech.NOUN and word.article is not None


async def titles(
    session: AsyncSession, *, lesson_ids: list[uuid.UUID], exercise_ids: list[uuid.UUID]
) -> dict[uuid.UUID, str]:
    """Titles of lessons and exercises (any status), for the learner's history."""
    return await ContentRepository(session).titles(lesson_ids, exercise_ids)


# --- for the learner model (insights) ---------------------------------------------------------


@dataclass(frozen=True)
class QuestionTags:
    """What a question practises. The grammar topic is the question's own or its exercise's."""

    question_id: uuid.UUID
    exercise_id: uuid.UUID
    grammar_topic_id: uuid.UUID | None
    vocabulary_item_id: uuid.UUID | None
    error_category: ErrorCategory | None
    cefr_level: CefrLevel
    type: QuestionType
    skill: str  # the exercise's skill: listening, reading, grammar, ...


async def question_tags(
    session: AsyncSession, question_ids: list[uuid.UUID]
) -> dict[uuid.UUID, QuestionTags]:
    """Tags of questions in any status: a learner's history can include retired questions."""
    if not question_ids:
        return {}
    rows = await session.execute(
        select(Question, Exercise.grammar_topic_id, Exercise.cefr_level, Exercise.skill)
        .join(Exercise, Exercise.id == Question.exercise_id)
        .where(Question.id.in_(set(question_ids)))
    )
    return {
        q.id: QuestionTags(
            question_id=q.id,
            exercise_id=q.exercise_id,
            grammar_topic_id=q.grammar_topic_id or exercise_topic,
            vocabulary_item_id=q.vocabulary_item_id,
            error_category=q.error_category,
            cefr_level=level,
            type=q.type,
            skill=skill.value,
        )
        for q, exercise_topic, level, skill in rows.all()
    }


@dataclass(frozen=True)
class TopicInfo:
    id: uuid.UUID
    slug: str
    title: str
    cefr_level: CefrLevel
    published: bool


async def grammar_topics(session: AsyncSession, ids: list[uuid.UUID]) -> dict[uuid.UUID, TopicInfo]:
    if not ids:
        return {}
    rows = await session.scalars(select(GrammarTopic).where(GrammarTopic.id.in_(set(ids))))
    return {
        t.id: TopicInfo(
            t.id, t.slug, t.title, t.cefr_level, t.status == PublicationStatus.PUBLISHED
        )
        for t in rows.all()
    }


@dataclass(frozen=True)
class PracticeQuestion:
    question: ScoringQuestion
    exercise_id: uuid.UUID
    grammar_topic_id: uuid.UUID | None  # the question's own, else its exercise's
    cefr_level: CefrLevel | None


async def practice_pool(
    session: AsyncSession, exercise_ids: list[uuid.UUID]
) -> list[PracticeQuestion]:
    """The automatically scored questions of these exercises that learners can see now."""
    pool: list[PracticeQuestion] = []
    for exercise_id in dict.fromkeys(exercise_ids):
        exercise = await exercise_for_attempt(session, exercise_id)
        if exercise is None:
            continue
        pool.extend(
            PracticeQuestion(
                question=q,
                exercise_id=exercise.id,
                grammar_topic_id=q.grammar_topic_id or exercise.grammar_topic_id,
                cefr_level=exercise.cefr_level,
            )
            for q in exercise.questions
            if q.type is not QuestionType.FREE_TEXT and q.answer is not None
        )
    return pool


@dataclass(frozen=True)
class LessonRef:
    id: uuid.UUID
    title: str
    course_title: str
    cefr_level: CefrLevel


async def visible_lessons_in_order(session: AsyncSession) -> list[LessonRef]:
    """Every lesson learners can see, in course order (level, course, module, lesson), for
    progress forecasts and "continue" suggestions."""
    published = PublicationStatus.PUBLISHED
    rows = await session.execute(
        select(Lesson.id, Lesson.title, Course.title, Course.cefr_level)
        .join(CourseModule, CourseModule.id == Lesson.module_id)
        .join(Course, Course.id == CourseModule.course_id)
        .where(
            Lesson.status == published,
            CourseModule.status == published,
            Course.status == published,
        )
        .order_by(Course.cefr_level, Course.title, CourseModule.position, Lesson.position)
    )
    return [LessonRef(i, t, ct, lvl) for i, t, ct, lvl in rows.all()]


def learner_view(question: ScoringQuestion, position: int) -> QuestionPublic:
    """A question as learners see it: no answer, word-order tokens shuffled."""
    from deutschai.modules.content.api import shuffled_tokens  # the API owns the shuffle

    payload: dict[str, Any] = dict(question.payload)
    if question.type is QuestionType.WORD_ORDER:
        payload["tokens"] = shuffled_tokens(question)
    return QuestionPublic(
        id=question.id,
        position=position,
        type=question.type,
        prompt=question.prompt,
        points=question.points,
        payload=media.sign_clip(payload),
    )


@dataclass(frozen=True)
class ListeningLesson:
    id: uuid.UUID
    title: str
    objective: str | None
    course_title: str
    cefr_level: CefrLevel
    estimated_minutes: int
    audio_ids: tuple[uuid.UUID, ...]
    duration_ms: int


async def listening_lessons(session: AsyncSession) -> list[ListeningLesson]:
    """Lessons learners can see that play at least one published recording, in course order
    (docs/LISTENING.md)."""
    published = PublicationStatus.PUBLISHED
    rows = await session.execute(
        select(Lesson, Course.title, Course.cefr_level, LessonContent.body)
        .join(CourseModule, CourseModule.id == Lesson.module_id)
        .join(Course, Course.id == CourseModule.course_id)
        .join(LessonContent, LessonContent.lesson_id == Lesson.id)
        .where(
            Lesson.status == published,
            CourseModule.status == published,
            Course.status == published,
            LessonContent.kind == BlockKind.AUDIO,
        )
        .order_by(
            Course.cefr_level,
            Course.title,
            CourseModule.position,
            Lesson.position,
            LessonContent.position,
        )
    )
    by_lesson: dict[uuid.UUID, tuple[Lesson, str, CefrLevel, list[uuid.UUID]]] = {}
    for lesson, course_title, level, body in rows.all():
        entry = by_lesson.setdefault(lesson.id, (lesson, course_title, level, []))
        entry[3].append(uuid.UUID(str(body["audio_asset_id"])))
    ids = [i for entry in by_lesson.values() for i in entry[3]]
    durations = dict(
        (
            await session.execute(
                select(AudioAsset.id, AudioAsset.duration_ms).where(
                    AudioAsset.id.in_(ids), AudioAsset.status == published
                )
            )
        ).all()
    )
    return [
        ListeningLesson(
            id=lesson.id,
            title=lesson.title,
            objective=lesson.objective,
            course_title=course_title,
            cefr_level=level,
            estimated_minutes=lesson.estimated_minutes,
            audio_ids=tuple(a for a in audio if a in durations),
            duration_ms=sum(durations[a] or 0 for a in audio if a in durations),
        )
        for lesson, course_title, level, audio in by_lesson.values()
    ]


async def published_audio_segment(
    session: AsyncSession, asset_id: uuid.UUID, index: int
) -> tuple[AudioAsset, str] | None:
    """A sentence of a published recording, for shadowing it."""
    asset = await session.get(AudioAsset, asset_id)
    if asset is None or asset.status is not PublicationStatus.PUBLISHED:
        return None
    if not 0 <= index < len(asset.segments):
        return None
    return asset, str(asset.segments[index]["text"])


# --- exam papers (docs/EXAMS.md) -----------------------------------------------------------


@dataclass(frozen=True)
class PublishedPaper:
    id: uuid.UUID
    title: str
    blueprint: str  # "goethe_a1@1"
    cefr_level: CefrLevel
    body: PaperBody


@dataclass(frozen=True)
class ExamAudio:
    id: uuid.UUID
    title: str
    duration_ms: int | None
    speakers: list[str]
    transcript: str
    synthetic: bool


def _paper(row: ExamPaper) -> PublishedPaper:
    return PublishedPaper(
        row.id, row.title, row.blueprint, row.cefr_level, PaperBody.model_validate(row.body)
    )


async def published_exam_paper(session: AsyncSession, paper_id: uuid.UUID) -> PublishedPaper | None:
    row = await session.get(ExamPaper, paper_id)
    return _paper(row) if row and row.status is PublicationStatus.PUBLISHED else None


async def exam_paper(session: AsyncSession, paper_id: uuid.UUID) -> PublishedPaper | None:
    """Any status: attempts keep working on a paper archived after they started."""
    row = await session.get(ExamPaper, paper_id)
    return _paper(row) if row else None


async def published_exam_papers(
    session: AsyncSession, blueprint_ids: list[str] | None = None
) -> list[PublishedPaper]:
    stmt = select(ExamPaper).where(ExamPaper.status == PublicationStatus.PUBLISHED)
    rows = (await session.scalars(stmt.order_by(ExamPaper.title))).all()
    papers = [_paper(r) for r in rows]
    if blueprint_ids is not None:
        papers = [p for p in papers if p.blueprint.split("@")[0] in blueprint_ids]
    return papers


async def exam_audio(session: AsyncSession, ids: list[uuid.UUID]) -> dict[uuid.UUID, ExamAudio]:
    """Exam recordings that can be played (published, with a file)."""
    if not ids:
        return {}
    rows = await session.scalars(
        select(AudioAsset).where(
            AudioAsset.id.in_(ids),
            AudioAsset.status == PublicationStatus.PUBLISHED,
            AudioAsset.storage_key.is_not(None),
        )
    )
    return {
        a.id: ExamAudio(
            a.id, a.title, a.duration_ms, list(a.speakers), a.transcript, a.is_synthetic
        )
        for a in rows.all()
    }


def exam_audio_link(settings: Settings, asset_id: uuid.UUID) -> tuple[str, datetime]:
    return media.audio_link(settings, asset_id)


async def unit_test_exercise_ids(session: AsyncSession) -> set[uuid.UUID]:
    """Every chapter's unit test, for the "unit test passed" milestone."""
    rows = await session.scalars(select(Exercise.id).where(Exercise.kind == ExerciseKind.UNIT_TEST))
    return set(rows.all())
