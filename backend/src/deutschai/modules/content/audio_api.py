"""Recording files: staff upload them and get draft transcripts; learners stream published
ones through signed links (docs/LISTENING.md)."""

import re
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile, status

from deutschai.modules.ai import Recognizer, SpeechError
from deutschai.modules.content.admin_api import Reader, Writer
from deutschai.modules.content.audio import (
    asset_out,
    remove_file,
    segments_from_words,
    store_audio,
)
from deutschai.modules.content.models import AudioAsset
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import AudioAssetOut, Title
from deutschai.platform import media
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.storage import ObjectStore
from deutschai.platform.types import CefrLevel, PublicationStatus

MAX_BYTES = 30_000_000


def get_content_store(request: Request) -> ObjectStore:
    store: ObjectStore = request.app.state.content_store
    return store


ContentStore = Annotated[ObjectStore, Depends(get_content_store)]
admin_router = APIRouter(prefix="/v1/admin/content/audio", tags=["admin: content · audio"])
media_router = APIRouter(prefix="/v1/media", tags=["media"])


async def _store_file(store: ObjectStore, upload: UploadFile) -> dict[str, Any]:
    base = (upload.content_type or "").split(";", 1)[0].strip().lower()
    data = await upload.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise AppError(status=413, code="audio_too_large", title="The file is larger than 30 MB")
    return await store_audio(store, data, base)


async def _draft(session: DbSession, asset_id: uuid.UUID) -> AudioAsset:
    asset = await ContentRepository(session).get(AudioAsset, asset_id)
    if asset is None:
        raise not_found("Recording")
    if asset.status is not PublicationStatus.DRAFT:
        raise conflict("not_draft", "Only drafts can be changed")
    return asset


async def _duplicate(session: DbSession, sha: object, own: uuid.UUID | None = None) -> None:
    from sqlalchemy import select

    other = (
        await session.execute(
            select(AudioAsset.id, AudioAsset.title, AudioAsset.cefr_level).where(
                AudioAsset.sha256 == sha
            )
        )
    ).first()
    if other is not None and other.id != own:
        raise conflict(
            "audio_duplicate",
            "This file is already uploaded",
            f'This file is already uploaded as "{other.title}" ({other.cefr_level}).',
        )


@admin_router.post(
    "/upload",
    response_model=AudioAssetOut,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a recording as a new draft (multipart: file, title, cefr_level)",
)
async def upload(
    actor: Writer,
    session: DbSession,
    store: ContentStore,
    file: Annotated[UploadFile, File()],
    title: Annotated[Title, Form()],
    cefr_level: Annotated[CefrLevel, Form()],
) -> AudioAssetOut:
    fields = await _store_file(store, file)
    await _duplicate(session, fields["sha256"])
    asset = AudioAsset(title=title, cefr_level=cefr_level, created_by=actor.user_id, **fields)
    session.add(asset)
    await session.commit()
    await session.refresh(asset)
    return asset_out(asset)


@admin_router.post(
    "/{asset_id}/file",
    response_model=AudioAssetOut,
    summary="Add or replace the recording of a draft (a script gets its recording)",
)
async def replace_file(
    asset_id: uuid.UUID,
    _: Writer,
    session: DbSession,
    store: ContentStore,
    file: Annotated[UploadFile, File()],
) -> AudioAssetOut:
    asset = await _draft(session, asset_id)
    fields = await _store_file(store, file)
    await _duplicate(session, fields["sha256"], asset.id)
    previous = asset.storage_key
    for name, value in fields.items():
        setattr(asset, name, value)
    await session.commit()
    await session.refresh(asset)
    if previous != asset.storage_key:
        await remove_file(store, previous)
    return asset_out(asset)


