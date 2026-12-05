"""Exam preparation endpoints (docs/EXAMS.md): formats, the learner's plan, papers, mock and
practice attempts, readiness, reported results and mock orals; and the staff side."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from pydantic import BaseModel

from deutschai.modules.ai import AI
from deutschai.modules.billing.public import Meter
from deutschai.modules.exams import schemas as s
from deutschai.modules.exams.admin import ExamAdminService
from deutschai.modules.exams.service import ExamService
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.modules.speech.public import SpeechServiceDep, read_upload
from deutschai.platform.db import DbSession
from deutschai.platform.request_context import current_request_id

router = APIRouter(prefix="/v1/exams", tags=["exams"])
admin_router = APIRouter(prefix="/v1/admin/exams", tags=["admin: exams"])


def _service(
    request: Request, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ExamService:
    return ExamService(
        session,
        request.app.state.settings,
        user.user_id,
        gateway=ai,
        request_id=current_request_id(),
        meter=meter,
    )


Service = Annotated[ExamService, Depends(_service)]
Audio = Annotated[UploadFile, File(description="The recording (WebM, Ogg, MP4, MP3 or WAV)")]


@router.get("/blueprints", response_model=list[s.BlueprintOut], summary="Exam formats")
async def list_blueprints(service: Service) -> list[s.BlueprintOut]:
    return await service.list_blueprints()


@router.get("/blueprints/{blueprint_id}", response_model=s.BlueprintOut)
async def get_blueprint(blueprint_id: str, service: Service) -> s.BlueprintOut:
    return await service.get_blueprint(blueprint_id)


@router.get("/plan", response_model=s.ExamPlanOut, summary="The exam the learner prepares for")
async def get_plan(service: Service) -> s.ExamPlanOut:
    return await service.plan()


@router.put("/plan", response_model=s.ExamPlanOut)
async def set_plan(body: s.ExamPlanIn, service: Service) -> s.ExamPlanOut:
    return await service.set_plan(body)


@router.get("/papers", response_model=list[s.ExamPaperSummary], summary="Published practice papers")
async def list_papers(
    service: Service, blueprint: Annotated[str | None, Query(max_length=40)] = None
) -> list[s.ExamPaperSummary]:
    return await service.papers(blueprint)


@router.get("/readiness", response_model=s.ExamReadinessOut, summary="Readiness per exam module")
async def readiness(service: Service) -> s.ExamReadinessOut:
    return await service.readiness()


@router.get("/attempts", response_model=list[s.ExamAttemptSummary])
async def history(service: Service) -> list[s.ExamAttemptSummary]:
    return await service.history()


@router.post(
    "/attempts",
    response_model=s.ExamAttemptOut,
    status_code=status.HTTP_201_CREATED,
    summary="Start a mock exam or practise one part",
)
async def start_attempt(body: s.ExamAttemptCreate, service: Service) -> s.ExamAttemptOut:
    return await service.start(body)


@router.get("/attempts/{attempt_id}", response_model=s.ExamAttemptOut)
async def get_attempt(attempt_id: uuid.UUID, service: Service) -> s.ExamAttemptOut:
    return await service.get(attempt_id)


@router.post(
    "/attempts/{attempt_id}/blocks/{block_key}/start",
    response_model=s.ExamAttemptOut,
    summary="Start a timed block: the server sets its deadline",
)
async def start_block(attempt_id: uuid.UUID, block_key: str, service: Service) -> s.ExamAttemptOut:
    return await service.start_block(attempt_id, block_key)


class ExamSavedOut(BaseModel):
    saved_at: datetime


@router.put(
    "/attempts/{attempt_id}/blocks/{block_key}/answers",
    response_model=ExamSavedOut,
    summary="Save answers (refused after the deadline)",
)
async def save_answers(
    attempt_id: uuid.UUID, block_key: str, body: s.ExamAnswersIn, service: Service
) -> ExamSavedOut:
    return ExamSavedOut(saved_at=await service.save(attempt_id, block_key, body))


@router.post(
    "/attempts/{attempt_id}/plays",
    response_model=s.ExamPlayOut,
    summary="Play a listening text: counts the play and returns its link",
)
async def play(attempt_id: uuid.UUID, body: s.ExamPlayIn, service: Service) -> s.ExamPlayOut:
    return await service.play(attempt_id, body.audio_id)


@router.post(
    "/attempts/{attempt_id}/speaking/{part_key}",
    response_model=s.ExamAttemptOut,
    summary="Answer a speaking part with a recording (needs voice consent)",
)
async def speak(
    attempt_id: uuid.UUID,
    part_key: str,
    audio: Audio,
    request: Request,
    service: Service,
    speech: SpeechServiceDep,
) -> s.ExamAttemptOut:
    return await service.speak(attempt_id, part_key, speech, await read_upload(audio, request))


@router.post(
    "/attempts/{attempt_id}/blocks/{block_key}/submit",
    response_model=s.ExamAttemptOut,
    summary="Hand in a block: it is scored (writing takes some seconds)",
)
async def submit_block(attempt_id: uuid.UUID, block_key: str, service: Service) -> s.ExamAttemptOut:
    return await service.submit_block(attempt_id, block_key)


@router.post(
    "/attempts/{attempt_id}/rescore",
    response_model=s.ExamAttemptOut,
    summary="Score again writing parts whose evaluation failed",
)
async def rescore(attempt_id: uuid.UUID, service: Service) -> s.ExamAttemptOut:
    return await service.rescore(attempt_id)


@router.post("/attempts/{attempt_id}/abandon", response_model=s.ExamAttemptOut)
async def abandon(attempt_id: uuid.UUID, service: Service) -> s.ExamAttemptOut:
    return await service.abandon(attempt_id)


@router.get("/results", response_model=list[s.ReportedResultOut], summary="Results I reported")
async def my_results(service: Service) -> list[s.ReportedResultOut]:
    return await service.my_results()


class ExamResultConsentOut(BaseModel):
    version: int
    text: str


@router.get("/results/consent", response_model=ExamResultConsentOut)
async def result_consent(user: CurrentUser) -> ExamResultConsentOut:
    return ExamResultConsentOut(version=s.RESULT_CONSENT_VERSION, text=s.RESULT_CONSENT)


@router.post(
    "/results",
    response_model=s.ReportedResultOut,
    status_code=status.HTTP_201_CREATED,
    summary="Report an official exam result (opt-in, for calibration)",
)
async def report_result(body: s.ResultReportIn, service: Service) -> s.ReportedResultOut:
    return await service.report_result(body)


@router.delete("/results/{result_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_result(result_id: uuid.UUID, service: Service) -> None:
    await service.delete_result(result_id)


@router.get("/checkpoints", response_model=list[s.CheckpointOut], summary="My mock orals")
async def my_checkpoints(service: Service) -> list[s.CheckpointOut]:
    return await service.my_checkpoints()


@router.post(
    "/checkpoints",
    response_model=s.CheckpointOut,
    status_code=status.HTTP_201_CREATED,
    summary="Request a mock oral with a human examiner",
)
async def request_checkpoint(body: s.CheckpointIn, service: Service) -> s.CheckpointOut:
    return await service.request_checkpoint(body)


@router.post("/checkpoints/{checkpoint_id}/cancel", response_model=s.CheckpointOut)
async def cancel_checkpoint(checkpoint_id: uuid.UUID, service: Service) -> s.CheckpointOut:
    return await service.cancel_checkpoint(checkpoint_id)


# --- staff ----------------------------------------------------------------------------------

Examiner = Annotated[AuthenticatedUser, Depends(require(Permission.EXAMS_CHECKPOINTS))]
Verifier = Annotated[AuthenticatedUser, Depends(require(Permission.EXAMS_RESULTS))]
CheckpointStatus = Literal["requested", "scheduled", "completed", "cancelled"]


@admin_router.get("/checkpoints", response_model=list[s.CheckpointAdminOut])
async def admin_checkpoints(
    actor: Examiner,
    session: DbSession,
    status_filter: Annotated[CheckpointStatus | None, Query(alias="status")] = None,
) -> list[s.CheckpointAdminOut]:
    return await ExamAdminService(session, actor.user_id).checkpoints(status_filter)


@admin_router.post("/checkpoints/{checkpoint_id}/schedule", response_model=s.CheckpointAdminOut)
async def schedule_checkpoint(
    checkpoint_id: uuid.UUID, body: s.CheckpointScheduleIn, actor: Examiner, session: DbSession
) -> s.CheckpointAdminOut:
    return await ExamAdminService(session, actor.user_id).schedule(checkpoint_id, body)


@admin_router.post(
    "/checkpoints/{checkpoint_id}/report",
    response_model=s.CheckpointAdminOut,
    summary="The examiner's scores per speaking part and written report",
)
async def report_checkpoint(
    checkpoint_id: uuid.UUID, body: s.CheckpointReportIn, actor: Examiner, session: DbSession
) -> s.CheckpointAdminOut:
    return await ExamAdminService(session, actor.user_id).report(checkpoint_id, body)


@admin_router.post("/checkpoints/{checkpoint_id}/cancel", response_model=s.CheckpointAdminOut)
async def admin_cancel_checkpoint(
    checkpoint_id: uuid.UUID, actor: Examiner, session: DbSession
) -> s.CheckpointAdminOut:
    return await ExamAdminService(session, actor.user_id).cancel(checkpoint_id)


@admin_router.get("/results", response_model=list[s.ReportedResultAdminOut])
async def admin_results(
    actor: Verifier,
    session: DbSession,
    verification: Annotated[Literal["unverified", "verified", "rejected"] | None, Query()] = None,
) -> list[s.ReportedResultAdminOut]:
    return await ExamAdminService(session, actor.user_id).results(verification)


@admin_router.post("/results/{result_id}/verify", response_model=s.ReportedResultAdminOut)
async def verify_result(
    result_id: uuid.UUID, body: s.ResultVerifyIn, actor: Verifier, session: DbSession
) -> s.ReportedResultAdminOut:
    return await ExamAdminService(session, actor.user_id).verify(result_id, body)


@admin_router.get("/calibration", response_model=list[s.CalibrationOut])
async def calibration(actor: Verifier, session: DbSession) -> list[s.CalibrationOut]:
    return await ExamAdminService(session, actor.user_id).calibrations()


@admin_router.post(
    "/calibration/run",
    response_model=list[s.CalibrationOut],
    summary="Apply the calibration rule to every exam module now",
)
async def run_calibration(actor: Verifier, session: DbSession) -> list[s.CalibrationOut]:
    return await ExamAdminService(session, actor.user_id).run_calibration()
