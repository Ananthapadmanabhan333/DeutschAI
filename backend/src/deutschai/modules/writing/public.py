"""What other modules may read from the writing module (ADR-001)."""

import uuid
from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import AIGateway
from deutschai.modules.writing.assess import word_count
from deutschai.modules.writing.catalog import catalog
from deutschai.modules.writing.models import WritingSubmission
from deutschai.modules.writing.service import WritingService
from deutschai.platform.activity import DayCounts, add, local_day, since_clause
from deutschai.platform.errors import AppError

__all__ = [
    "ExamWritingScore",
    "ExamWritingTask",
    "ai_observed_error_categories",
    "best_percent_by_level",
    "daily_activity",
    "exam_writing_task",
    "score_exam_text",
    "word_count",
]


@dataclass(frozen=True)
class ExamWritingTask:
    id: str
    title: str
    text_type: str
    prompt_de: str
    instructions: str
    content_points: list[str]
    min_words: int
    max_words: int
    rubric: str


def exam_writing_task(task_id: str) -> ExamWritingTask | None:
    task = catalog().tasks.get(task_id)
    if task is None:
        return None
    return ExamWritingTask(
        id=task.id,
        title=task.title,
        text_type=task.text_type,
        prompt_de=task.prompt_de,
        instructions=task.instructions,
        content_points=list(task.content_points),
        min_words=task.min_words,
        max_words=task.max_words,
        rubric=task.rubric,
    )


@dataclass(frozen=True)
class ExamWritingScore:
    # scored: evaluated on the rubric; too_short: below half the minimum length, scored 0;
    # unavailable: the AI evaluation failed, so the part can be scored again later.
    status: Literal["scored", "too_short", "unavailable"]
    share: float  # points / max points, 0 to 1 (0 unless scored)
    submission_id: uuid.UUID | None
    detail: str | None


async def score_exam_text(
    session: AsyncSession,
    gateway: AIGateway,
    user_id: uuid.UUID,
    request_id: str | None,
    task_id: str,
    text: str,
) -> ExamWritingScore:
    """Evaluates an exam text on its task's rubric, as a normal writing submission (so the
    learner finds the full feedback under Writing). Commits the session."""
    service = WritingService(session, gateway, user_id, request_id)
    try:
        out = await service.submit(task_id, text, None, None)
    except AppError as exc:
        if exc.code == "writing_too_short":
            return ExamWritingScore("too_short", 0.0, None, exc.detail)
        # The AI failed or the text can't be assessed right now: it can be scored again.
        return ExamWritingScore("unavailable", 0.0, None, exc.title)
    share = out.score.points / out.score.max_points if out.score.max_points else 0.0
    return ExamWritingScore("scored", share, out.id, None)


async def ai_observed_error_categories(
    session: AsyncSession, user_id: uuid.UUID, *, since: datetime
) -> dict[str, int]:
    """Error categories the AI found in the learner's writing since a date. AI observations,
    not verified facts: callers keep them apart from scored evidence and label them."""
    evaluations = await session.scalars(
        select(WritingSubmission.evaluation).where(
            WritingSubmission.user_id == user_id, WritingSubmission.created_at >= since
        )
    )
    counts: Counter[str] = Counter()
    for evaluation in evaluations.all():
        for error in evaluation.get("errors", []):
            category = error.get("category") if isinstance(error, dict) else None
            if isinstance(category, str):
                counts[category] += 1
    return dict(counts)


async def daily_activity(
    session: AsyncSession, user_id: uuid.UUID, tz: str, since: datetime | None = None
) -> DayCounts:
    """Texts written per local day, and how many were rewrites of an earlier text."""
    out: DayCounts = {}
    day = local_day(WritingSubmission.created_at, tz)
    mine = (
        WritingSubmission.user_id == user_id,
        since_clause(WritingSubmission.created_at, since),
    )
    add(
        out,
        await session.execute(select(day, func.count()).where(*mine).group_by(day)),
        "texts_written",
    )
    add(
        out,
        await session.execute(
            select(day, func.count())
            .where(*mine, WritingSubmission.parent_id.is_not(None))
            .group_by(day)
        ),
        "texts_rewritten",
    )
    return out


async def best_percent_by_level(session: AsyncSession, user_id: uuid.UUID) -> dict[str, float]:
    """The learner's best practice score per level, as a percentage of the rubric's points."""
    rows = await session.execute(
        select(
            WritingSubmission.level,
            func.max(
                100.0 * WritingSubmission.points / func.nullif(WritingSubmission.max_points, 0)
            ),
        )
        .where(WritingSubmission.user_id == user_id)
        .group_by(WritingSubmission.level)
    )
    return {level: float(best) for level, best in rows.all() if best is not None}
