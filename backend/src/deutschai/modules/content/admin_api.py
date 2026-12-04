"""Staff endpoints for every content type, generated from one specification per type.

All routes live under /v1/admin/content/<type> and are guarded by permissions:
content:read_all (read, including drafts), content:write (create, edit, delete drafts) and
content:publish (publish, archive).
"""

import uuid
from dataclasses import dataclass
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel

from deutschai.modules.content import schemas as s
from deutschai.modules.content.audio import remove_file
from deutschai.modules.content.models import (
    AudioAsset,
    Course,
    CourseModule,
    ExamPaper,
    Exercise,
    GrammarTopic,
    Lesson,
    LessonContent,
    Question,
    VocabularyItem,
)
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.service import ContentAdminService
from deutschai.modules.identity import AuthenticatedUser, Permission, require
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.models import Base
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.types import PublicationStatus

Reader = Annotated[AuthenticatedUser, Depends(require(Permission.CONTENT_READ_ALL))]
Writer = Annotated[AuthenticatedUser, Depends(require(Permission.CONTENT_WRITE))]
Publisher = Annotated[AuthenticatedUser, Depends(require(Permission.CONTENT_PUBLISH))]


@dataclass(frozen=True)
class EntitySpec:
    path: str
    label: str
    model: type[Base]
    create: type[BaseModel]
    update: type[BaseModel]
    out: type[BaseModel]
    parent_field: str | None = None
    publishable: bool = True


SPECS = (
    EntitySpec("courses", "Course", Course, s.CourseCreate, s.CourseUpdate, s.CourseOut),
    EntitySpec(
        "modules", "Module", CourseModule, s.ModuleCreate, s.ModuleUpdate, s.ModuleOut, "course_id"
    ),
    EntitySpec(
        "lessons", "Lesson", Lesson, s.LessonCreate, s.LessonUpdate, s.LessonOut, "module_id"
    ),
    EntitySpec(
        "lesson-contents",
        "Lesson content",
        LessonContent,
        s.LessonContentCreate,
        s.LessonContentUpdate,
        s.LessonContentOut,
        "lesson_id",
        publishable=False,
    ),
    EntitySpec(
        "grammar-topics",
        "Grammar topic",
        GrammarTopic,
        s.GrammarTopicCreate,
        s.GrammarTopicUpdate,
        s.GrammarTopicOut,
    ),
    EntitySpec(
        "vocabulary",
        "Vocabulary item",
        VocabularyItem,
        s.VocabularyCreate,
        s.VocabularyUpdate,
        s.VocabularyOut,
    ),
    EntitySpec(
        "exercises",
        "Exercise",
        Exercise,
        s.ExerciseCreate,
        s.ExerciseUpdate,
        s.ExerciseOut,
        "lesson_id",
    ),
    EntitySpec(
        "questions",
        "Question",
        Question,
        s.QuestionCreate,
        s.QuestionUpdate,
        s.QuestionOut,
        "exercise_id",
        publishable=False,
    ),
    EntitySpec(
        "audio",
        "Recording",
        AudioAsset,
        s.AudioAssetCreate,
        s.AudioAssetUpdate,
        s.AudioAssetOut,
    ),
    EntitySpec(
        "exam-papers",
        "Exam paper",
        ExamPaper,
        s.ExamPaperCreate,
        s.ExamPaperUpdate,
        s.ExamPaperOut,
    ),
)


