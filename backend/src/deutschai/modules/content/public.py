"""What other modules may use from the content module (ADR-001: no cross-module table access)."""

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.models import (
    BlockKind,
    ErrorCategory,
    PartOfSpeech,
    QuestionType,
    VocabularyItem,
)
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import VocabularyPublic
from deutschai.platform.types import PublicationStatus

__all__ = [
    "LessonRequirements",
    "ScoringExercise",
    "ScoringQuestion",
    "VocabularyPublic",
    "exercise_for_attempt",
    "find_words",
    "has_article",
    "lesson_is_visible",
    "lesson_requirements",
    "published_word_ids",
    "titles",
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
