"""What other modules may read from the speech module (ADR-001)."""

import uuid
from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.speech.api import Service as SpeechServiceDep
from deutschai.modules.speech.api import SpeechStore, read_upload
from deutschai.modules.speech.catalog import catalog
from deutschai.modules.speech.models import SpeechAttempt, SpeechConsent
from deutschai.modules.speech.service import SpeechService, Upload
from deutschai.platform.activity import DayCounts, UserDays, add, local_day, since_clause, user_days
from deutschai.platform.storage import ObjectStore

__all__ = [
    "ExamSpeakingScore",
    "ExamSpeakingTask",
    "SpeechService",
    "SpeechServiceDep",
    "SpeechStore",
    "Upload",
    "active_user_days",
    "ai_observed_error_categories",
    "consent_state",
    "daily_activity",
    "delete_user_recordings",
    "exam_speaking_task",
    "read_upload",
    "report_context",
    "score_exam_speaking",
    "speaking_task_days",
]

# Points for a content point the AI heard covered, partly covered or missing.
CONTENT_POINT_CREDIT = {"covered": 1.0, "partly": 0.5, "missing": 0.0}


@dataclass(frozen=True)
class ExamSpeakingTask:
    id: str
    title: str
    prompt_de: str
    instructions: str
    content_points: list[str]
    prep_seconds: int
    max_seconds: int


def exam_speaking_task(task_id: str) -> ExamSpeakingTask | None:
    task = catalog().task(task_id)
    if task is None:
        return None
    return ExamSpeakingTask(
        id=task.id,
        title=task.title,
        prompt_de=task.prompt_de,
        instructions=task.instructions,
        content_points=list(task.content_points),
        prep_seconds=task.prep_seconds,
        max_seconds=task.max_seconds,
    )


@dataclass(frozen=True)
class ExamSpeakingScore:
    # scored: the AI checked which task points were covered; no_speech: nothing usable was
    # heard (scored 0); unavailable: the AI check failed (the transcript is kept).
    status: Literal["scored", "no_speech", "unavailable"]
    share: float  # share of the task points covered, 0 to 1
    attempt_id: uuid.UUID
    transcript: str


async def score_exam_speaking(
    service: SpeechService, task_id: str, upload: Upload
) -> ExamSpeakingScore:
    """Records and assesses an exam answer as a speaking-task attempt (so it appears in the
    learner's speaking history). The practice score is the share of the task's points the AI
    heard covered: it is not an examiner's judgement of pronunciation or grammar."""
    out = await service.attempt_task(task_id, upload)
    if out.outcome != "scored":
        return ExamSpeakingScore("no_speech", 0.0, out.id, out.transcript)
    if out.feedback is None:
        return ExamSpeakingScore("unavailable", 0.0, out.id, out.transcript)
    points = out.feedback.content_points
    share = sum(CONTENT_POINT_CREDIT[p.status] for p in points) / len(points) if points else 0.0
    return ExamSpeakingScore("scored", share, out.id, out.transcript)


async def ai_observed_error_categories(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime
) -> dict[str, int]:
    """Error categories the AI found in the learner's spoken answers since a date. AI
    observations, not verified facts: callers keep them apart from scored evidence."""
    rows = await session.scalars(
        select(SpeechAttempt.feedback).where(
            SpeechAttempt.user_id == user_id,
            SpeechAttempt.created_at >= since,
            SpeechAttempt.feedback.is_not(None),
        )
    )
    counts: Counter[str] = Counter()
    for feedback in rows.all():
        for c in (feedback or {}).get("corrections", []):
            category = c.get("category") if isinstance(c, dict) else None
            if isinstance(category, str):
                counts[category] += 1
    return dict(counts)


async def daily_activity(
    session: AsyncSession, user_id: uuid.UUID, tz: str, since: datetime | None = None
) -> DayCounts:
    """Speaking per local day: sentences read or repeated, and spoken answers to tasks. Only
    attempts where speech was heard count."""
    out: DayCounts = {}
    day = local_day(SpeechAttempt.created_at, tz)
    mine = (
        SpeechAttempt.user_id == user_id,
        SpeechAttempt.outcome != "no_speech",
        since_clause(SpeechAttempt.created_at, since),
    )
    add(
        out,
        await session.execute(
            select(day, func.count()).where(*mine, SpeechAttempt.kind != "task").group_by(day)
        ),
        "sentences_spoken",
    )
    add(
        out,
        await session.execute(
            select(day, func.count()).where(*mine, SpeechAttempt.kind == "task").group_by(day)
        ),
        "speaking_tasks",
    )
    return out


async def report_context(
    session: AsyncSession, user_id: uuid.UUID, attempt_id: uuid.UUID
) -> dict[str, Any] | None:
    """What a report on speaking feedback needs: what was expected, what the recogniser heard,
    the scores and feedback, and the models. No audio. None if the attempt isn't the
    learner's."""
    row = await session.get(SpeechAttempt, attempt_id)
    if row is None or row.user_id != user_id:
        return None
    return {
        "provider": None,
        "model": row.feedback_model,
        "prompt_version": row.feedback_prompt_version,
        "stt_model": row.stt_model,
        # Sentences have a target text; spoken tasks are named by their catalogue item.
        "input": row.target_text or f"Speaking task {row.item_id}",
        "transcript": row.transcript,
        "output": {"result": row.result, "feedback": row.feedback},
        "kind": row.kind,
        "item_id": row.item_id,
        "created_at": row.created_at.isoformat(),
    }


@dataclass(frozen=True)
class ConsentState:
    processing: bool
    keep_recordings: bool
    version: int
    updated_at: datetime


async def consent_state(session: AsyncSession, user_id: uuid.UUID) -> ConsentState | None:
    """The learner's voice-processing consent, if they ever answered (support console)."""
    row = await session.get(SpeechConsent, user_id)
    if row is None:
        return None
    return ConsentState(row.processing, row.keep_recordings, row.version, row.updated_at)


async def active_user_days(session: AsyncSession, tz: str, since: datetime) -> UserDays:
    """Learners and the local days they recorded anything (product analytics)."""
    return await user_days(session, SpeechAttempt.user_id, SpeechAttempt.created_at, tz, since)


async def speaking_task_days(session: AsyncSession, tz: str, since: datetime) -> UserDays:
    """Learners and the local days they answered a speaking task: production practice, as
    opposed to repeating a model sentence."""
    return await user_days(
        session,
        SpeechAttempt.user_id,
        SpeechAttempt.created_at,
        tz,
        since,
        SpeechAttempt.kind == "task",
    )


async def delete_user_recordings(store: ObjectStore, user_id: uuid.UUID) -> int:
    """Deletes every recording file of a learner whose account is being deleted. The hourly
    purge removes any it misses, as files without an attempt."""
    keys = await store.keys(f"recordings/{user_id}/")
    for key in keys:
        await store.delete(key)
    return len(keys)
