"""Exercises and lessons: score answers on the server, record mistakes, track progress.

A quiz can be answered one question at a time (``answer``: immediate feedback, and the answer
is then fixed) or all at once (``submit``). Submitting finalises the attempt: questions that
were never answered score zero.
"""

import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from sqlalchemy.exc import IntegrityError

from deutschai.modules.content import public as content
from deutschai.modules.content.models import QuestionType
from deutschai.modules.content.scoring import InvalidResponseError, score, validate_response
from deutschai.modules.learning.models import (
    AttemptStatus,
    ExerciseAttempt,
    LearnerMistake,
    MistakeSource,
    ProgressStatus,
    QuestionResponse,
)
from deutschai.modules.learning.repository import LearningRepository
from deutschai.modules.learning.review import ReviewRepository
from deutschai.modules.learning.schemas import (
    AnswerResult,
    AttemptOut,
    LessonCompletion,
    ProgressOut,
    ResponseIn,
    ResponseOut,
)
from deutschai.platform.errors import AppError, conflict, not_found


def _clip(text: str | None, limit: int = 2000) -> str | None:
    """Fits text into the mistake columns (String(2000))."""
    return text if text is None or len(text) <= limit else text[: limit - 1] + "…"


def _describe(question: content.ScoringQuestion, value: dict[str, Any] | None) -> str | None:
    """Readable text for a response or answer, stored with mistakes for the error profile."""
    if value is None:
        return None
    options = {o["id"]: o["text"] for o in question.payload.get("options", [])}
    match question.type:
        case QuestionType.SINGLE_CHOICE:
            key = value.get("option_id") or value.get("correct_option_id")
            return options.get(str(key))
        case QuestionType.MULTIPLE_CHOICE:
            keys = value.get("option_ids") or value.get("correct_option_ids") or []
            return ", ".join(options.get(k, k) for k in keys)
        case QuestionType.GAP_FILL:
            gaps = value.get("gaps") or [v[0] for v in value.get("accepted", [])]
            return " | ".join(gaps)
        case QuestionType.WORD_ORDER:
            order = value.get("order") or (value.get("accepted_orders") or [[]])[0]
            return " ".join(order)
    return None


