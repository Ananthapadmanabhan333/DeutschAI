"""Learner endpoints: published content only. Answers are never included."""

import random
import uuid
from typing import Annotated, Any, Protocol

from fastapi import APIRouter, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.audio import audio_public, published_assets
from deutschai.modules.content.models import BlockKind, PartOfSpeech, Question, QuestionType
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import (
    CourseDetail,
    CourseSummary,
    ExercisePublic,
    ExerciseSummary,
    GrammarTopicDetail,
    GrammarTopicPublic,
    LessonBlock,
    LessonDetail,
    LessonRef,
    LessonSummary,
    ModuleWithLessons,
    QuestionPublic,
    VocabularyPublic,
)
from deutschai.modules.identity import CurrentUser
from deutschai.platform import media
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.types import CefrLevel

router = APIRouter(prefix="/v1", tags=["content"])
Level = Annotated[CefrLevel | None, Query(description="Filter by CEFR level")]


@router.get("/courses", response_model=Page[CourseSummary], summary="Published courses")
async def list_courses(
    _: CurrentUser, session: DbSession, page: Pagination, level: Level = None
) -> Page[CourseSummary]:
    rows, cursor = await ContentRepository(session).published_courses(page, level)
    return Page(items=[CourseSummary.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/courses/{course_id}", response_model=CourseDetail)
async def get_course(course_id: uuid.UUID, _: CurrentUser, session: DbSession) -> CourseDetail:
    repo = ContentRepository(session)
    course = await repo.published_course(course_id)
    if course is None:
        raise not_found("Course")
    modules = await repo.published_modules(course.id)
    lessons = await repo.published_lessons([m.id for m in modules])
    by_module: dict[uuid.UUID, list[LessonSummary]] = {}
    for lesson in lessons:
        by_module.setdefault(lesson.module_id, []).append(LessonSummary.model_validate(lesson))
    return CourseDetail(
        **CourseSummary.model_validate(course).model_dump(),
        modules=[
            ModuleWithLessons(
                id=m.id,
                title=m.title,
                description=m.description,
                position=m.position,
                lessons=by_module.get(m.id, []),
            )
            for m in modules
        ],
    )


@router.get("/lessons/{lesson_id}", response_model=LessonDetail)
async def get_lesson(
    lesson_id: uuid.UUID, _: CurrentUser, session: DbSession, request: Request
) -> LessonDetail:
    detail = await lesson_detail(session, request.app.state.settings, lesson_id)
    if detail is None:
        raise not_found("Lesson")
    return detail


async def lesson_detail(
    session: AsyncSession, settings: Settings, lesson_id: uuid.UUID
) -> LessonDetail | None:
    """A published lesson as the player needs it (also used for offline chapter downloads)."""
    repo = ContentRepository(session)
    found = await repo.lesson_context(lesson_id)
    if found is None:
        return None
    lesson, module, course = found
    blocks = await repo.lesson_contents(lesson.id)
    word_ids = [
        uuid.UUID(str(word_id))
        for b in blocks
        if b.kind is BlockKind.VOCABULARY_LIST
        for word_id in b.body.get("vocabulary_item_ids", [])
    ]
    topic_ids = await repo.lesson_topic_ids(lesson.id)
    topic_ids += [
        uuid.UUID(str(b.body["grammar_topic_id"]))
        for b in blocks
        if b.kind is BlockKind.GRAMMAR_NOTE and b.body.get("grammar_topic_id")
    ]
    audio_ids = [
        uuid.UUID(str(b.body["audio_asset_id"])) for b in blocks if b.kind is BlockKind.AUDIO
    ]
    order = await repo.course_lesson_order(course.id)
    index = order.index(lesson.id)
    return LessonDetail(
        id=lesson.id,
        module_id=module.id,
        module_title=module.title,
        course_id=course.id,
        course_title=course.title,
        cefr_level=course.cefr_level,
        title=lesson.title,
        objective=lesson.objective,
        estimated_minutes=lesson.estimated_minutes,
        position=lesson.position,
        grammar_topic_ids=await repo.lesson_topic_ids(lesson.id),
        contents=[LessonBlock.model_validate(c) for c in blocks],
        exercises=[
            ExerciseSummary.model_validate(e)
            for e in await repo.published_lesson_exercises(lesson.id)
        ],
        vocabulary=[
            VocabularyPublic.model_validate(v)
            for v in await repo.published_vocabulary_by_ids(word_ids)
        ],
        grammar_topics=[
            GrammarTopicPublic.model_validate(t)
            for t in await repo.published_topics_by_ids(topic_ids)
        ],
        audio=await audio_public(session, settings, await published_assets(session, audio_ids)),
        previous_lesson_id=order[index - 1] if index > 0 else None,
        next_lesson_id=order[index + 1] if index + 1 < len(order) else None,
    )


@router.get("/grammar-topics", response_model=Page[GrammarTopicPublic])
async def list_grammar_topics(
    _: CurrentUser, session: DbSession, page: Pagination, level: Level = None
) -> Page[GrammarTopicPublic]:
    rows, cursor = await ContentRepository(session).published_grammar_topics(page, level)
    return Page(items=[GrammarTopicPublic.model_validate(r) for r in rows], next_cursor=cursor)


@router.get(
    "/grammar-topics/{topic_id}", response_model=GrammarTopicDetail, summary="Grammar Academy topic"
)
async def get_grammar_topic(
    topic_id: uuid.UUID, _: CurrentUser, session: DbSession
) -> GrammarTopicDetail:
    repo = ContentRepository(session)
    topic = await repo.published_grammar_topic(topic_id)
    if topic is None:
        raise not_found("Grammar topic")
    return GrammarTopicDetail(
        **GrammarTopicPublic.model_validate(topic).model_dump(),
        exercises=[ExerciseSummary.model_validate(e) for e in await repo.topic_practice(topic.id)],
        lessons=[LessonRef.model_validate(lesson) for lesson in await repo.topic_lessons(topic.id)],
    )


@router.get("/vocabulary", response_model=Page[VocabularyPublic], summary="Published vocabulary")
async def list_vocabulary(
    _: CurrentUser,
    session: DbSession,
    page: Pagination,
    level: Level = None,
    q: Annotated[
        str | None,
        Query(min_length=1, max_length=60, description="The German word or its meaning contains"),
    ] = None,
    part_of_speech: Annotated[PartOfSpeech | None, Query()] = None,
) -> Page[VocabularyPublic]:
    rows, cursor = await ContentRepository(session).published_vocabulary(
        page, level, q, part_of_speech
    )
    return Page(items=[VocabularyPublic.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/vocabulary/{item_id}", response_model=VocabularyPublic)
async def get_vocabulary_item(
    item_id: uuid.UUID, _: CurrentUser, session: DbSession
) -> VocabularyPublic:
    item = await ContentRepository(session).published_vocabulary_item(item_id)
    if item is None:
        raise not_found("Word")
    return VocabularyPublic.model_validate(item)


@router.get("/exercises/{exercise_id}", response_model=ExercisePublic)
async def get_exercise(
    exercise_id: uuid.UUID, _: CurrentUser, session: DbSession
) -> ExercisePublic:
    found = await exercise_public(ContentRepository(session), exercise_id)
    if found is None:
        raise not_found("Exercise")
    return found[0]


async def exercise_public(
    repo: ContentRepository, exercise_id: uuid.UUID
) -> tuple[ExercisePublic, list[Question]] | None:
    exercise = await repo.visible_exercise(exercise_id)
    if exercise is None:
        return None
    questions = await repo.questions(exercise.id)
    return ExercisePublic(
        id=exercise.id,
        lesson_id=exercise.lesson_id,
        grammar_topic_id=exercise.grammar_topic_id,
        title=exercise.title,
        kind=exercise.kind,
        skill=exercise.skill,
        cefr_level=exercise.cefr_level,
        instructions=exercise.instructions,
        pass_mark_percent=exercise.pass_mark_percent,
        questions=[public_question(q) for q in questions],
    ), questions


def public_question(question: Question) -> QuestionPublic:
    """The learner's view of a question: no answer, and word-order tokens shuffled."""
    payload: dict[str, Any] = dict(question.payload)
    if question.type is QuestionType.WORD_ORDER:
        payload["tokens"] = shuffled_tokens(question)
    return QuestionPublic(
        id=question.id,
        position=question.position,
        type=question.type,
        prompt=question.prompt,
        points=question.points,
        payload=media.sign_clip(payload),
    )


class _Orderable(Protocol):
    @property
    def id(self) -> uuid.UUID: ...
    @property
    def payload(self) -> dict[str, Any]: ...
    @property
    def answer(self) -> dict[str, Any] | None: ...


def shuffled_tokens(question: _Orderable) -> list[str]:
    """A stable shuffle (the same for every request) that never shows an accepted order.

    Orders are compared ignoring case, exactly as the scorer compares them.
    """
    tokens = list(question.payload.get("tokens", []))
    accepted = {
        tuple(str(t).casefold() for t in order)
        for order in (question.answer or {}).get("accepted_orders", [])
    }

    def reveals(order: list[str]) -> bool:
        return tuple(t.casefold() for t in order) in accepted

    rng = random.Random(question.id.int)  # noqa: S311 (not security-sensitive)
    for _ in range(50):
        rng.shuffle(tokens)
        if not reveals(tokens):
            return tokens
    # Every shuffle tried was an accepted order (only possible with very few tokens):
    # try each rotation and the reverse before giving up.
    for candidate in [tokens[i:] + tokens[:i] for i in range(1, len(tokens))] + [tokens[::-1]]:
        if not reveals(candidate):
            return candidate
    return tokens
