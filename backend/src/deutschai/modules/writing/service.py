"""Writing evaluation for one learner: checks, the AI call, the rubric checks, storage."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import AIGateway, CallContext, TaskResult
from deutschai.modules.ai.outputs import WritingEvaluation
from deutschai.modules.billing.public import UsageMeter
from deutschai.modules.identity.public import teaching_preferences
from deutschai.modules.learning.public import (
    graded_question_texts,
    unresolved_mistake_categories,
)
from deutschai.modules.tutor.public import touches_graded_question
from deutschai.modules.writing import assess
from deutschai.modules.writing.catalog import (
    FREE_TASK_ID,
    FREE_TYPES,
    Catalog,
    Rubric,
    WritingTask,
    catalog,
    free_task,
)
from deutschai.modules.writing.models import WritingSubmission
from deutschai.modules.writing.schemas import (
    PRACTICE_NOTE,
    CriterionOut,
    Length,
    RubricOut,
    RubricSummary,
    Score,
    ScoredCriterionOut,
    SubmissionOut,
    SubmissionSummary,
    WritingTaskOut,
)
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.pagination import PageParams, keyset_page

LANGUAGE_NAMES = {"en": "English", "hi": "Hindi", "ml": "Malayalam", "ta": "Tamil", "te": "Telugu"}
CATEGORY_NAMES = {
    "gender": "noun gender",
    "case": "case",
    "adjective_ending": "adjective endings",
    "verb_position": "word order",
    "conjugation": "verb forms",
    "preposition": "prepositions",
    "spelling": "spelling",
    "vocabulary": "vocabulary",
    "other": "other",
}
GRADED_WINDOW_HOURS = 6
LEVEL_NOTE = "The AI's estimate of the level this text shows on its own, not a certified level."


def rubric_summary(rubric: Rubric) -> RubricSummary:
    return RubricSummary(
        id=rubric.spec.id,
        version=rubric.spec.version,
        title=rubric.spec.title,
        basis=rubric.spec.basis,
        validated=rubric.spec.validated_by is not None,
        max_points=rubric.max_points,
    )


def rubric_out(rubric: Rubric) -> RubricOut:
    return RubricOut(
        **rubric_summary(rubric).model_dump(),
        exam=rubric.spec.exam,
        criteria=[
            CriterionOut(id=c.id, name=c.name, max=c.max, bands=c.bands, assesses=list(c.assesses))
            for c in rubric.spec.criteria
        ],
    )


def task_out(task: WritingTask, cat: Catalog) -> WritingTaskOut:
    return WritingTaskOut(
        id=task.id,
        exam=task.exam,
        level=task.level,
        text_type=task.text_type,
        tone=task.tone,
        title=task.title,
        instructions=task.instructions,
        prompt_de=task.prompt_de,
        content_points=list(task.content_points),
        min_words=task.min_words,
        max_words=task.max_words,
        minutes=task.minutes,
        rubric=rubric_summary(cat.rubric(task.rubric)),
        reviewed=task.reviewed_by is not None,
    )


def _words(task: WritingTask) -> str:
    middle = round((task.min_words + task.max_words) / 2, -1)
    return f"about {middle:.0f} words ({task.min_words} to {task.max_words})"


class WritingService:
    def __init__(
        self,
        session: AsyncSession,
        gateway: AIGateway,
        user_id: uuid.UUID,
        request_id: str | None = None,
        cat: Catalog | None = None,
        meter: UsageMeter | None = None,
    ) -> None:
        self.meter = meter  # plan allowances: each evaluated text is a correction
        self.session = session
        self.gateway = gateway
        self.user_id = user_id
        self.request_id = request_id
        self.catalog = cat or catalog()

    # --- reading -----------------------------------------------------------------------------

    async def _own(self, submission_id: uuid.UUID) -> WritingSubmission:
        row = await self.session.scalar(
            select(WritingSubmission).where(
                WritingSubmission.id == submission_id, WritingSubmission.user_id == self.user_id
            )
        )
        if row is None:
            raise not_found("Submission")
        return row

    def _task_for(self, row: WritingSubmission) -> WritingTask:
        if row.task_id == FREE_TASK_ID:
            kind = next(
                (k for k, (label, _) in FREE_TYPES.items() if label == row.text_type),
                "short_text",
            )
            return free_task(kind, row.level)  # type: ignore[arg-type]
        task = self.catalog.tasks.get(row.task_id)
        if task is None:  # a retired task: rebuild a minimal view from the row
            return free_task("short_text", row.level).model_copy(  # type: ignore[arg-type]
                update={"id": row.task_id, "title": "A retired task", "rubric": row_key(row)}
            )
        return task

    async def out(self, row: WritingSubmission) -> SubmissionOut:
        evaluation = WritingEvaluation.model_validate(row.evaluation)
        rubric = self.catalog.rubrics.get(row_key(row))
        task = self._task_for(row)
        if rubric is None:
            raise conflict("rubric_unavailable", "The rubric of this submission is unavailable")
        scored = assess.check(rubric, evaluation)
        gate = assess.total(rubric, scored)
        previous = None
        if row.parent_id is not None:
            parent = await self.session.get(WritingSubmission, row.parent_id)
            if parent is not None and parent.user_id == self.user_id:
                previous = parent.points
        return SubmissionOut(
            id=row.id,
            created_at=row.created_at,
            parent_id=row.parent_id,
            task=task_out(task, self.catalog),
            text=row.text,
            length=Length(
                words=row.word_count,
                min_words=task.min_words,
                max_words=task.max_words,
                within=task.min_words <= row.word_count <= task.max_words,
            ),
            score=Score(
                points=row.points,
                max_points=row.max_points,
                percent=round(100 * row.points / row.max_points),
                note=PRACTICE_NOTE,
                off_task=gate.gated,
            ),
            criteria=[ScoredCriterionOut(**s.__dict__) for s in scored],
            categories=assess.category_percentages(rubric, scored),
            content_points=evaluation.content_points,
            errors=evaluation.errors,
            corrected_text=evaluation.corrected_text,
            improved_text=evaluation.improved_text,
            strengths=evaluation.strengths,
            improvements=evaluation.improvements,
            level_estimate=evaluation.level_estimate,
            level_estimate_note=LEVEL_NOTE,
            summary=evaluation.summary,
            exercises=evaluation.exercises,
            ai_generated=True,
            model=row.model,
            prompt_version=row.prompt_version,
            previous_points=previous,
        )

    async def get(self, submission_id: uuid.UUID) -> SubmissionOut:
        return await self.out(await self._own(submission_id))

    async def history(self, params: PageParams) -> tuple[list[SubmissionSummary], str | None]:
        stmt = select(WritingSubmission).where(WritingSubmission.user_id == self.user_id)
        rows, cursor = await keyset_page(
            self.session, stmt, [WritingSubmission.created_at, WritingSubmission.id], params
        )
        return [
            SubmissionSummary(
                id=r.id,
                task_id=r.task_id,
                title=self._task_for(r).title,
                exam=r.exam,
                level=r.level,
                created_at=r.created_at,
                points=r.points,
                max_points=r.max_points,
                parent_id=r.parent_id,
            )
            for r in rows
        ], cursor

    async def delete(self, submission_id: uuid.UUID) -> None:
        row = await self._own(submission_id)
        await self.session.execute(delete(WritingSubmission).where(WritingSubmission.id == row.id))
        await self.session.commit()

    # --- evaluating --------------------------------------------------------------------------

    async def submit(
        self,
        task_id: str,
        text: str,
        text_type: str | None,
        parent_id: uuid.UUID | None,
    ) -> SubmissionOut:
        prefs = await teaching_preferences(self.session, self.user_id)
        if task_id == FREE_TASK_ID:
            if text_type is None:
                raise AppError(
                    status=422,
                    code="writing_text_type_required",
                    title="Choose what kind of text you wrote",
                )
            task = free_task(text_type, prefs.level)
        else:
            found = self.catalog.tasks.get(task_id)
            if found is None:
                raise not_found("Writing task")
            task = found
        if parent_id is not None:
            parent = await self._own(parent_id)
            if parent.task_id != task.id:
                raise conflict(
                    "writing_wrong_parent",
                    "A rewrite must be for the same task",
                    "Start a new text for a different task.",
                )
        words = assess.word_count(text)
        if words < max(5, task.min_words // 2):
            raise AppError(
                status=422,
                code="writing_too_short",
                title="This text is too short to assess",
                detail=f"Write at least {task.min_words} words for this task (you have {words}).",
            )
        await self._check_scaffolding(text)
        if self.meter:
            await self.meter.check("writing_correction")
        rubric = self.catalog.rubric(task.rubric)
        variables = await self._variables(task, rubric, text, prefs.explanation_language.value)
        evaluation, result = await self.evaluate_checked(rubric, variables)
        scored = assess.check(rubric, evaluation)
        row = WritingSubmission(
            user_id=self.user_id,
            task_id=task.id,
            exam=task.exam,
            level=task.level.value,
            text_type=task.text_type,
            rubric_id=rubric.spec.id,
            rubric_version=rubric.spec.version,
            rubric_hash=rubric.hash,
            text=text,
            word_count=words,
            points=assess.total(rubric, scored).points,
            max_points=rubric.max_points,
            evaluation=evaluation.model_dump(mode="json"),
            provider=result.provider.value,
            model=result.model,
            prompt_version=f"{result.prompt_id}@{result.prompt_version}",
            parent_id=parent_id,
        )
        self.session.add(row)
        if self.meter:
            await self.meter.record("writing_correction")
        await self.session.flush()
        await self.session.refresh(row)
        await self.session.commit()
        return await self.out(row)

    async def _check_scaffolding(self, text: str) -> None:
        questions = await graded_question_texts(
            self.session,
            self.user_id,
            started_since=datetime.now(UTC) - timedelta(hours=GRADED_WINDOW_HOURS),
        )
        if touches_graded_question(text, questions):
            raise conflict(
                "writing_graded_question",
                "Finish your exercise first",
                "This looks like an answer to an exercise you're doing now. Submit the exercise "
                "first; you can practise the same text here afterwards.",
            )

    async def _variables(
        self, task: WritingTask, rubric: Rubric, text: str, language: str
    ) -> dict[str, str]:
        open_mistakes = await unresolved_mistake_categories(self.session, self.user_id)
        weak = [c for c, _ in sorted(open_mistakes.items(), key=lambda kv: -kv[1])[:2]]
        return variables_for(task, rubric, text, language, weak)

    async def evaluate_checked(
        self, rubric: Rubric, variables: dict[str, str]
    ) -> tuple[WritingEvaluation, TaskResult]:
        """The AI evaluation, checked against the rubric; one more call if the first answer
        doesn't fit it (a criterion missing, unknown or out of range)."""
        ctx = CallContext(
            feature="writing.evaluate", user_id=self.user_id, request_id=self.request_id
        )
        problem = ""
        for _ in range(2):
            result = await self.gateway.run("writing.evaluate", variables, ctx)
            evaluation = result.output
            if not isinstance(evaluation, WritingEvaluation):
                problem = "no structured evaluation"
                continue
            try:
                assess.check(rubric, evaluation)
            except assess.InvalidEvaluationError as exc:
                problem = str(exc)
                continue
            return evaluation, result
        raise AppError(
            status=502,
            code="writing_evaluation_invalid",
            title="The evaluation didn't follow the rubric",
            detail=f"Please try again. ({problem})",
        )


def row_key(row: WritingSubmission) -> str:
    return f"{row.rubric_id}@{row.rubric_version}"


def variables_for(
    task: WritingTask, rubric: Rubric, text: str, language: str, weak: list[str]
) -> dict[str, str]:
    """The evaluation prompt's variables. ``weak``: the learner's most frequent open mistake
    categories (checked exercise results), at most two."""
    newline = "\n"
    task_text = (
        task.prompt_de
        if task.id == FREE_TASK_ID
        else f"{task.prompt_de}{newline}({task.instructions})"
    )
    names = [CATEGORY_NAMES.get(c, c) for c in weak]
    return {
        "level": task.level.value,
        "language": LANGUAGE_NAMES.get(language, "English"),
        "task": task_text,
        "text_type": task.text_type,
        "register": task.tone,
        "word_range": _words(task),
        "content_points": (
            newline.join(f"- {p}" for p in task.content_points)
            if task.content_points
            else "(none: the text should work as a whole)"
        ),
        "rubric": rubric.render(),
        "weak_points": ", ".join(names) if names else "none known yet",
        "text": text,
    }
