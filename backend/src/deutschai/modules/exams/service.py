"""Mock exams, practice, readiness, reported results and checkpoints (docs/EXAMS.md).

Timing is server-authoritative (PRD EXM-NFR-02): a mock block's deadline is set here when it
starts, answers saved after the deadline are refused, and a block found past its deadline is
closed with what was saved. A reload or a lost connection keeps the remaining time, because the
client only ever counts down to the server's deadline.
"""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any, Literal

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import AIGateway
from deutschai.modules.billing.public import UsageMeter
from deutschai.modules.content.public import (
    BlueprintFile,
    ExamAudio,
    PaperPart,
    PublishedPaper,
    blueprints,
    exam_audio,
    exam_audio_link,
    exam_paper,
    published_exam_paper,
    published_exam_papers,
)
from deutschai.modules.exams import schemas as s
from deutschai.modules.exams import scoring
from deutschai.modules.exams.models import (
    AttemptBlock,
    Calibration,
    Checkpoint,
    ExamAttempt,
    ExamPlan,
    ReportedResult,
)
from deutschai.modules.identity.public import learning_goals
from deutschai.modules.speech.public import (
    SpeechService,
    Upload,
    exam_speaking_task,
    score_exam_speaking,
)
from deutschai.modules.writing.public import exam_writing_task, score_exam_text
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError, conflict, not_found

# Answers may arrive this long after the deadline (a save sent just before it).
GRACE = timedelta(seconds=10)
PRACTICE_BLOCK = "practice"
SPRINT_DAYS = 28
FINAL_DAYS = 2
TEXTS = "_texts"  # writing texts, inside a block's answers: {part_key: text}


def _bad(code: str, title: str, detail: str | None = None) -> AppError:
    return AppError(status=422, code=code, title=title, detail=detail)


def blueprint_or_404(key: str) -> BlueprintFile:
    found = blueprints().get(key)
    if found is None:
        raise not_found("Exam format")
    return found


def blueprint_out(bp: BlueprintFile, papers: int) -> s.BlueprintOut:
    modules = []
    for m in bp.modules:
        block = bp.block_of(m.key)
        modules.append(
            s.BlueprintModuleOut(
                key=m.key,
                title=m.title,
                skill=m.skill,
                reported_max=m.reported_max,
                minutes=block.minutes,
                block=block.key,
                parts=[
                    s.BlueprintPartOut(
                        key=p.key,
                        title=p.title,
                        task=p.task,
                        description=p.description,
                        items=p.items,
                        points=p.points,
                        max_points=p.max_points,
                        plays=p.plays,
                        preparation_minutes=p.preparation_minutes,
                    )
                    for p in m.parts
                ],
                unscored_criteria=[name for name, _ in m.module_criteria],
            )
        )
    return s.BlueprintOut(
        id=bp.id,
        key=bp.key,
        certifier=bp.certifier,
        level=bp.level,
        exam_name=bp.exam_name,
        short_name=bp.short_name,
        official_url=bp.official_url,
        modular=bp.modular,
        speaking_format=bp.speaking_format,
        total_minutes=sum(b.minutes for b in bp.blocks),
        blocks=[s.BlueprintBlockOut.model_validate(b) for b in bp.blocks],
        modules=modules,
        pass_rules=[s.BlueprintPassRuleOut.model_validate(r) for r in bp.pass_rules],
        verification=s.BlueprintVerificationOut(
            checked_on=bp.verification.checked_on,
            sources=bp.verification.sources,
            confirmed=bp.verification.confirmed,
            to_confirm=bp.verification.to_confirm,
            signed_off=bp.verification.signed_off_by is not None,
        ),
        papers=papers,
    )


def exam_phase(exam_date: date | None, today: date) -> tuple[int | None, s.Phase | None]:
    if exam_date is None:
        return None, None
    days = (exam_date - today).days
    if days < 0:
        return days, "after_exam"
    if days <= FINAL_DAYS:
        return days, "final_days"
    if days <= SPRINT_DAYS:
        return days, "sprint"
    return days, "preparing"


@dataclass
class _Ctx:
    """An attempt with its paper, blueprint and block rows, loaded once per request."""

    attempt: ExamAttempt
    paper: PublishedPaper
    blueprint: BlueprintFile
    rows: dict[str, AttemptBlock]
    audio: dict[uuid.UUID, ExamAudio]

    @property
    def mock(self) -> bool:
        return self.attempt.mode == "mock"

    def block_keys(self) -> list[str]:
        if not self.mock:
            return [PRACTICE_BLOCK]
        return [
            b.key
            for b in self.blueprint.blocks
            if any(m in self.attempt.modules for m in b.modules)
        ]

    def block_modules(self, block_key: str) -> list[str]:
        if block_key == PRACTICE_BLOCK:
            return list(self.attempt.modules)
        block = next(b for b in self.blueprint.blocks if b.key == block_key)
        return [m for m in block.modules if m in self.attempt.modules]

    def parts(self, module_key: str) -> list[PaperPart]:
        module = self.paper.body.module(module_key)
        if module is None:
            return []
        if self.attempt.part_key is not None:
            return [p for p in module.parts if p.key == self.attempt.part_key]
        return list(module.parts)

    def block_of_part(self, part_key: str) -> tuple[str, str] | None:
        """(block key, module key) of a part included in this attempt."""
        for block_key in self.block_keys():
            for module_key in self.block_modules(block_key):
                if any(p.key == part_key for p in self.parts(module_key)):
                    return block_key, module_key
        return None

    def uses_synthetic_audio(self) -> bool:
        ids = {a.asset_id for m in self.attempt.modules for p in self.parts(m) for a in p.audio}
        return any(self.audio[i].synthetic for i in ids if i in self.audio)


