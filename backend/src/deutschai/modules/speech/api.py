"""Speaking endpoints: consent, content, recordings and their results, voice turns for the
role play, history, progress and model audio (docs/SPEAKING.md)."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Request, Response, UploadFile, status

from deutschai.modules.ai import AI, Recognizer
from deutschai.modules.billing.public import Meter
from deutschai.modules.identity import CurrentUser
from deutschai.modules.speech.catalog import catalog
from deutschai.modules.speech.schemas import (
    ConsentIn,
    ConsentOut,
    SentenceSetOut,
    SpeakIn,
    SpeakingTaskOut,
    SpeechAttemptOut,
    SpeechAttemptSummary,
    SpeechProgressOut,
    TranscriptionOut,
)
from deutschai.modules.speech.service import SpeechService, Upload, set_out, task_out
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.request_context import current_request_id
from deutschai.platform.runtime import EffectiveSettings, feature
from deutschai.platform.storage import ObjectStore

router = APIRouter(
    prefix="/v1/speech", tags=["speech"], dependencies=[Depends(feature("speaking"))]
)


def get_speech_store(request: Request) -> ObjectStore:
    store: ObjectStore = request.app.state.speech_store
    return store


SpeechStore = Annotated[ObjectStore, Depends(get_speech_store)]


def _service(
    request: Request,
    settings: EffectiveSettings,
    user: CurrentUser,
    session: DbSession,
    ai: AI,
    recognizer: Recognizer,
    store: SpeechStore,
    meter: Meter,
) -> SpeechService:
    return SpeechService(
        session,
        ai,
        recognizer,
        store,
        settings,
        user.user_id,
        current_request_id(),
        meter=meter,
    )


Service = Annotated[SpeechService, Depends(_service)]
Audio = Annotated[UploadFile, File(description="The recording (WebM, Ogg, MP4, MP3 or WAV)")]


async def read_upload(audio: UploadFile, request: Request) -> Upload:
    limit = request.app.state.settings.speech_max_upload_bytes
    data = await audio.read(limit + 1)
    if len(data) > limit:
        raise AppError(status=413, code="speech_too_large", title="The recording is too large")
    return Upload(data=data, content_type=audio.content_type or "")


@router.get("/consent", response_model=ConsentOut, summary="The learner's voice consent")
async def get_consent(service: Service) -> ConsentOut:
    return await service.consent()


@router.put("/consent", response_model=ConsentOut, summary="Give, change or withdraw consent")
async def put_consent(body: ConsentIn, service: Service) -> ConsentOut:
    return await service.set_consent(body.processing, body.keep_recordings)


@router.get("/sets", response_model=list[SentenceSetOut], summary="Pronunciation and repeat sets")
async def list_sets(
    user: CurrentUser, kind: Literal["pronunciation", "repeat"] | None = None
) -> list[SentenceSetOut]:
    cat = catalog()
    return [set_out(s, cat) for s in cat.sets if kind is None or s.kind == kind]


@router.get("/sets/{set_id}", response_model=SentenceSetOut)
async def get_set(set_id: str, user: CurrentUser) -> SentenceSetOut:
    cat = catalog()
    found = cat.set(set_id)
    if found is None:
        raise not_found("Sentence set")
    return set_out(found, cat)


@router.get("/tasks", response_model=list[SpeakingTaskOut], summary="Speaking tasks")
async def list_tasks(user: CurrentUser) -> list[SpeakingTaskOut]:
    cat = catalog()
    return [task_out(t, cat) for t in cat.tasks]


@router.get("/tasks/{task_id}", response_model=SpeakingTaskOut)
async def get_task(task_id: str, user: CurrentUser) -> SpeakingTaskOut:
    cat = catalog()
    found = cat.task(task_id)
    if found is None:
        raise not_found("Speaking task")
    return task_out(found, cat)


@router.post(
    "/sets/{set_id}/sentences/{index}/attempts",
    response_model=SpeechAttemptOut,
    status_code=status.HTTP_201_CREATED,
    summary="Record a sentence: recognised and scored for clarity (multipart upload)",
)
async def attempt_sentence(
    set_id: str, index: int, audio: Audio, request: Request, service: Service
) -> SpeechAttemptOut:
    return await service.attempt_sentence(set_id, index, await read_upload(audio, request))


@router.post(
    "/audio/{asset_id}/segments/{index}/attempts",
    response_model=SpeechAttemptOut,
    status_code=status.HTTP_201_CREATED,
    summary="Shadow a sentence of a listening recording: recognised and scored for clarity",
)
async def attempt_shadowing(
    asset_id: uuid.UUID, index: int, audio: Audio, request: Request, service: Service
) -> SpeechAttemptOut:
    return await service.attempt_shadowing(asset_id, index, await read_upload(audio, request))


@router.post(
    "/tasks/{task_id}/attempts",
    response_model=SpeechAttemptOut,
    status_code=status.HTTP_201_CREATED,
    summary="Record an answer to a speaking task: transcript, fluency and AI feedback",
)
async def attempt_task(
    task_id: str, audio: Audio, request: Request, service: Service
) -> SpeechAttemptOut:
    return await service.attempt_task(task_id, await read_upload(audio, request))


@router.post(
    "/transcriptions",
    response_model=TranscriptionOut,
    summary="Recognise a voice turn for the learner to confirm (nothing is stored)",
)
async def transcribe(audio: Audio, request: Request, service: Service) -> TranscriptionOut:
    return await service.transcribe(await read_upload(audio, request))


@router.get("/attempts", response_model=Page[SpeechAttemptSummary], summary="Speaking history")
async def history(
    service: Service,
    page: Pagination,
    kind: Literal["pronunciation", "repeat", "task", "shadowing"] | None = None,
) -> Page[SpeechAttemptSummary]:
    items, cursor = await service.history(page, kind)
    return Page(items=items, next_cursor=cursor)


@router.get("/attempts/{attempt_id}", response_model=SpeechAttemptOut)
async def get_attempt(attempt_id: uuid.UUID, service: Service) -> SpeechAttemptOut:
    return await service.get(attempt_id)


@router.get(
    "/attempts/{attempt_id}/recording",
    response_class=Response,
    responses={200: {"content": {"audio/*": {}}}},
    summary="The learner's own kept recording",
)
async def get_recording(attempt_id: uuid.UUID, service: Service) -> Response:
    data, mime = await service.recording(attempt_id)
    return Response(
        content=data,
        media_type=mime,
        headers={"Cache-Control": "private, no-store", "Content-Disposition": "inline"},
    )


@router.delete("/attempts/{attempt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attempt(attempt_id: uuid.UUID, service: Service) -> None:
    await service.delete(attempt_id)


@router.get(
    "/progress", response_model=SpeechProgressOut, summary="Speaking progress, last 8 weeks"
)
async def progress(service: Service) -> SpeechProgressOut:
    return await service.progress()


@router.post(
    "/speak",
    response_class=Response,
    responses={200: {"content": {"audio/mpeg": {}}}},
    summary="German text read aloud (model sentences, tutor replies); cached",
)
async def speak(body: SpeakIn, service: Service) -> Response:
    data, mime = await service.speak(body.text)
    return Response(
        content=data, media_type=mime, headers={"Cache-Control": "private, max-age=86400"}
    )
