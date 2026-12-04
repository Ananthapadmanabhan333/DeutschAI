"""Offline chapter downloads (PRD PLT-FR-05, docs/OFFLINE.md).

A chapter pack holds every published lesson of a chapter as the lesson player shows it, each
lesson's exercises with their questions, and the answer keys, so a device can give feedback
while offline. The keys are the same ones the online player reveals after each answer; the
server scores the answers again when they are synced, and that score is the one that counts.
Recording links in the pack are signed and expire within hours: the device downloads the files
when it downloads the pack.

``version`` changes whenever anything learners see in the chapter changes, so a device can tell
whether its copy is current without downloading it again.
"""

import hashlib
import json
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.api import exercise_public, lesson_detail
from deutschai.modules.content.models import AudioAsset, CourseModule
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import ExercisePublic, LessonDetail
from deutschai.modules.identity import CurrentUser
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.types import CefrLevel, PublicationStatus

router = APIRouter(prefix="/v1/offline", tags=["offline"])


class QuestionKey(BaseModel):
    question_id: uuid.UUID
    answer: dict[str, Any] | None  # None: free text, checked when synced
    explanation: dict[str, str]


class OfflineExercise(BaseModel):
    exercise: ExercisePublic
    keys: list[QuestionKey]


class OfflineLesson(BaseModel):
    lesson: LessonDetail
    exercises: list[OfflineExercise]


class AudioFile(BaseModel):
    id: uuid.UUID
    url: str  # signed; download it now
    size_bytes: int | None


class ChapterPack(BaseModel):
    module_id: uuid.UUID
    module_title: str
    course_id: uuid.UUID
    course_title: str
    cefr_level: CefrLevel
    version: str
    generated_at: datetime
    lessons: list[OfflineLesson]
    audio: list[AudioFile]
    size_bytes: int  # the recordings to download


class ChapterVersion(BaseModel):
    module_id: uuid.UUID
    version: str


_VOLATILE = {"url", "url_expires_at"}


def _stable(value: Any) -> Any:
    """The pack without its expiring links, for the version hash."""
    if isinstance(value, dict):
        return {k: _stable(v) for k, v in sorted(value.items()) if k not in _VOLATILE}
    if isinstance(value, list):
        return [_stable(v) for v in value]
    return value


async def chapter_pack(
    session: AsyncSession, settings: Settings, module_id: uuid.UUID
) -> ChapterPack | None:
    repo = ContentRepository(session)
    module = await repo.get(CourseModule, module_id)
    if module is None or module.status is not PublicationStatus.PUBLISHED:
        return None
    course = await repo.published_course(module.course_id)
    if course is None:
        return None
    lessons: list[OfflineLesson] = []
    sizes: dict[uuid.UUID, int | None] = {}
    links: dict[uuid.UUID, str] = {}
    for lesson in await repo.published_lessons([module.id]):
        detail = await lesson_detail(session, settings, lesson.id)
        if detail is None:
            continue
        exercises = []
        for summary in detail.exercises:
            found = await exercise_public(repo, summary.id)
            if found is None:
                continue
            public, questions = found
            exercises.append(
                OfflineExercise(
                    exercise=public,
                    keys=[
                        QuestionKey(question_id=q.id, answer=q.answer, explanation=q.explanation)
                        for q in questions
                    ],
                )
            )
            for q in public.questions:
                clip = q.payload.get("audio") if isinstance(q.payload, dict) else None
                if isinstance(clip, dict) and clip.get("asset_id") and clip.get("url"):
                    links.setdefault(uuid.UUID(str(clip["asset_id"])), str(clip["url"]))
        for a in detail.audio:
            links.setdefault(a.id, a.url)
        lessons.append(OfflineLesson(lesson=detail, exercises=exercises))
    for asset_id in links:
        asset = await repo.get(AudioAsset, asset_id)
        sizes[asset_id] = asset.size_bytes if asset else None
    body = [lesson.model_dump(mode="json") for lesson in lessons]
    version = hashlib.sha256(
        json.dumps(_stable(body), sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()[:16]
    return ChapterPack(
        module_id=module.id,
        module_title=module.title,
        course_id=course.id,
        course_title=course.title,
        cefr_level=course.cefr_level,
        version=version,
        generated_at=datetime.now(UTC),
        lessons=lessons,
        audio=[AudioFile(id=i, url=url, size_bytes=sizes.get(i)) for i, url in links.items()],
        size_bytes=sum(s or 0 for s in sizes.values()),
    )


@router.get(
    "/chapters/{module_id}",
    response_model=ChapterPack,
    summary="A chapter's lessons, exercises and answer keys for offline use",
)
async def get_chapter_pack(
    module_id: uuid.UUID, _: CurrentUser, session: DbSession, request: Request
) -> ChapterPack:
    pack = await chapter_pack(session, request.app.state.settings, module_id)
    if pack is None:
        raise not_found("Chapter")
    return pack


@router.get(
    "/chapters/{module_id}/version",
    response_model=ChapterVersion,
    summary="Whether a downloaded chapter is current",
)
async def get_chapter_version(
    module_id: uuid.UUID, _: CurrentUser, session: DbSession, request: Request
) -> ChapterVersion:
    pack = await chapter_pack(session, request.app.state.settings, module_id)
    if pack is None:
        raise not_found("Chapter")
    return ChapterVersion(module_id=pack.module_id, version=pack.version)
