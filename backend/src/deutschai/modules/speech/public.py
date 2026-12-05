"""What other modules may read from the speech module (ADR-001)."""

import uuid
from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.speech.api import Service as SpeechServiceDep
from deutschai.modules.speech.api import read_upload
from deutschai.modules.speech.catalog import catalog
from deutschai.modules.speech.models import SpeechAttempt
from deutschai.modules.speech.service import SpeechService, Upload
from deutschai.platform.activity import DayCounts, add, local_day, since_clause

__all__ = [
    "ExamSpeakingScore",
    "ExamSpeakingTask",
    "SpeechService",
    "SpeechServiceDep",
    "Upload",
    "ai_observed_error_categories",
    "daily_activity",
    "exam_speaking_task",
    "read_upload",
    "score_exam_speaking",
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