@admin_router.post(
    "/{asset_id}/draft-transcript",
    response_model=AudioAssetOut,
    summary="Fill the transcript and timed segments from speech recognition, for checking",
)
async def draft_transcript(
    asset_id: uuid.UUID,
    _: Writer,
    session: DbSession,
    store: ContentStore,
    recognizer: Recognizer,
) -> AudioAssetOut:
    asset = await _draft(session, asset_id)
    if asset.storage_key is None:
        raise conflict("audio_no_file", "Upload the recording first")
    stored = await store.get(asset.storage_key)
    if stored is None:
        raise conflict("audio_file_missing", "The recording file is missing from storage")
    try:
        transcript = await recognizer.transcribe(stored.data, language="de")
    except SpeechError as exc:
        raise AppError(
            status=503, code="speech_unavailable", title="Speech recognition isn't available"
        ) from exc
    asset.transcript = transcript.text
    asset.segments = segments_from_words(transcript.words)
    asset.notes = (
        (asset.notes + "\n") if asset.notes else ""
    ) + f"Draft transcript by {transcript.model}: check every word against the recording."
    await session.commit()
    await session.refresh(asset)
    return asset_out(asset)


@admin_router.get(
    "/{asset_id}/link", summary="A signed link to listen to any recording, drafts included"
)
async def link(
    asset_id: uuid.UUID, _: Reader, session: DbSession, request: Request
) -> dict[str, str]:
    asset = await ContentRepository(session).get(AudioAsset, asset_id)
    if asset is None or asset.sha256 is None:
        raise not_found("Recording")
    url, expires = media.audio_link(request.app.state.settings, asset.id)
    return {"url": url, "expires_at": expires.isoformat()}


# --- streaming ---------------------------------------------------------------------------------

_RANGE = re.compile(r"^bytes=(\d*)-(\d*)$")
# Recently played files, so seeking and replay don't fetch from storage again.
_cache: dict[str, bytes] = {}
_CACHE_ITEMS = 32


async def _bytes(store: ObjectStore, key: str) -> bytes | None:
    if key in _cache:
        return _cache[key]
    stored = await store.get(key)
    if stored is None:
        return None
    if len(_cache) >= _CACHE_ITEMS:
        _cache.pop(next(iter(_cache)))
    _cache[key] = stored.data
    return stored.data


@media_router.get(
    "/audio/{asset_id}",
    response_class=Response,
    responses={200: {"content": {"audio/*": {}}}, 206: {"description": "Partial content"}},
    summary="Stream a recording through a signed link (no sign-in header needed)",
)
async def stream(
    asset_id: uuid.UUID,
    exp: int,
    sig: str,
    request: Request,
    session: DbSession,
    store: ContentStore,
) -> Response:
    asset = await ContentRepository(session).get(AudioAsset, asset_id)
    settings = request.app.state.settings
    if (
        asset is None
        or asset.sha256 is None
        or asset.storage_key is None
        or not media.valid(settings, asset.id, exp, sig)
    ):
        raise not_found("Recording")  # one answer for a bad link and a missing file
    etag = f'"{asset.sha256}"'
    seconds = max(0, exp - int(datetime.now(UTC).timestamp()))
    headers = {
        "Accept-Ranges": "bytes",
        "ETag": etag,
        "Cache-Control": f"private, max-age={seconds}, immutable",
    }
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    data = await _bytes(store, asset.storage_key)
    if data is None:
        raise not_found("Recording")
    mime = asset.mime or "audio/mpeg"
    match = _RANGE.match(request.headers.get("range", ""))
    if match and (match.group(1) or match.group(2)):
        size = len(data)
        if match.group(1):
            start = int(match.group(1))
            end = min(int(match.group(2)) if match.group(2) else size - 1, size - 1)
        else:  # the last N bytes
            start, end = max(0, size - int(match.group(2))), size - 1
        if start > end or start >= size:
            return Response(
                status_code=416, headers={**headers, "Content-Range": f"bytes */{size}"}
            )
        return Response(
            content=data[start : end + 1],
            status_code=206,
            media_type=mime,
            headers={**headers, "Content-Range": f"bytes {start}-{end}/{size}"},
        )
    return Response(content=data, media_type=mime, headers=headers)