class ExamService:
    def __init__(
        self,
        session: AsyncSession,
        settings: Settings,
        user_id: uuid.UUID,
        *,
        gateway: AIGateway | None = None,
        request_id: str | None = None,
        now: datetime | None = None,
        meter: UsageMeter | None = None,
    ) -> None:
        # Plan allowances (docs/BILLING.md): modules taken in mock exams, per exam.
        self.meter = meter
        self.session = session
        self.settings = settings
        self.user_id = user_id
        self.gateway = gateway
        self.request_id = request_id
        # One instant per request, so a deadline is exactly the block's minutes after its start.
        self.now = now or datetime.now(UTC)

    # --- formats and papers ----------------------------------------------------------------

    async def list_blueprints(self) -> list[s.BlueprintOut]:
        papers = await published_exam_papers(self.session)
        counts: dict[str, int] = defaultdict(int)
        for p in papers:
            counts[p.blueprint.split("@")[0]] += 1
        return [
            blueprint_out(bp, counts[bp.id])
            for bp in sorted(blueprints().latest.values(), key=lambda b: (b.level, b.certifier))
        ]

    async def get_blueprint(self, blueprint_id: str) -> s.BlueprintOut:
        bp = blueprint_or_404(blueprint_id)
        papers = await published_exam_papers(self.session, [bp.id])
        return blueprint_out(bp, len(papers))

    async def papers(self, blueprint_id: str | None) -> list[s.ExamPaperSummary]:
        papers = await published_exam_papers(self.session, [blueprint_id] if blueprint_id else None)
        attempts = (
            await self.session.scalars(
                select(ExamAttempt).where(
                    ExamAttempt.user_id == self.user_id, ExamAttempt.status == "completed"
                )
            )
        ).all()
        audio = await exam_audio(self.session, [i for p in papers for i in p.body.audio_ids()])
        out = []
        for paper in papers:
            bp = blueprints().get(paper.blueprint)
            if bp is None:
                continue
            mine = [a for a in attempts if a.paper_id == paper.id]
            out.append(
                s.ExamPaperSummary(
                    id=paper.id,
                    title=paper.title,
                    blueprint_id=bp.id,
                    short_name=bp.short_name,
                    cefr_level=paper.cefr_level,
                    synthetic_voices=any(
                        audio[i].synthetic for i in paper.body.audio_ids() if i in audio
                    ),
                    mocks_taken=sum(1 for a in mine if a.mode == "mock"),
                    practised_parts=sorted(
                        {f"{a.modules[0]}.{a.part_key}" for a in mine if a.mode == "practice"}
                    ),
                )
            )
        return out

    # --- plan --------------------------------------------------------------------------------

    async def plan(self) -> s.ExamPlanOut:
        row = await self.session.get(ExamPlan, self.user_id)
        goals = await learning_goals(self.session, self.user_id)
        suggested = None
        if goals.target_exam and goals.target_level:
            candidate = f"{goals.target_exam}_{goals.target_level.value.lower()}"
            suggested = candidate if blueprints().get(candidate) else None
        if row is None:
            days, phase = exam_phase(goals.exam_date if suggested else None, self.now.date())
            return s.ExamPlanOut(
                blueprint_id=None,
                short_name=None,
                exam_date=None,
                focus_modules=[],
                days_left=None,
                phase=None,
                suggested_blueprint_id=suggested,
            )
        bp = blueprints().get(row.blueprint_id)
        days, phase = exam_phase(row.exam_date, self.now.date())
        return s.ExamPlanOut(
            blueprint_id=row.blueprint_id,
            short_name=bp.short_name if bp else None,
            exam_date=row.exam_date,
            focus_modules=list(row.focus_modules),
            days_left=days,
            phase=phase,
            suggested_blueprint_id=suggested,
        )

    async def set_plan(self, body: s.ExamPlanIn) -> s.ExamPlanOut:
        bp = blueprint_or_404(body.blueprint_id)
        keys = {m.key for m in bp.modules}
        if unknown := set(body.focus_modules) - keys:
            raise _bad(
                "exam_unknown_module",
                "That exam has no such module",
                f"{bp.short_name} modules: {', '.join(m.key for m in bp.modules)}; "
                f"not {', '.join(sorted(unknown))}.",
            )
        if set(body.focus_modules) == keys:
            body = body.model_copy(update={"focus_modules": []})
        row = await self.session.get(ExamPlan, self.user_id)
        if row is None:
            row = ExamPlan(user_id=self.user_id)
            self.session.add(row)
        row.blueprint_id = bp.id
        row.exam_date = body.exam_date
        row.focus_modules = [m.key for m in bp.modules if m.key in body.focus_modules]
        await self.session.commit()
        return await self.plan()

    # --- attempts: loading -------------------------------------------------------------------

    async def _ctx(self, attempt_id: uuid.UUID) -> _Ctx:
        attempt = await self.session.get(ExamAttempt, attempt_id)
        if attempt is None or attempt.user_id != self.user_id:
            raise not_found("Exam attempt")
        paper = await exam_paper(self.session, attempt.paper_id)
        bp = blueprints().get(attempt.blueprint)
        if paper is None or bp is None:
            raise not_found("Exam paper")
        rows = {
            r.block_key: r
            for r in (
                await self.session.scalars(
                    select(AttemptBlock).where(AttemptBlock.attempt_id == attempt.id)
                )
            ).all()
        }
        audio = await exam_audio(self.session, paper.body.audio_ids())
        ctx = _Ctx(attempt, paper, bp, rows, audio)
        await self._close_expired(ctx)
        return ctx

    def _expired(self, row: AttemptBlock) -> bool:
        return (
            row.submitted_at is None
            and row.deadline_at is not None
            and self.now > row.deadline_at + GRACE
        )

    async def _close_expired(self, ctx: _Ctx) -> None:
        if ctx.attempt.status != "in_progress":
            return
        expired = [r for r in ctx.rows.values() if self._expired(r)]
        for row in expired:
            await self._score_block(ctx, row, closed_at=row.deadline_at)
        if expired:
            await self._maybe_complete(ctx)
            await self.session.commit()

    # --- attempts: starting ------------------------------------------------------------------

    async def start(self, body: s.ExamAttemptCreate) -> s.ExamAttemptOut:
        paper = await published_exam_paper(self.session, body.paper_id)
        if paper is None:
            raise not_found("Exam paper")
        bp = blueprints().get(paper.blueprint)
        if bp is None:
            raise not_found("Exam format")
        open_attempt = await self.session.scalar(
            select(ExamAttempt).where(
                ExamAttempt.user_id == self.user_id,
                ExamAttempt.status == "in_progress",
                ExamAttempt.mode == "mock",
            )
        )
        if body.mode == "mock":
            if open_attempt is not None:
                raise conflict(
                    "exam_mock_in_progress",
                    "Finish or end your current mock exam first",
                    "Only one mock exam runs at a time, so its clock stays honest.",
                )
            keys = [m.key for m in bp.modules]
            chosen = body.modules or keys
            if unknown := set(chosen) - set(keys):
                raise _bad(
                    "exam_unknown_module",
                    "That exam has no such module",
                    ", ".join(sorted(unknown)),
                )
            sections = [k for k in keys if k in chosen]
            if self.meter:
                await self.meter.check("mock_section", len(sections), scope=bp.key)
                await self.meter.record("mock_section", len(sections), scope=bp.key)
            attempt = ExamAttempt(
                user_id=self.user_id,
                paper_id=paper.id,
                blueprint=bp.key,
                mode="mock",
                modules=sections,
                status="in_progress",
            )
            self.session.add(attempt)
        else:
            module = bp.module(body.module_key or "")
            part = module.part(body.part_key or "") if module else None
            if module is None or part is None:
                raise _bad("exam_unknown_part", "Choose a part of this exam to practise")
            attempt = ExamAttempt(
                user_id=self.user_id,
                paper_id=paper.id,
                blueprint=bp.key,
                mode="practice",
                modules=[module.key],
                part_key=part.key,
                status="in_progress",
            )
            self.session.add(attempt)
            await self.session.flush()
            self.session.add(
                AttemptBlock(
                    attempt_id=attempt.id,
                    block_key=PRACTICE_BLOCK,
                    started_at=self.now,
                    answers={},
                    plays={},
                    scores={},
                )
            )
        await self.session.commit()
        return await self.get(attempt.id)

    async def start_block(self, attempt_id: uuid.UUID, block_key: str) -> s.ExamAttemptOut:
        ctx = await self._ctx(attempt_id)
        if not ctx.mock or ctx.attempt.status != "in_progress":
            raise conflict("exam_not_running", "This mock exam isn't running")
        keys = ctx.block_keys()
        if block_key not in keys:
            raise not_found("Exam block")
        if block_key in ctx.rows:
            return self._out(ctx)  # already started: same deadline, nothing reset
        for earlier in keys[: keys.index(block_key)]:
            row = ctx.rows.get(earlier)
            if row is None or row.submitted_at is None:
                raise conflict(
                    "exam_block_order",
                    "Finish the earlier part first",
                    "A mock runs its parts in the exam's order, like the real exam.",
                )
        block = next(b for b in ctx.blueprint.blocks if b.key == block_key)
        row = AttemptBlock(
            attempt_id=ctx.attempt.id,
            block_key=block_key,
            started_at=self.now,
            deadline_at=self.now + timedelta(minutes=block.minutes),
            answers={},
            plays={},
            scores={},
        )
        self.session.add(row)
        ctx.rows[block_key] = row
        await self.session.commit()
        return self._out(ctx)

    # --- attempts: answering -----------------------------------------------------------------

    def _open_row(self, ctx: _Ctx, block_key: str) -> AttemptBlock:
        if ctx.attempt.status != "in_progress":
            raise conflict("exam_not_running", "This attempt has ended")
        row = ctx.rows.get(block_key)
        if row is None:
            raise conflict("exam_block_not_started", "Start this part first")
        if row.submitted_at is not None:
            raise conflict(
                "exam_block_submitted",
                "This part is already handed in",
                "Answers can't change after a part is submitted or its time is up.",
            )
        return row

    async def save(self, attempt_id: uuid.UUID, block_key: str, body: s.ExamAnswersIn) -> datetime:
        ctx = await self._ctx(attempt_id)
        row = self._open_row(ctx, block_key)
        items = {i.id for m in ctx.block_modules(block_key) for p in ctx.parts(m) for i in p.items}
        writing = {
            p.key for m in ctx.block_modules(block_key) for p in ctx.parts(m) if p.writing_task_id
        }
        if unknown := (set(body.answers) - items) | (set(body.texts) - writing):
            raise _bad(
                "exam_unknown_item",
                "Some answers are for items not in this part",
                ", ".join(sorted(unknown)),
            )
        answers = dict(row.answers)
        answers.update(body.answers)
        if body.texts:
            answers[TEXTS] = {**answers.get(TEXTS, {}), **body.texts}
        row.answers = answers
        await self.session.commit()
        return self.now

    async def play(self, attempt_id: uuid.UUID, audio_id: str) -> s.ExamPlayOut:
        ctx = await self._ctx(attempt_id)
        found = None
        for block_key in ctx.block_keys():
            for module_key in ctx.block_modules(block_key):
                for part in ctx.parts(module_key):
                    for a in part.audio:
                        if a.id == audio_id:
                            found = (block_key, module_key, part, a)
        if found is None:
            raise not_found("Recording")
        block_key, module_key, part, ref = found
        if ref.asset_id not in ctx.audio:
            raise not_found("Recording")
        row = self._open_row(ctx, block_key) if ctx.mock else ctx.rows[PRACTICE_BLOCK]
        allowed = self._plays_allowed(ctx, module_key, part.key)
        used = int(row.plays.get(audio_id, 0))
        if allowed is not None and used >= allowed:
            raise conflict(
                "exam_plays_used",
                "You have heard this recording as often as the exam allows",
                f"In this part each recording plays {allowed} time{'s' if allowed > 1 else ''}.",
            )
        row.plays = {**row.plays, audio_id: used + 1}
        await self.session.commit()
        url, expires = exam_audio_link(self.settings, ref.asset_id)
        return s.ExamPlayOut(
            audio_id=audio_id,
            plays_used=used + 1,
            plays_left=None if allowed is None else allowed - used - 1,
            url=url,
            url_expires_at=expires,
        )

    def _plays_allowed(self, ctx: _Ctx, module_key: str, part_key: str) -> int | None:
        if not ctx.mock:
            return None
        module = ctx.blueprint.module(module_key)
        part = module.part(part_key) if module else None
        return part.plays if part else None

    async def speak(
        self, attempt_id: uuid.UUID, part_key: str, speech: SpeechService, upload: Upload
    ) -> s.ExamAttemptOut:
        ctx = await self._ctx(attempt_id)
        where = ctx.block_of_part(part_key)
        if where is None:
            raise not_found("Speaking part")
        block_key, module_key = where
        row = self._open_row(ctx, block_key)
        part = next(p for p in ctx.parts(module_key) if p.key == part_key)
        if part.speaking_task_id is None:
            raise not_found("Speaking part")
        previous = row.scores.get(part_key)
        if ctx.mock and previous and previous.get("status") not in ("no_speech", "unavailable"):
            raise conflict(
                "exam_already_answered",
                "You have already answered this part",
                "In a mock exam each speaking part is answered once.",
            )
        result = await score_exam_speaking(speech, part.speaking_task_id, upload)
        spec = self._part_spec(ctx, module_key, part_key)
        score = scoring.share_part_score(spec, result.share, result.status, None)
        row.scores = {
            **row.scores,
            part_key: score.to_json()
            | {"source_id": str(result.attempt_id), "transcript": result.transcript},
        }
        await self.session.commit()
        return self._out(ctx)

    def _part_spec(self, ctx: _Ctx, module_key: str, part_key: str) -> Any:
        module = ctx.blueprint.module(module_key)
        part = module.part(part_key) if module else None
        if part is None:
            raise not_found("Exam part")
        return part

    # --- attempts: submitting and scoring ----------------------------------------------------

    async def submit_block(self, attempt_id: uuid.UUID, block_key: str) -> s.ExamAttemptOut:
        ctx = await self._ctx(attempt_id)
        row = self._open_row(ctx, block_key)
        await self._score_block(ctx, row, closed_at=self.now)
        await self._maybe_complete(ctx)
        await self.session.commit()
        return self._out(ctx)

    async def _score_block(self, ctx: _Ctx, row: AttemptBlock, closed_at: datetime | None) -> None:
        scores = dict(row.scores)
        texts = row.answers.get(TEXTS, {})
        for module_key in ctx.block_modules(row.block_key):
            for part in ctx.parts(module_key):
                spec = self._part_spec(ctx, module_key, part.key)
                if spec.task in ("single_choice", "gap_fill"):
                    scores[part.key] = scoring.item_part_score(
                        spec, part.items, row.answers
                    ).to_json()
                elif spec.task == "writing":
                    scores[part.key] = await self._score_writing(spec, part, texts.get(part.key))
                elif part.key not in scores:
                    scores[part.key] = scoring.PartScore(
                        part.key, 0, spec.max_points, "not_answered"
                    ).to_json()
        row.scores = scores
        row.submitted_at = closed_at or self.now

    async def _score_writing(self, spec: Any, part: PaperPart, text: str | None) -> dict[str, Any]:
        if not text or not text.strip():
            return scoring.PartScore(part.key, 0, spec.max_points, "not_answered").to_json()
        if self.gateway is None or part.writing_task_id is None:
            return scoring.PartScore(
                part.key, 0, spec.max_points, "unavailable", "Writing can't be scored here."
            ).to_json()
        result = await score_exam_text(
            self.session, self.gateway, self.user_id, self.request_id, part.writing_task_id, text
        )
        score = scoring.share_part_score(spec, result.share, result.status, result.detail)
        return score.to_json() | {
            "source_id": str(result.submission_id) if result.submission_id else None
        }

    async def _maybe_complete(self, ctx: _Ctx) -> None:
        keys = ctx.block_keys()
        if not all(k in ctx.rows and ctx.rows[k].submitted_at is not None for k in keys):
            return
        ctx.attempt.status = "completed"
        ctx.attempt.completed_at = self.now
        ctx.attempt.result = await self._result(ctx)

    async def rescore(self, attempt_id: uuid.UUID) -> s.ExamAttemptOut:
        """Scores again the writing parts whose AI evaluation failed."""
        ctx = await self._ctx(attempt_id)
        changed = False
        for row in ctx.rows.values():
            if row.submitted_at is None:
                continue
            texts = row.answers.get(TEXTS, {})
            scores = dict(row.scores)
            for module_key in ctx.block_modules(row.block_key):
                for part in ctx.parts(module_key):
                    current = scores.get(part.key, {})
                    if part.writing_task_id and current.get("status") == "unavailable":
                        spec = self._part_spec(ctx, module_key, part.key)
                        scores[part.key] = await self._score_writing(
                            spec, part, texts.get(part.key)
                        )
                        changed = True
            row.scores = scores
        if changed and ctx.attempt.status == "completed":
            ctx.attempt.result = await self._result(ctx)
        await self.session.commit()
        return self._out(ctx)

    async def abandon(self, attempt_id: uuid.UUID) -> s.ExamAttemptOut:
        ctx = await self._ctx(attempt_id)
        if ctx.attempt.status == "in_progress":
            ctx.attempt.status = "abandoned"
            await self.session.commit()
        return self._out(ctx)

    async def _calibrated(self, blueprint_id: str) -> dict[str, Calibration]:
        rows = (
            await self.session.scalars(
                select(Calibration)
                .where(Calibration.blueprint_id == blueprint_id)
                .order_by(desc(Calibration.created_at))
            )
        ).all()
        latest: dict[str, Calibration] = {}
        for r in rows:
            latest.setdefault(r.module_key, r)
        return latest

    async def _result(self, ctx: _Ctx) -> dict[str, Any]:
        module_scores: dict[str, scoring.ModuleScore] = {}
        all_scores = {k: v for row in ctx.rows.values() for k, v in row.scores.items()}
        for module_key in ctx.attempt.modules:
            module = ctx.blueprint.module(module_key)
            if module is None:
                continue
            parts = [p for p in module.parts if ctx.attempt.part_key in (None, p.key)]
            part_scores = []
            for p in parts:
                raw = all_scores.get(p.key, {})
                part_scores.append(
                    scoring.PartScore(
                        p.key,
                        float(raw.get("points", 0)),
                        p.max_points,
                        raw.get("status", "pending"),
                        raw.get("detail"),
                    )
                )
            if ctx.mock:
                module_scores[module_key] = scoring.module_score(module, part_scores)
            else:
                # Practice: one part, reported as its own share.
                only = part_scores[0]
                module_scores[module_key] = scoring.ModuleScore(
                    module.key,
                    module.title,
                    only.points,
                    only.max_points,
                    round(100 * only.points / only.max_points) if only.max_points else 0,
                    only.status in scoring.FINAL,
                    part_scores,
                )
        repeat = False
        if ctx.mock:
            earlier = await self.session.scalar(
                select(ExamAttempt.id).where(
                    ExamAttempt.user_id == self.user_id,
                    ExamAttempt.paper_id == ctx.paper.id,
                    ExamAttempt.mode == "mock",
                    ExamAttempt.status == "completed",
                    ExamAttempt.id != ctx.attempt.id,
                    ExamAttempt.created_at < ctx.attempt.created_at,
                )
            )
            repeat = earlier is not None
        calibrated = await self._calibrated(ctx.blueprint.id)
        label: Literal["practice_estimate", "readiness_estimate"] = (
            "readiness_estimate"
            if ctx.mock
            and all(
                calibrated.get(k) is not None and calibrated[k].status == "calibrated"
                for k in ctx.attempt.modules
            )
            else "practice_estimate"
        )
        notes = [s.READINESS_ESTIMATE if label == "readiness_estimate" else s.PRACTICE_ESTIMATE]
        skills = {
            m.skill for k in ctx.attempt.modules if (m := ctx.blueprint.module(k)) is not None
        }
        if "writing" in skills:
            notes.append(s.WRITING_NOTE)
        if "speaking" in skills:
            notes.append(s.SPEAKING_NOTE)
        if "listening" in skills and ctx.uses_synthetic_audio():
            notes.append(s.VOICE_NOTE)
        if ctx.mock and any(
            (m := ctx.blueprint.module(k)) is not None and m.module_criteria
            for k in ctx.attempt.modules
        ):
            notes.append(s.UNSCORED_CRITERIA_NOTE)
        if repeat:
            notes.append(s.REPEAT_NOTE)
        notes.append(s.NON_AFFILIATION)
        outcomes = scoring.pass_outcomes(ctx.blueprint, module_scores) if ctx.mock else []
        return {
            "modules": {k: v.to_json() for k, v in module_scores.items()},
            "pass_rules": [o.to_json() for o in outcomes],
            "label": label,
            "counts_for_readiness": ctx.mock and not repeat,
            "notes": notes,
        }

    # --- attempts: output --------------------------------------------------------------------

    async def get(self, attempt_id: uuid.UUID) -> s.ExamAttemptOut:
        return self._out(await self._ctx(attempt_id))

    def _out(self, ctx: _Ctx) -> s.ExamAttemptOut:
        blocks = []
        for key in ctx.block_keys():
            row = ctx.rows.get(key)
            status: Literal["not_started", "in_progress", "submitted"] = (
                "not_started"
                if row is None
                else "submitted"
                if row.submitted_at is not None
                else "in_progress"
            )
            if ctx.mock:
                spec = next(b for b in ctx.blueprint.blocks if b.key == key)
                title, minutes = spec.title, spec.minutes
            else:
                part = ctx.parts(ctx.attempt.modules[0])
                module = ctx.blueprint.module(ctx.attempt.modules[0])
                spec_part = module.part(ctx.attempt.part_key or "") if module else None
                title = f"{module.title if module else ''} {spec_part.title if spec_part else ''}"
                minutes = None
                del part
            blocks.append(
                s.ExamBlockOut(
                    key=key,
                    title=title.strip(),
                    minutes=minutes,
                    status=status,
                    started_at=row.started_at if row else None,
                    deadline_at=row.deadline_at if row else None,
                    submitted_at=row.submitted_at if row else None,
                    modules=[self._module_out(ctx, m, row, status) for m in ctx.block_modules(key)],
                )
            )
        notes = [s.NON_AFFILIATION]
        if ctx.uses_synthetic_audio():
            notes.append(s.VOICE_NOTE)
        return s.ExamAttemptOut(
            id=ctx.attempt.id,
            mode=ctx.attempt.mode,  # type: ignore[arg-type]
            status=ctx.attempt.status,  # type: ignore[arg-type]
            paper_id=ctx.paper.id,
            paper_title=ctx.paper.title,
            blueprint_id=ctx.blueprint.id,
            short_name=ctx.blueprint.short_name,
            modules=list(ctx.attempt.modules),
            part_key=ctx.attempt.part_key,
            created_at=ctx.attempt.created_at,
            completed_at=ctx.attempt.completed_at,
            server_now=self.now,
            blocks=blocks,
            result=s.ExamResultOut.model_validate(ctx.attempt.result)
            if ctx.attempt.result
            else None,
            notes=notes,
        )

    def _module_out(
        self, ctx: _Ctx, module_key: str, row: AttemptBlock | None, status: str
    ) -> s.PaperModuleOut:
        module = ctx.blueprint.module(module_key)
        assert module is not None  # noqa: S101 (attempt modules come from the blueprint)
        visible = status != "not_started"  # nothing of a block is shown before it starts
        submitted = status == "submitted"
        answers = row.answers if row else {}
        texts = answers.get(TEXTS, {})
        scores = row.scores if row else {}
        parts = []
        for part in ctx.parts(module_key):
            spec = module.part(part.key)
            if spec is None:
                continue
            score = scores.get(part.key)
            parts.append(
                s.PaperPartOut(
                    key=part.key,
                    title=spec.title,
                    task=spec.task,
                    description=spec.description,
                    instructions=part.instructions if visible else None,
                    instructions_en=part.instructions_en if visible else None,
                    texts=[s.PaperTextOut(id=t.id, title=t.title, body=t.body) for t in part.texts]
                    if visible
                    else [],
                    audio=[
                        self._audio_out(ctx, row, spec.plays, a.id, a.asset_id, submitted)
                        for a in part.audio
                    ]
                    if visible
                    else [],
                    items=[
                        s.PaperItemOut(
                            id=i.id,
                            prompt=i.prompt,
                            text_id=i.text_id,
                            audio_id=i.audio_id,
                            options=[
                                s.PaperOptionOut(id=o.id, text=o.text, text_id=o.text_id)
                                for o in i.options
                            ]
                            if i.options
                            else None,
                            response=answers.get(i.id),
                            correct=scoring.check_item(spec.task, i, answers.get(i.id))
                            if submitted
                            else None,
                            answer=(i.correct or (i.accepted[0] if i.accepted else None))
                            if submitted
                            else None,
                            explanation=i.explanation if submitted else None,
                        )
                        for i in part.items
                    ]
                    if visible
                    else [],
                    writing=self._writing_out(part, texts.get(part.key)) if visible else None,
                    speaking=self._speaking_out(part, score) if visible else None,
                    score=s.ExamPartScoreOut(
                        points=score["points"],
                        max=score["max"],
                        status=score["status"],
                        detail=score.get("detail"),
                        source_id=score.get("source_id"),
                    )
                    if score and (submitted or spec.task == "speaking")
                    else None,
                )
            )
        return s.PaperModuleOut(key=module.key, title=module.title, skill=module.skill, parts=parts)

    def _audio_out(
        self,
        ctx: _Ctx,
        row: AttemptBlock | None,
        plays: int | None,
        audio_id: str,
        asset_id: uuid.UUID,
        submitted: bool,
    ) -> s.ExamAudioOut:
        asset = ctx.audio.get(asset_id)
        allowed = plays if ctx.mock else None
        used = int(row.plays.get(audio_id, 0)) if row else 0
        # In a running mock the link comes only from /plays, which counts the play.
        url = expires = None
        if asset is not None and (submitted or not ctx.mock):
            url, expires = exam_audio_link(self.settings, asset_id)
        return s.ExamAudioOut(
            id=audio_id,
            url=url,
            url_expires_at=expires,
            plays_allowed=allowed,
            plays_used=used,
            duration_ms=asset.duration_ms if asset else None,
            speakers=asset.speakers if asset else [],
            synthetic=asset.synthetic if asset else False,
            transcript=asset.transcript if asset and submitted else None,
        )

    @staticmethod
    def _writing_out(part: PaperPart, text: str | None) -> s.ExamWritingTaskOut | None:
        task = exam_writing_task(part.writing_task_id) if part.writing_task_id else None
        if task is None:
            return None
        return s.ExamWritingTaskOut(
            id=task.id,
            title=task.title,
            text_type=task.text_type,
            prompt_de=task.prompt_de,
            instructions=task.instructions,
            content_points=task.content_points,
            min_words=task.min_words,
            max_words=task.max_words,
            text=text,
        )

    @staticmethod
    def _speaking_out(
        part: PaperPart, score: dict[str, Any] | None
    ) -> s.ExamSpeakingTaskOut | None:
        task = exam_speaking_task(part.speaking_task_id) if part.speaking_task_id else None
        if task is None:
            return None
        return s.ExamSpeakingTaskOut(
            id=task.id,
            title=task.title,
            prompt_de=task.prompt_de,
            instructions=task.instructions,
            content_points=task.content_points,
            prep_seconds=task.prep_seconds,
            max_seconds=task.max_seconds,
            transcript=score.get("transcript") if score else None,
            speech_attempt_id=score.get("source_id") if score else None,
        )

    async def history(self, limit: int = 30) -> list[s.ExamAttemptSummary]:
        rows = (
            await self.session.scalars(
                select(ExamAttempt)
                .where(ExamAttempt.user_id == self.user_id)
                .order_by(desc(ExamAttempt.created_at))
                .limit(limit)
            )
        ).all()
        titles = {p.id: p.title for p in await published_exam_papers(self.session)}
        out = []
        for a in rows:
            bp = blueprints().get(a.blueprint)
            percent = None
            if a.result:
                mods = list(a.result.get("modules", {}).values())
                total = sum(m["max"] for m in mods)
                if total and all(m["complete"] for m in mods):
                    percent = round(100 * sum(m["points"] for m in mods) / total)
            out.append(
                s.ExamAttemptSummary(
                    id=a.id,
                    mode=a.mode,  # type: ignore[arg-type]
                    status=a.status,
                    paper_title=titles.get(a.paper_id, "Practice paper"),
                    short_name=bp.short_name if bp else a.blueprint,
                    modules=list(a.modules),
                    part_key=a.part_key,
                    created_at=a.created_at,
                    completed_at=a.completed_at,
                    percent=percent,
                )
            )
        return out

    # --- readiness (PRD EXM-FR-06) -----------------------------------------------------------

    async def readiness(self) -> s.ExamReadinessOut:
        plan = await self.plan()
        notes = [s.PRACTICE_ESTIMATE, s.NON_AFFILIATION]
        if plan.blueprint_id is None:
            return s.ExamReadinessOut(plan=plan, modules=[], notes=notes)
        bp = blueprint_or_404(plan.blueprint_id)
        attempts = (
            await self.session.scalars(
                select(ExamAttempt)
                .where(
                    ExamAttempt.user_id == self.user_id,
                    ExamAttempt.status == "completed",
                    ExamAttempt.blueprint.like(f"{bp.id}@%"),
                )
                .order_by(ExamAttempt.completed_at)
            )
        ).all()
        papers = await published_exam_papers(self.session, [bp.id])
        calibrated = await self._calibrated(bp.id)
        focus = plan.focus_modules or [m.key for m in bp.modules]
        modules = []
        for module in bp.modules:
            if module.key not in focus:
                continue
            mocks = [
                s.ReadinessMockPoint(
                    attempt_id=a.id,
                    completed_at=a.completed_at,  # type: ignore[arg-type]
                    percent=a.result["modules"][module.key]["percent"],
                )
                for a in attempts
                if a.mode == "mock"
                and a.result
                and a.result.get("counts_for_readiness")
                and module.key in a.result.get("modules", {})
                and a.result["modules"][module.key]["complete"]
            ]
            part_percents: dict[str, list[int]] = defaultdict(list)
            for a in attempts:
                parts = (a.result or {}).get("modules", {}).get(module.key, {}).get("parts", {})
                for key, p in parts.items():
                    if p["status"] in scoring.FINAL and p["max"]:
                        part_percents[key].append(round(100 * p["points"] / p["max"]))
            gaps = []
            for key, percent in scoring.weakest_parts(part_percents):
                part = module.part(key)
                paper = next(
                    (
                        pp
                        for pp in papers
                        if (m := pp.body.module(module.key)) and any(x.key == key for x in m.parts)
                    ),
                    None,
                )
                gaps.append(
                    s.ReadinessGapOut(
                        module_key=module.key,
                        part_key=key,
                        title=f"{module.title} {part.title if part else key}",
                        percent=percent,
                        practice=s.ReadinessPracticeLink(
                            paper_id=paper.id, module_key=module.key, part_key=key
                        )
                        if paper
                        else None,
                    )
                )
            percents = [m.percent for m in mocks]
            target = scoring.target_percent(bp, module.key)
            cal = calibrated.get(module.key)
            is_cal = cal is not None and cal.status == "calibrated"
            modules.append(
                s.ExamModuleReadinessOut(
                    key=module.key,
                    title=module.title,
                    target_percent=target,
                    latest_percent=percents[-1] if percents else None,
                    trend=percents[-1] - percents[-2] if len(percents) > 1 else None,
                    status=scoring.readiness_status(percents, target),
                    mocks=mocks,
                    gaps=gaps,
                    label="readiness_estimate" if is_cal else "practice_estimate",
                    band_percent=cal.band_percent if is_cal and cal else None,
                )
            )
        return s.ExamReadinessOut(plan=plan, modules=modules, notes=notes)

    # --- reported results (PRD EXM-FR-09) ----------------------------------------------------

    async def report_result(self, body: s.ResultReportIn) -> s.ReportedResultOut:
        bp = blueprint_or_404(body.blueprint_id)
        today = self.now.date()
        if body.exam_date > today:
            raise _bad("exam_date_future", "Report a result after the exam")
        if body.exam_date < today - timedelta(days=730):
            raise _bad("exam_date_old", "Only results from the last two years can be reported")
        modules = {}
        for key, m in body.modules.items():
            spec = bp.module(key)
            if spec is None:
                raise _bad("exam_unknown_module", "That exam has no such module", key)
            if (m.points is None) != (m.max is None):
                raise _bad("exam_points_incomplete", "Give both the points and the maximum")
            if m.points is not None and m.max is not None and m.points > m.max:
                raise _bad("exam_points_over_max", "The points are more than the maximum")
            modules[key] = m.model_dump()
        row = ReportedResult(
            user_id=self.user_id,
            blueprint_id=bp.id,
            exam_date=body.exam_date,
            modules=modules,
            consent_version=s.RESULT_CONSENT_VERSION,
            verification="unverified",
        )
        self.session.add(row)
        await self.session.commit()
        await self.session.refresh(row)
        return s.ReportedResultOut.model_validate(row)

    async def my_results(self) -> list[s.ReportedResultOut]:
        rows = await self.session.scalars(
            select(ReportedResult)
            .where(ReportedResult.user_id == self.user_id)
            .order_by(desc(ReportedResult.exam_date))
        )
        return [s.ReportedResultOut.model_validate(r) for r in rows.all()]

    async def delete_result(self, result_id: uuid.UUID) -> None:
        row = await self.session.get(ReportedResult, result_id)
        if row is None or row.user_id != self.user_id:
            raise not_found("Reported result")
        await self.session.delete(row)
        await self.session.commit()

    # --- human checkpoints (PRD EXM-FR-08) ---------------------------------------------------

    async def request_checkpoint(self, body: s.CheckpointIn) -> s.CheckpointOut:
        bp = blueprint_or_404(body.blueprint_id)
        open_one = await self.session.scalar(
            select(Checkpoint.id).where(
                Checkpoint.user_id == self.user_id,
                Checkpoint.status.in_(("requested", "scheduled")),
            )
        )
        if open_one is not None:
            raise conflict(
                "checkpoint_open",
                "You already have a mock oral requested",
                "Cancel it first if you want to change the exam or your times.",
            )
        # A mock oral is bought as an add-on; its credit is used when the examiner reports.
        if self.meter:
            await self.meter.check("mock_oral")
        row = Checkpoint(
            user_id=self.user_id,
            blueprint_id=bp.id,
            status="requested",
            availability=body.availability,
            time_zone=body.time_zone,
            scores={},
        )
        self.session.add(row)
        await self.session.commit()
        await self.session.refresh(row)
        return checkpoint_out(row)

    async def my_checkpoints(self) -> list[s.CheckpointOut]:
        rows = await self.session.scalars(
            select(Checkpoint)
            .where(Checkpoint.user_id == self.user_id)
            .order_by(desc(Checkpoint.created_at))
        )
        return [checkpoint_out(r) for r in rows.all()]

    async def cancel_checkpoint(self, checkpoint_id: uuid.UUID) -> s.CheckpointOut:
        row = await self.session.get(Checkpoint, checkpoint_id)
        if row is None or row.user_id != self.user_id:
            raise not_found("Mock oral")
        if row.status not in ("requested", "scheduled"):
            raise conflict("checkpoint_closed", "This mock oral can no longer be cancelled")
        row.status = "cancelled"
        await self.session.commit()
        return checkpoint_out(row)