def _entity_router(spec: EntitySpec) -> APIRouter:
    router = APIRouter(prefix=f"/{spec.path}", tags=[f"admin: content · {spec.path}"])
    Out: Any = spec.out  # noqa: N806 (used as a type in route signatures)
    Create: Any = spec.create  # noqa: N806
    Update: Any = spec.update  # noqa: N806

    async def load(session: DbSession, item_id: uuid.UUID) -> Base:
        instance = await ContentRepository(session).get(spec.model, item_id)
        if instance is None:
            raise not_found(spec.label)
        return instance

    scope = " (all statuses)" if spec.publishable else ""

    @router.get("", response_model=Page[Out], summary=f"List {spec.path}{scope}")
    async def list_items(
        _: Reader,
        session: DbSession,
        page: Pagination,
        parent_id: Annotated[
            uuid.UUID | None,
            Query(description=f"Filter by {spec.parent_field}" if spec.parent_field else "Unused"),
        ] = None,
        status_filter: Annotated[PublicationStatus | None, Query(alias="status")] = None,
        awaiting_review: Annotated[
            bool | None, Query(description="Only drafts submitted for review")
        ] = None,
        q: Annotated[
            str | None,
            Query(min_length=1, max_length=60, description="Search titles (or words and meanings)"),
        ] = None,
    ) -> Page[Any]:
        repo = ContentRepository(session)
        filters: dict[str, Any] = {}
        if spec.parent_field:
            filters[spec.parent_field] = parent_id
        if spec.publishable:
            filters["status"] = status_filter
        rows, cursor = await repo.list_all(
            spec.model,
            page,
            awaiting_review=bool(awaiting_review and spec.publishable),
            search=q,
            **filters,
        )
        service = ContentAdminService(repo, uuid.UUID(int=0))
        return Page(items=[await service.to_out(Out, r) for r in rows], next_cursor=cursor)

    @router.post("", response_model=Out, status_code=status.HTTP_201_CREATED)
    async def create_item(payload: Create, actor: Writer, session: DbSession) -> Any:
        service = ContentAdminService(ContentRepository(session), actor.user_id)
        instance = await service.create(spec.model, payload)
        await session.commit()
        return await service.to_out(Out, instance)

    @router.get("/{item_id}", response_model=Out)
    async def get_item(item_id: uuid.UUID, actor: Reader, session: DbSession) -> Any:
        service = ContentAdminService(ContentRepository(session), actor.user_id)
        return await service.to_out(Out, await load(session, item_id))

    @router.patch("/{item_id}", response_model=Out)
    async def update_item(
        item_id: uuid.UUID, payload: Update, actor: Writer, session: DbSession
    ) -> Any:
        service = ContentAdminService(ContentRepository(session), actor.user_id)
        instance = await service.update(await load(session, item_id), payload)
        await session.commit()
        return await service.to_out(Out, instance)

    @router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def delete_item(
        item_id: uuid.UUID, actor: Writer, session: DbSession, request: Request
    ) -> None:
        service = ContentAdminService(ContentRepository(session), actor.user_id)
        instance = await load(session, item_id)
        recording = instance.storage_key if isinstance(instance, AudioAsset) else None
        await service.delete(instance)
        await session.commit()
        await remove_file(request.app.state.content_store, recording)

    if spec.publishable:

        @router.post("/{item_id}/submit", response_model=Out, summary="Submit for review")
        async def submit_item(item_id: uuid.UUID, actor: Writer, session: DbSession) -> Any:
            service = ContentAdminService(ContentRepository(session), actor.user_id)
            instance = await service.submit_for_review(await load(session, item_id))
            await session.commit()
            return await service.to_out(Out, instance)

        @router.post("/{item_id}/publish", response_model=Out, summary="Review and publish")
        async def publish_item(
            item_id: uuid.UUID,
            actor: Publisher,
            session: DbSession,
            payload: s.PublishIn | None = None,
        ) -> Any:
            service = ContentAdminService(ContentRepository(session), actor.user_id)
            note = payload.note if payload else None
            instance = await service.publish(await load(session, item_id), note or None)
            await session.commit()
            return await service.to_out(Out, instance)

        @router.post("/{item_id}/archive", response_model=Out)
        async def archive_item(item_id: uuid.UUID, actor: Publisher, session: DbSession) -> Any:
            service = ContentAdminService(ContentRepository(session), actor.user_id)
            instance = await service.archive(await load(session, item_id))
            await session.commit()
            return await service.to_out(Out, instance)

    return router


admin_router = APIRouter(prefix="/v1/admin/content")
for _spec in SPECS:
    admin_router.include_router(_entity_router(_spec))
