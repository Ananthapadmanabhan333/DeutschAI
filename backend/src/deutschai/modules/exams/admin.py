"""Staff operations: mock orals, reported results and calibration (docs/EXAMS.md)."""

import uuid
from collections import defaultdict
from datetime import UTC, datetime

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.public import record_usage
from deutschai.modules.content.public import blueprints
from deutschai.modules.exams import schemas as s
from deutschai.modules.exams import scoring
from deutschai.modules.exams.models import Calibration, Checkpoint, ExamAttempt, ReportedResult
from deutschai.modules.exams.service import checkpoint_out
from deutschai.modules.identity.public import display_name
from deutschai.platform.errors import AppError, conflict, not_found


class ExamAdminService:
    def __init__(self, session: AsyncSession, actor_id: uuid.UUID | None) -> None:
        self.session = session
        self.actor_id = actor_id

    # --- mock orals --------------------------------------------------------------------------

    async def _admin_out(self, row: Checkpoint) -> s.CheckpointAdminOut:
        base = checkpoint_out(row).model_dump()
        base["meeting_url"] = row.meeting_url
        return s.CheckpointAdminOut(
            **base,
            user_id=row.user_id,
            learner_name=await display_name(self.session, row.user_id),
            examiner_id=row.examiner_id,
            staff_note=row.staff_note,
        )

    async def checkpoints(self, status: str | None) -> list[s.CheckpointAdminOut]:
        stmt = select(Checkpoint).order_by(Checkpoint.created_at)
        if status:
            stmt = stmt.where(Checkpoint.status == status)
        rows = (await self.session.scalars(stmt.limit(200))).all()
        return [await self._admin_out(r) for r in rows]

    async def _checkpoint(self, checkpoint_id: uuid.UUID) -> Checkpoint:
        row = await self.session.get(Checkpoint, checkpoint_id)
        if row is None:
            raise not_found("Mock oral")
        return row

    async def schedule(
        self, checkpoint_id: uuid.UUID, body: s.CheckpointScheduleIn
    ) -> s.CheckpointAdminOut:
        row = await self._checkpoint(checkpoint_id)
        if row.status not in ("requested", "scheduled"):
            raise conflict("checkpoint_closed", "Only open requests can be scheduled")
        if body.scheduled_at.tzinfo is None:
            raise AppError(status=422, code="validation_failed", title="Give the time zone")
        row.status = "scheduled"
        row.scheduled_at = body.scheduled_at
        row.meeting_url = body.meeting_url
        row.examiner_id = self.actor_id
        if body.staff_note is not None:
            row.staff_note = body.staff_note
        await self.session.commit()
        return await self._admin_out(row)

    async def report(
        self, checkpoint_id: uuid.UUID, body: s.CheckpointReportIn
    ) -> s.CheckpointAdminOut:
        row = await self._checkpoint(checkpoint_id)
        if row.status != "scheduled":
            raise conflict("checkpoint_not_scheduled", "Report on a scheduled mock oral")
        bp = blueprints().get(row.blueprint_id)
        speaking = next((m for m in bp.modules if m.skill == "speaking"), None) if bp else None
        if speaking is None:
            raise not_found("Speaking module")
        parts = {p.key: p for p in speaking.parts}
        if set(body.scores) != set(parts):
            raise AppError(
                status=422,
                code="checkpoint_scores_incomplete",
                title="Score every speaking part",
                detail=f"Parts: {', '.join(p.title for p in parts.values())}.",
            )
        for key, points in body.scores.items():
            part = parts[key]
            if not 0 <= points <= part.max_points:
                raise AppError(
                    status=422,
                    code="checkpoint_score_range",
                    title=f"{speaking.title} {part.title} is scored from 0 to {part.max_points:g}",
                )
        row.scores = dict(body.scores)
        row.report = body.report
        row.status = "completed"
        row.completed_at = datetime.now(UTC)
        await record_usage(self.session, row.user_id, "mock_oral")
        row.examiner_id = row.examiner_id or self.actor_id
        await self.session.commit()
        return await self._admin_out(row)

    async def cancel(self, checkpoint_id: uuid.UUID) -> s.CheckpointAdminOut:
        row = await self._checkpoint(checkpoint_id)
        if row.status not in ("requested", "scheduled"):
            raise conflict("checkpoint_closed", "This mock oral can no longer be cancelled")
        row.status = "cancelled"
        await self.session.commit()
        return await self._admin_out(row)

    # --- reported results --------------------------------------------------------------------

    async def results(self, verification: str | None) -> list[s.ReportedResultAdminOut]:
        stmt = select(ReportedResult).order_by(ReportedResult.created_at)
        if verification:
            stmt = stmt.where(ReportedResult.verification == verification)
        rows = (await self.session.scalars(stmt.limit(200))).all()
        return [s.ReportedResultAdminOut.model_validate(r) for r in rows]

    async def verify(
        self, result_id: uuid.UUID, body: s.ResultVerifyIn
    ) -> s.ReportedResultAdminOut:
        row = await self.session.get(ReportedResult, result_id)
        if row is None:
            raise not_found("Reported result")
        if row.user_id == self.actor_id:
            raise conflict("verify_own_result", "Someone else has to verify your own result")
        row.verification = body.verification
        row.verified_by = self.actor_id
        row.verified_at = datetime.now(UTC)
        row.staff_note = body.staff_note
        await self.session.commit()
        return s.ReportedResultAdminOut.model_validate(row)

    # --- calibration (PRD EXM-FR-11) ---------------------------------------------------------

    async def calibrations(self) -> list[s.CalibrationOut]:
        return [s.CalibrationOut.model_validate(r) for r in await self._latest_rows()]

    async def run_calibration(self) -> list[s.CalibrationOut]:
        """Matches each verified result with points to the learner's last counted mock of
        that module before the exam, and applies the calibration rule per exam module."""
        results = (
            await self.session.scalars(
                select(ReportedResult).where(ReportedResult.verification == "verified")
            )
        ).all()
        attempts = (
            await self.session.scalars(
                select(ExamAttempt)
                .where(ExamAttempt.mode == "mock", ExamAttempt.status == "completed")
                .order_by(ExamAttempt.completed_at)
            )
        ).all()
        mocks: dict[tuple[uuid.UUID, str], list[ExamAttempt]] = defaultdict(list)
        for a in attempts:
            if a.result and a.result.get("counts_for_readiness"):
                mocks[(a.user_id, a.blueprint.split("@")[0])].append(a)
        pairs: dict[tuple[str, str], list[tuple[float, float]]] = defaultdict(list)
        for r in results:
            for module_key, m in r.modules.items():
                if m.get("points") is None or not m.get("max"):
                    continue
                before = [
                    a
                    for a in mocks[(r.user_id, r.blueprint_id)]
                    if a.completed_at is not None
                    and a.completed_at.date() <= r.exam_date
                    and (a.result or {})["modules"].get(module_key, {}).get("complete")
                ]
                if before:
                    mock = (before[-1].result or {})["modules"][module_key]["percent"]
                    pairs[(r.blueprint_id, module_key)].append(
                        (float(mock), 100 * m["points"] / m["max"])
                    )
        previous = {(c.blueprint_id, c.module_key): c for c in await self._latest_rows()}
        for bp in blueprints().latest.values():
            for module in bp.modules:
                key = (bp.id, module.key)
                was = previous.get(key)
                outcome = scoring.calibrate(
                    pairs.get(key, []), was is not None and was.status == "calibrated"
                )
                self.session.add(
                    Calibration(
                        blueprint_id=bp.id,
                        module_key=module.key,
                        matched=outcome.matched,
                        rho=outcome.rho,
                        status=outcome.status,
                        band_percent=outcome.band_percent,
                    )
                )
        await self.session.commit()
        return await self.calibrations()

    async def _latest_rows(self) -> list[Calibration]:
        rows = (
            await self.session.scalars(select(Calibration).order_by(desc(Calibration.created_at)))
        ).all()
        latest: dict[tuple[str, str], Calibration] = {}
        for r in rows:
            latest.setdefault((r.blueprint_id, r.module_key), r)
        return list(latest.values())