def checkpoint_scores(row: Checkpoint) -> tuple[list[s.CheckpointScore], int | None]:
    bp = blueprints().get(row.blueprint_id)
    speaking = next((m for m in bp.modules if m.skill == "speaking"), None) if bp else None
    if speaking is None or not row.scores:
        return [], None
    scores = [
        s.CheckpointScore(
            part_key=p.key,
            title=p.title,
            points=float(row.scores.get(p.key, 0)),
            max=p.max_points,
        )
        for p in speaking.parts
    ]
    total = sum(x.max for x in scores)
    return scores, round(100 * sum(x.points for x in scores) / total) if total else None


def checkpoint_out(row: Checkpoint) -> s.CheckpointOut:
    bp = blueprints().get(row.blueprint_id)
    scores, total = checkpoint_scores(row)
    return s.CheckpointOut(
        id=row.id,
        blueprint_id=row.blueprint_id,
        short_name=bp.short_name if bp else row.blueprint_id,
        status=row.status,  # type: ignore[arg-type]
        availability=row.availability,
        time_zone=row.time_zone,
        scheduled_at=row.scheduled_at,
        meeting_url=row.meeting_url if row.status == "scheduled" else None,
        scores=scores,
        total_percent=total,
        report=row.report,
        completed_at=row.completed_at,
        created_at=row.created_at,
    )