def percent(earned: int, maximum: int) -> Decimal:
    if not maximum:
        return Decimal(0)
    return (Decimal(earned) * 100 / Decimal(maximum)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


class LearningService:
    def __init__(self, repo: LearningRepository) -> None:
        self.repo = repo

    # --- attempts ---------------------------------------------------------------------------

    async def start_attempt(
        self, exercise_id: uuid.UUID, session_id: uuid.UUID | None
    ) -> tuple[ExerciseAttempt, bool]:
        """Returns (attempt, created). An unfinished attempt is resumed rather than duplicated."""
        exercise = await content.exercise_for_attempt(self.repo.session, exercise_id)
        if exercise is None:
            raise not_found("Exercise")
        if session_id is not None:
            session_row = await self.repo.get_session(session_id)
            if session_row is None:
                raise not_found("Learning session")
        existing = await self.repo.in_progress_attempt(exercise_id)
        if existing is not None:
            return existing, False
        try:
            async with self.repo.session.begin_nested():
                return await self.repo.create_attempt(exercise_id, session_id), True
        except IntegrityError:
            # A concurrent request created it first (one open attempt per exercise): resume it.
            existing = await self.repo.in_progress_attempt(exercise_id)
            if existing is None:
                raise
            return existing, False

    async def _open_attempt(
        self, attempt_id: uuid.UUID
    ) -> tuple[ExerciseAttempt, content.ScoringExercise]:
        attempt = await self.repo.get_attempt(attempt_id, for_update=True)
        if attempt is None:
            raise not_found("Attempt")
        if attempt.status is not AttemptStatus.IN_PROGRESS:
            raise conflict("attempt_already_submitted", "This attempt has already been submitted")
        exercise = await content.exercise_for_attempt(self.repo.session, attempt.exercise_id)
        if exercise is None:
            raise conflict("exercise_unavailable", "This exercise is no longer available", None)
        return attempt, exercise

    def _score(
        self, attempt: ExerciseAttempt, question: content.ScoringQuestion, raw: dict[str, Any]
    ) -> tuple[QuestionResponse, LearnerMistake | None]:
        try:
            cleaned = validate_response(question.type, raw)
        except InvalidResponseError as exc:
            raise AppError(
                status=400,
                code="invalid_response",
                title="A response does not match its question type",
                detail=f"question {question.id}: {exc}",
            ) from exc
        result = score(question.type, question.answer, question.points, cleaned)
        row = QuestionResponse(
            attempt_id=attempt.id,
            question_id=question.id,
            response=cleaned,
            is_correct=result.is_correct,
            points_awarded=result.points,
        )
        mistake = None
        if result.is_correct is False and question.error_category is not None:
            mistake = LearnerMistake(
                source=MistakeSource.EXERCISE,
                category=question.error_category,
                attempt_id=attempt.id,
                question_id=question.id,
                grammar_topic_id=question.grammar_topic_id,
                vocabulary_item_id=question.vocabulary_item_id,
                learner_text=_clip(_describe(question, cleaned)),
                expected_text=_clip(_describe(question, question.answer)),
            )
        return row, mistake

    async def answer(
        self, attempt_id: uuid.UUID, question_id: uuid.UUID, raw: dict[str, Any]
    ) -> AnswerResult:
        """Scores one question now and fixes the answer, for immediate feedback."""
        attempt, exercise = await self._open_attempt(attempt_id)
        question = next((q for q in exercise.questions if q.id == question_id), None)
        if question is None:
            raise AppError(
                status=400,
                code="unknown_question",
                title="This question is not part of the exercise",
            )
        answered = {r.question_id for r in await self.repo.responses(attempt.id)}
        if question.id in answered:
            raise conflict("question_already_answered", "This question has already been answered")
        row, mistake = self._score(attempt, question, raw)
        await self.repo.add_responses([row])
        await self.repo.add_mistakes([mistake] if mistake else [])
        if exercise.lesson_id is not None:
            await self.repo.record_progress(exercise.lesson_id, ProgressStatus.IN_PROGRESS, 0)
        return AnswerResult(
            question_id=question.id,
            response=row.response,
            is_correct=row.is_correct,
            points_awarded=row.points_awarded,
            correct_answer=question.answer,
            explanation=question.explanation,
        )

    async def submit(
        self, attempt_id: uuid.UUID, responses: list[ResponseIn], at: datetime | None = None
    ) -> AttemptOut:
        """Scores any remaining answers and finalises the attempt. ``at`` is when the learner
        handed it in, if not now (an exercise done offline and synced later)."""
        attempt, exercise = await self._open_attempt(attempt_id)
        questions = {q.id: q for q in exercise.questions}
        given = {r.question_id: r.response for r in responses}
        if set(given) - set(questions):
            raise AppError(
                status=400,
                code="unknown_question",
                title="A response refers to a question that is not in this exercise",
            )
        stored = {r.question_id: r for r in await self.repo.responses(attempt.id)}
        if set(given) & set(stored):
            raise conflict(
                "question_already_answered", "A question in this submission was already answered"
            )

        new_rows: list[QuestionResponse] = []
        mistakes: list[LearnerMistake] = []
        for question in exercise.questions:
            if question.id in stored:
                continue
            raw = given.get(question.id)
            if raw is None:
                # Unanswered: wrong, and nothing to review (even for free text).
                new_rows.append(
                    QuestionResponse(
                        attempt_id=attempt.id,
                        question_id=question.id,
                        response=None,
                        is_correct=False,
                        points_awarded=0,
                    )
                )
                continue
            row, mistake = self._score(attempt, question, raw)
            new_rows.append(row)
            if mistake:
                mistakes.append(mistake)
        await self.repo.add_responses(new_rows)
        await self.repo.add_mistakes(mistakes)

        rows = [*stored.values(), *new_rows]
        earned = sum(r.points_awarded for r in rows)
        maximum = sum(q.points for q in exercise.questions)
        points = {q.id: q.points for q in exercise.questions}
        pending_rows = [r for r in rows if r.is_correct is None]
        pending = len(pending_rows)
        attempt.status = AttemptStatus.SUBMITTED
        attempt.submitted_at = at or datetime.now(UTC)
        attempt.score_points = earned
        attempt.max_points = maximum
        attempt.score_percent = percent(earned, maximum)
        attempt.pending_review_count = pending
        # Answers awaiting a person can only add points. The result stays open (None) only if
        # full marks on them would reach the pass mark; otherwise the attempt has failed.
        best_case = percent(earned + sum(points[r.question_id] for r in pending_rows), maximum)
        if best_case < exercise.pass_mark_percent:
            attempt.passed = False
        else:
            attempt.passed = None if pending else True
        await self.repo.session.flush()
        if exercise.lesson_id is not None:
            await self.repo.record_progress(exercise.lesson_id, ProgressStatus.IN_PROGRESS, 0)
        return await self.view(attempt)

    async def view(self, attempt: ExerciseAttempt) -> AttemptOut:
        """The attempt; answers and explanations are included once a question is answered."""
        responses = await self.repo.responses(attempt.id)
        answers: dict[uuid.UUID, dict[str, Any] | None] = {}
        if responses:
            exercise = await content.exercise_for_attempt(self.repo.session, attempt.exercise_id)
            if exercise is not None:
                answers = {q.id: q.answer for q in exercise.questions}
        return AttemptOut(
            id=attempt.id,
            exercise_id=attempt.exercise_id,
            session_id=attempt.session_id,
            status=attempt.status,
            started_at=attempt.started_at,
            submitted_at=attempt.submitted_at,
            score_points=attempt.score_points,
            max_points=attempt.max_points,
            score_percent=attempt.score_percent,
            passed=attempt.passed,
            pending_review_count=attempt.pending_review_count,
            responses=[
                ResponseOut(
                    question_id=r.question_id,
                    response=r.response,
                    is_correct=r.is_correct,
                    points_awarded=r.points_awarded,
                    correct_answer=answers.get(r.question_id),
                )
                for r in responses
            ],
        )

    # --- lessons ----------------------------------------------------------------------------

    async def complete_lesson(
        self, lesson_id: uuid.UUID, at: datetime | None = None
    ) -> LessonCompletion:
        """Marks a lesson complete once each of its exercises has a passing attempt, and adds
        its words to the learner's reviews. Completing again changes nothing. ``at`` is when
        it happened, if not now (offline)."""
        requirements = await content.lesson_requirements(self.repo.session, lesson_id)
        if requirements is None:
            raise not_found("Lesson")
        passed = await self.repo.passed_exercise_ids(list(requirements.exercise_ids))
        remaining = [e for e in requirements.exercise_ids if e not in passed]
        if remaining:
            raise AppError(
                status=409,
                code="lesson_not_finished",
                title="Pass this lesson's exercises first",
                detail=(
                    f"{len(remaining)} of {len(requirements.exercise_ids)} exercises still to pass"
                ),
                extra={"remaining_exercise_ids": [str(e) for e in remaining]},
            )
        progress = await self.repo.record_progress(lesson_id, ProgressStatus.COMPLETED, 100, at)
        added = await ReviewRepository(self.repo.session, self.repo.user_id).add_cards(
            list(requirements.vocabulary_item_ids)
        )
        return LessonCompletion(
            progress=ProgressOut.model_validate(progress), review_cards_added=added
        )
