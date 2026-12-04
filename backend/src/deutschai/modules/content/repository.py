"""Data access for the content catalogue. Learner queries return published content only."""

import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import Select, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.models import (
    Course,
    CourseModule,
    Exercise,
    GrammarTopic,
    Lesson,
    LessonContent,
    LessonGrammarTopic,
    PartOfSpeech,
    Question,
    VocabularyItem,
)
from deutschai.platform.models import Base
from deutschai.platform.pagination import PageParams, keyset_page
from deutschai.platform.types import CefrLevel, PublicationStatus

PUBLISHED = PublicationStatus.PUBLISHED


def like_pattern(search: str) -> str:
    """A 'contains' pattern for ILIKE ... ESCAPE '\\', with the user's wildcards escaped."""
    escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


class ContentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # --- generic (staff) ----------------------------------------------------------------

    async def get[M: Base](self, model: type[M], item_id: uuid.UUID) -> M | None:
        return await self.session.get(model, item_id)

    async def get_many[M: Base](self, model: type[M], ids: Sequence[uuid.UUID]) -> list[M]:
        rows = await self.session.scalars(select(model).where(model.id.in_(ids)))  # type: ignore[attr-defined]
        return list(rows.all())

    async def exists(self, model: type[Base], item_id: uuid.UUID) -> bool:
        pk = model.__mapper__.primary_key[0]
        found = await self.session.scalar(select(pk).where(pk == item_id))
        return found is not None

    async def missing_ids(self, model: type[Base], ids: Sequence[uuid.UUID]) -> set[uuid.UUID]:
        if not ids:
            return set()
        pk = model.__mapper__.primary_key[0]
        found = set((await self.session.scalars(select(pk).where(pk.in_(ids)))).all())
        return set(ids) - found

    async def list_all[M: Base](
        self,
        model: type[M],
        params: PageParams,
        *,
        awaiting_review: bool = False,
        search: str | None = None,
        **filters: Any,
    ) -> tuple[list[M], str | None]:
        stmt: Select[M] = select(model)
        for name, value in filters.items():
            if value is not None:
                stmt = stmt.where(getattr(model, name) == value)
        columns: Any = model  # every content model has created_at and id
        if awaiting_review:
            stmt = stmt.where(
                columns.status == PublicationStatus.DRAFT, columns.submitted_at.is_not(None)
            )
        if search:
            pattern = like_pattern(search)
            if model is VocabularyItem:
                stmt = stmt.where(
                    or_(
                        VocabularyItem.lemma.ilike(pattern, escape="\\"),
                        VocabularyItem.translations["en"].astext.ilike(pattern, escape="\\"),
                    )
                )
            elif hasattr(model, "title"):
                stmt = stmt.where(columns.title.ilike(pattern, escape="\\"))
        return await keyset_page(self.session, stmt, [columns.created_at, columns.id], params)

    async def add[M: Base](self, instance: M) -> M:
        self.session.add(instance)
        await self.session.flush()
        await self.session.refresh(instance)
        return instance

    async def update[M: Base](self, instance: M, values: dict[str, Any]) -> M:
        for name, value in values.items():
            setattr(instance, name, value)
        await self.session.flush()
        await self.session.refresh(instance)
        return instance

    async def remove(self, instance: Base) -> None:
        await self.session.delete(instance)
        await self.session.flush()

    async def count_children(
        self, model: type[Base], parent_column: str, parent_id: uuid.UUID
    ) -> int:
        column = getattr(model, parent_column)
        return int(await self.session.scalar(select(func.count()).where(column == parent_id)) or 0)

    # --- lesson ↔ grammar topic links -------------------------------------------------------

    async def lesson_topic_ids(self, lesson_id: uuid.UUID) -> list[uuid.UUID]:
        rows = await self.session.scalars(
            select(LessonGrammarTopic.grammar_topic_id)
            .where(LessonGrammarTopic.lesson_id == lesson_id)
            .order_by(LessonGrammarTopic.grammar_topic_id)
        )
        return list(rows.all())

    async def set_lesson_topics(self, lesson_id: uuid.UUID, topic_ids: Sequence[uuid.UUID]) -> None:
        await self.session.execute(
            delete(LessonGrammarTopic).where(LessonGrammarTopic.lesson_id == lesson_id)
        )
        for topic_id in dict.fromkeys(topic_ids):
            self.session.add(LessonGrammarTopic(lesson_id=lesson_id, grammar_topic_id=topic_id))
        await self.session.flush()

    # --- learner views (published only) -----------------------------------------------------

    async def published_courses(
        self, params: PageParams, level: CefrLevel | None
    ) -> tuple[list[Course], str | None]:
        stmt = select(Course).where(Course.status == PUBLISHED)
        if level:
            stmt = stmt.where(Course.cefr_level == level)
        return await keyset_page(self.session, stmt, [Course.created_at, Course.id], params)

    async def published_course(self, course_id: uuid.UUID) -> Course | None:
        return await self.session.scalar(
            select(Course).where(Course.id == course_id, Course.status == PUBLISHED)
        )

    async def published_modules(self, course_id: uuid.UUID) -> list[CourseModule]:
        rows = await self.session.scalars(
            select(CourseModule)
            .where(CourseModule.course_id == course_id, CourseModule.status == PUBLISHED)
            .order_by(CourseModule.position)
        )
        return list(rows.all())

    async def published_lessons(self, module_ids: Sequence[uuid.UUID]) -> list[Lesson]:
        if not module_ids:
            return []
        rows = await self.session.scalars(
            select(Lesson)
            .where(Lesson.module_id.in_(module_ids), Lesson.status == PUBLISHED)
            .order_by(Lesson.module_id, Lesson.position)
        )
        return list(rows.all())

    async def visible_lesson(self, lesson_id: uuid.UUID) -> tuple[Lesson, uuid.UUID] | None:
        """The lesson and its course ID, if the lesson, its module and course are published."""
        row = (
            await self.session.execute(
                select(Lesson, CourseModule.course_id)
                .join(CourseModule, CourseModule.id == Lesson.module_id)
                .join(Course, Course.id == CourseModule.course_id)
                .where(
                    Lesson.id == lesson_id,
                    Lesson.status == PUBLISHED,
                    CourseModule.status == PUBLISHED,
                    Course.status == PUBLISHED,
                )
            )
        ).first()
        return (row[0], row[1]) if row else None

    async def lesson_contents(self, lesson_id: uuid.UUID) -> list[LessonContent]:
        rows = await self.session.scalars(
            select(LessonContent)
            .where(LessonContent.lesson_id == lesson_id)
            .order_by(LessonContent.position)
        )
        return list(rows.all())

    async def published_lesson_exercises(self, lesson_id: uuid.UUID) -> list[Exercise]:
        rows = await self.session.scalars(
            select(Exercise)
            .where(Exercise.lesson_id == lesson_id, Exercise.status == PUBLISHED)
            .order_by(Exercise.position)
        )
        return list(rows.all())

    async def visible_exercise(self, exercise_id: uuid.UUID) -> Exercise | None:
        exercise = await self.session.scalar(
            select(Exercise).where(Exercise.id == exercise_id, Exercise.status == PUBLISHED)
        )
        if exercise is None:
            return None
        if exercise.lesson_id is not None and await self.visible_lesson(exercise.lesson_id) is None:
            return None
        return exercise

    async def questions(self, exercise_id: uuid.UUID) -> list[Question]:
        rows = await self.session.scalars(
            select(Question).where(Question.exercise_id == exercise_id).order_by(Question.position)
        )
        return list(rows.all())

    async def published_grammar_topics(
        self, params: PageParams, level: CefrLevel | None
    ) -> tuple[list[GrammarTopic], str | None]:
        stmt = select(GrammarTopic).where(GrammarTopic.status == PUBLISHED)
        if level:
            stmt = stmt.where(GrammarTopic.cefr_level == level)
        return await keyset_page(
            self.session, stmt, [GrammarTopic.created_at, GrammarTopic.id], params
        )

    async def published_grammar_topic(self, topic_id: uuid.UUID) -> GrammarTopic | None:
        return await self.session.scalar(
            select(GrammarTopic).where(
                GrammarTopic.id == topic_id, GrammarTopic.status == PUBLISHED
            )
        )

    async def published_vocabulary(
        self,
        params: PageParams,
        level: CefrLevel | None,
        search: str | None,
        part_of_speech: PartOfSpeech | None = None,
    ) -> tuple[list[VocabularyItem], str | None]:
        """Searches the German word and its English meaning, case-insensitively."""
        stmt = select(VocabularyItem).where(VocabularyItem.status == PUBLISHED)
        if level:
            stmt = stmt.where(VocabularyItem.cefr_level == level)
        if part_of_speech:
            stmt = stmt.where(VocabularyItem.part_of_speech == part_of_speech)
        if search:
            pattern = like_pattern(search)
            stmt = stmt.where(
                or_(
                    VocabularyItem.lemma.ilike(pattern, escape="\\"),
                    VocabularyItem.translations["en"].astext.ilike(pattern, escape="\\"),
                )
            )
        return await keyset_page(
            self.session,
            stmt,
            [VocabularyItem.lemma, VocabularyItem.id],
            params,
            direction="asc",
        )

    # --- the lesson player and Grammar Academy ----------------------------------------------

    async def lesson_context(
        self, lesson_id: uuid.UUID
    ) -> tuple[Lesson, CourseModule, Course] | None:
        """The lesson with its module and course, when all three are published."""
        row = (
            await self.session.execute(
                select(Lesson, CourseModule, Course)
                .join(CourseModule, CourseModule.id == Lesson.module_id)
                .join(Course, Course.id == CourseModule.course_id)
                .where(
                    Lesson.id == lesson_id,
                    Lesson.status == PUBLISHED,
                    CourseModule.status == PUBLISHED,
                    Course.status == PUBLISHED,
                )
            )
        ).first()
        return (row[0], row[1], row[2]) if row else None

    async def course_lesson_order(self, course_id: uuid.UUID) -> list[uuid.UUID]:
        """Published lesson IDs of a course in reading order (chapter, then lesson)."""
        rows = await self.session.scalars(
            select(Lesson.id)
            .join(CourseModule, CourseModule.id == Lesson.module_id)
            .where(
                CourseModule.course_id == course_id,
                CourseModule.status == PUBLISHED,
                Lesson.status == PUBLISHED,
            )
            .order_by(CourseModule.position, Lesson.position)
        )
        return list(rows.all())

    async def published_vocabulary_by_ids(self, ids: Sequence[uuid.UUID]) -> list[VocabularyItem]:
        if not ids:
            return []
        rows = await self.session.scalars(
            select(VocabularyItem).where(
                VocabularyItem.id.in_(ids), VocabularyItem.status == PUBLISHED
            )
        )
        by_id = {v.id: v for v in rows.all()}
        return [by_id[i] for i in dict.fromkeys(ids) if i in by_id]

    async def published_vocabulary_by_lemma(self, lemma: str) -> list[VocabularyItem]:
        """Published words whose lemma matches, ignoring case (one lemma can have several
        entries, for example der See and die See)."""
        rows = await self.session.scalars(
            select(VocabularyItem)
            .where(
                func.lower(VocabularyItem.lemma) == lemma.casefold(),
                VocabularyItem.status == PUBLISHED,
            )
            .order_by(VocabularyItem.cefr_level, VocabularyItem.id)
            .limit(5)
        )
        return list(rows.all())

    async def published_vocabulary_item(self, item_id: uuid.UUID) -> VocabularyItem | None:
        return await self.session.scalar(
            select(VocabularyItem).where(
                VocabularyItem.id == item_id, VocabularyItem.status == PUBLISHED
            )
        )

    async def published_topics_by_ids(self, ids: Sequence[uuid.UUID]) -> list[GrammarTopic]:
        if not ids:
            return []
        rows = await self.session.scalars(
            select(GrammarTopic).where(GrammarTopic.id.in_(ids), GrammarTopic.status == PUBLISHED)
        )
        by_id = {t.id: t for t in rows.all()}
        return [by_id[i] for i in dict.fromkeys(ids) if i in by_id]

    async def topic_practice(self, topic_id: uuid.UUID) -> list[Exercise]:
        """Published stand-alone drills for a grammar topic."""
        rows = await self.session.scalars(
            select(Exercise)
            .where(
                Exercise.grammar_topic_id == topic_id,
                Exercise.lesson_id.is_(None),
                Exercise.status == PUBLISHED,
            )
            .order_by(Exercise.created_at)
        )
        return list(rows.all())

    async def topic_lessons(self, topic_id: uuid.UUID) -> list[Lesson]:
        """Published lessons, in published courses, that teach a grammar topic."""
        rows = await self.session.scalars(
            select(Lesson)
            .join(LessonGrammarTopic, LessonGrammarTopic.lesson_id == Lesson.id)
            .join(CourseModule, CourseModule.id == Lesson.module_id)
            .join(Course, Course.id == CourseModule.course_id)
            .where(
                LessonGrammarTopic.grammar_topic_id == topic_id,
                Lesson.status == PUBLISHED,
                CourseModule.status == PUBLISHED,
                Course.status == PUBLISHED,
            )
            .order_by(Course.cefr_level, CourseModule.position, Lesson.position)
        )
        return list(rows.all())

    async def titles(
        self, lesson_ids: Sequence[uuid.UUID], exercise_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, str]:
        found: dict[uuid.UUID, str] = {}
        if lesson_ids:
            for row in await self.session.execute(
                select(Lesson.id, Lesson.title).where(Lesson.id.in_(lesson_ids))
            ):
                found[row[0]] = row[1]
        if exercise_ids:
            for row in await self.session.execute(
                select(Exercise.id, Exercise.title).where(Exercise.id.in_(exercise_ids))
            ):
                found[row[0]] = row[1]
        return found
