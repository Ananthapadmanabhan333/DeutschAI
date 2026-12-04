"""What other modules may use from the learning module (ADR-001)."""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content.public import exercise_for_attempt
from deutschai.modules.learning.models import AttemptStatus, ExerciseAttempt

__all__ = ["graded_question_texts"]


async def graded_question_texts(
    session: AsyncSession, user_id: uuid.UUID, *, started_since: datetime
) -> list[tuple[str, ...]]:
    """The learner-visible content of every question in the learner's graded attempts that
    are still in progress, one tuple per question (its gap text or word tokens, else its prompt).

    The tutor uses this to keep its scaffolding rule: it does not answer graded questions
    while the learner is still answering them. Attempts started before ``started_since`` are
    treated as abandoned.
    """
    exercise_ids = await session.scalars(
        select(ExerciseAttempt.exercise_id)
        .where(
            ExerciseAttempt.user_id == user_id,
            ExerciseAttempt.status == AttemptStatus.IN_PROGRESS,
            ExerciseAttempt.started_at >= started_since,
        )
        .distinct()
    )
    texts: list[tuple[str, ...]] = []
    for exercise_id in exercise_ids.all():
        exercise = await exercise_for_attempt(session, exercise_id)
        if exercise is None:
            continue
        for question in exercise.questions:
            # Gap-fill and word-order prompts are generic instructions ("Fill the gap."); their
            # content is the gap text or the tokens. Other questions carry it in the prompt.
            parts: list[str] = []
            gap_text = question.payload.get("text")
            if isinstance(gap_text, str):
                parts.append(gap_text)
            tokens = question.payload.get("tokens")
            if isinstance(tokens, list):
                parts.append(" ".join(str(t) for t in tokens))
            texts.append(tuple(parts) if parts else (question.prompt,))
    return texts
