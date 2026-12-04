"""Listening: the learner's listening lessons with their progress, and how far they have
listened to each recording (phase 12, docs/LISTENING.md)."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select

from deutschai.modules.content.public import listening_lessons
from deutschai.modules.identity import CurrentUser
from deutschai.modules.learning.models import AudioProgress, LessonProgress
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.types import CefrLevel

router = APIRouter(prefix="/v1", tags=["listening"])
# Heard to here (share of the recording) counts as listened to the end.
COMPLETE_SHARE = 0.9


class AudioProgressIn(BaseModel):
    position_ms: int = Field(ge=0, le=24 * 3600 * 1000)
    duration_ms: int = Field(gt=0, le=24 * 3600 * 1000)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)
    # True when a play starts from the beginning: counts a play.
    started: bool = False
    ended: bool = False


class AudioProgressOut(BaseModel):
    audio_asset_id: uuid.UUID
    plays: int
    position_ms: int
    max_position_ms: int
    last_rate: float
    completed: bool
    completed_at: datetime | None


class ListeningLessonOut(BaseModel):
    lesson_id: uuid.UUID
    title: str
    objective: str | None
    course_title: str
    cefr_level: CefrLevel
    estimated_minutes: int
    recordings: int
    duration_ms: int
    listened: int  # recordings heard to the end
    lesson_status: str  # not_started, in_progress or completed
    progress_percent: int


def _out(row: AudioProgress) -> AudioProgressOut:
    return AudioProgressOut(
        audio_asset_id=row.audio_asset_id,
        plays=row.plays,
        position_ms=row.position_ms,
        max_position_ms=row.max_position_ms,
        last_rate=row.last_rate,
        completed=row.completed_at is not None,
        completed_at=row.completed_at,
    )


@router.get(
    "/listening", response_model=list[ListeningLessonOut], summary="Listening lessons and progress"
)
async def listening(user: CurrentUser, session: DbSession) -> list[ListeningLessonOut]:
    lessons = await listening_lessons(session)
    audio_ids = {a for lesson in lessons for a in lesson.audio_ids}
    heard = set(
        (
            await session.scalars(
                select(AudioProgress.audio_asset_id).where(
                    AudioProgress.user_id == user.user_id,
                    AudioProgress.audio_asset_id.in_(audio_ids),
                    AudioProgress.completed_at.is_not(None),
                )
            )
        ).all()
    )
    progress = {
        p.lesson_id: p
        for p in (
            await session.scalars(
                select(LessonProgress).where(
                    LessonProgress.user_id == user.user_id,
                    LessonProgress.lesson_id.in_([lesson.id for lesson in lessons]),
                )
            )
        ).all()
    }
    out = []
    for lesson in lessons:
        p = progress.get(lesson.id)
        out.append(
            ListeningLessonOut(
                lesson_id=lesson.id,
                title=lesson.title,
                objective=lesson.objective,
                course_title=lesson.course_title,
                cefr_level=lesson.cefr_level,
                estimated_minutes=lesson.estimated_minutes,
                recordings=len(lesson.audio_ids),
                duration_ms=lesson.duration_ms,
                listened=sum(a in heard for a in lesson.audio_ids),
                lesson_status=p.status.value if p else "not_started",
                progress_percent=p.progress_percent if p else 0,
            )
        )
    return out


@router.get(
    "/audio-progress",
    response_model=list[AudioProgressOut],
    summary="How far you have listened to these recordings",
)
async def get_progress(
    user: CurrentUser, session: DbSession, asset_ids: str
) -> list[AudioProgressOut]:
    try:
        ids = [uuid.UUID(i) for i in asset_ids.split(",") if i][:100]
    except ValueError as exc:
        raise not_found("Recording") from exc
    rows = await session.scalars(
        select(AudioProgress).where(
            AudioProgress.user_id == user.user_id, AudioProgress.audio_asset_id.in_(ids)
        )
    )
    return [_out(r) for r in rows.all()]


@router.put(
    "/audio-progress/{asset_id}",
    response_model=AudioProgressOut,
    summary="Record listening progress (sent while playing and when a play ends)",
)
async def put_progress(
    asset_id: uuid.UUID, body: AudioProgressIn, user: CurrentUser, session: DbSession
) -> AudioProgressOut:
    lessons = await listening_lessons(session)
    if not any(asset_id in lesson.audio_ids for lesson in lessons):
        raise not_found("Recording")
    row = await session.get(AudioProgress, (user.user_id, asset_id))
    if row is None:
        row = AudioProgress(user_id=user.user_id, audio_asset_id=asset_id, plays=0,
                            position_ms=0, max_position_ms=0, last_rate=1.0)  # fmt: skip
        session.add(row)
    position = min(body.position_ms, body.duration_ms)
    row.plays += 1 if body.started else 0
    row.position_ms = 0 if body.ended else position
    row.max_position_ms = max(row.max_position_ms, position)
    row.last_rate = body.rate
    if row.completed_at is None and (
        body.ended or row.max_position_ms >= COMPLETE_SHARE * body.duration_ms
    ):
        row.completed_at = datetime.now(UTC)
    row.updated_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(row)
    return _out(row)
