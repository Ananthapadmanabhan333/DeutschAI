"""Listening lesson recordings: what blocks publishing, the learner view with a signed link,
the words of a transcript, and draft transcripts from speech recognition
(docs/LISTENING.md)."""

import hashlib
import re
import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import SpeechError, probe_audio
from deutschai.modules.content.models import AudioAsset, AudioLicence, AudioPurpose, VocabularyItem
from deutschai.modules.content.schemas import (
    LICENCE_NAMES,
    AudioAssetOut,
    AudioPublic,
    VocabularyPublic,
)
from deutschai.platform import media
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError
from deutschai.platform.logging import get_logger
from deutschai.platform.storage import ObjectStore
from deutschai.platform.types import PublicationStatus

log = get_logger("deutschai.content")

ATTRIBUTION_REQUIRED = {AudioLicence.CC_BY_4, AudioLicence.CC_BY_SA_4}
_WORD = re.compile(r"[^\W\d_]+(?:-[^\W\d_]+)*", re.UNICODE)
_SENTENCE_END = re.compile(r"[.!?…]$")


def publish_blockers(asset: AudioAsset) -> list[str]:
    """Why this recording can't be published yet, in words (empty: it can)."""
    blockers = []
    if asset.storage_key is None:
        blockers.append("Upload the recording: this is still a script.")
    if asset.is_synthetic and asset.purpose is not AudioPurpose.EXAM:
        blockers.append(
            "Lesson audio must be recorded by a person, not generated (PRD CRS-NFR-02)."
        )
    if not asset.transcript.strip():
        blockers.append("Add the transcript.")
    if not asset.segments:
        blockers.append("Split the transcript into timed segments.")
    elif asset.duration_ms and asset.segments[-1]["end_ms"] > asset.duration_ms + 500:
        blockers.append("A segment ends after the recording does.")
    if not asset.speakers:
        blockers.append("Name the speakers (for example, a native speaker from Berlin).")
    if asset.licence is None:
        blockers.append("Choose the licence.")
    elif asset.licence in ATTRIBUTION_REQUIRED and not asset.attribution:
        blockers.append("This licence needs an attribution line (who made the recording).")
    if asset.licence in ATTRIBUTION_REQUIRED | {AudioLicence.CC0} and not (
        asset.source_url and asset.licence_url
    ):
        blockers.append("Add the source and licence links.")
    return blockers


def asset_out(asset: AudioAsset) -> AudioAssetOut:
    data = {c.key: getattr(asset, c.key) for c in asset.__mapper__.column_attrs}
    return AudioAssetOut.model_validate(
        {
            **data,
            "has_file": asset.storage_key is not None,
            "publish_blockers": publish_blockers(asset),
        }
    )


def transcript_words(text: str) -> list[str]:
    return [w.casefold() for w in _WORD.findall(text)]


async def words_in(session: AsyncSession, transcript: str) -> list[VocabularyItem]:
    """Published words of the curriculum that occur in a transcript, by dictionary form or
    plural (no stemming: "fährt" does not find "fahren")."""
    words = set(transcript_words(transcript))
    if not words:
        return []
    plural = func.lower(func.regexp_replace(VocabularyItem.plural, "^(der|die|das) ", ""))
    rows = await session.scalars(
        select(VocabularyItem)
        .where(
            VocabularyItem.status == PublicationStatus.PUBLISHED,
            or_(func.lower(VocabularyItem.lemma).in_(words), plural.in_(words)),
        )
        .order_by(VocabularyItem.lemma)
    )
    return list(rows.all())


async def audio_public(
    session: AsyncSession, settings: Settings, assets: Sequence[AudioAsset]
) -> list[AudioPublic]:
    out = []
    for asset in assets:
        if asset.storage_key is None or asset.sha256 is None or asset.licence is None:
            continue
        url, expires = media.audio_link(settings, asset.id)
        out.append(
            AudioPublic(
                id=asset.id,
                title=asset.title,
                cefr_level=asset.cefr_level,
                url=url,
                url_expires_at=expires,
                mime=asset.mime or "audio/mpeg",
                duration_ms=asset.duration_ms or 0,
                transcript=asset.transcript,
                segments=asset.segments,  # type: ignore[arg-type]
                speakers=asset.speakers,
                licence=LICENCE_NAMES[asset.licence],
                licence_url=asset.licence_url,
                attribution=asset.attribution,
                source_url=asset.source_url,
                vocabulary=[
                    VocabularyPublic.model_validate(v)
                    for v in await words_in(session, asset.transcript)
                ],
            )
        )
    return out


async def published_assets(session: AsyncSession, ids: Sequence[uuid.UUID]) -> list[AudioAsset]:
    if not ids:
        return []
    rows = await session.scalars(
        select(AudioAsset).where(
            AudioAsset.id.in_(ids), AudioAsset.status == PublicationStatus.PUBLISHED
        )
    )
    by_id = {a.id: a for a in rows.all()}
    return [by_id[i] for i in ids if i in by_id]


def segments_from_words(words: Sequence[Any]) -> list[dict[str, Any]]:
    """Sentence segments from recognised words with timestamps (a draft for an editor)."""
    segments: list[dict[str, Any]] = []
    current: list[Any] = []
    for word in words:
        current.append(word)
        if _SENTENCE_END.search(word.text.strip()):
            segments.append(_segment(current))
            current = []
    if current:
        segments.append(_segment(current))
    return segments


def _segment(words: Sequence[Any]) -> dict[str, Any]:
    return {
        "start_ms": int(words[0].start * 1000),
        "end_ms": max(int(words[-1].end * 1000), int(words[0].start * 1000) + 1),
        "text": " ".join(w.text.strip() for w in words),
    }


AUDIO_TYPES = {
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/ogg": "ogg",
    "audio/webm": "webm",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
}
MAX_SECONDS = 15 * 60


async def store_audio(store: ObjectStore, data: bytes, mime: str) -> dict[str, Any]:
    """Checks the file is audio we can play and keeps it, named by its SHA-256. Returns the
    asset's file fields."""
    if mime not in AUDIO_TYPES:
        raise AppError(
            status=415,
            code="audio_unsupported_format",
            title="This audio format isn't supported",
            detail="Upload MP3, M4A/AAC, Ogg, WebM or WAV.",
        )
    try:
        info = probe_audio(data)
    except SpeechError as exc:
        raise AppError(
            status=422, code="audio_unreadable", title="The file could not be read as audio"
        ) from exc
    if not 0.3 < info.duration_s <= MAX_SECONDS:
        raise AppError(
            status=422,
            code="audio_length",
            title="Recordings must be between 0.3 seconds and 15 minutes long",
        )
    sha = hashlib.sha256(data).hexdigest()
    key = f"audio/{sha}.{AUDIO_TYPES[mime]}"
    await store.put(key, data, mime)
    return {
        "storage_key": key,
        "mime": mime,
        "sha256": sha,
        "size_bytes": len(data),
        "duration_ms": round(info.duration_s * 1000),
    }


async def remove_file(store: ObjectStore, key: str | None) -> None:
    """Deletes a recording file nothing uses any more (after its draft was deleted or its file
    replaced). Best effort: the database change is already committed, and a file left behind
    is only storage, never shown to anyone."""
    if key is None:
        return
    try:
        await store.delete(key)
    except Exception:  # logged; the request itself succeeded
        log.warning("audio_file_delete_failed", key=key, exc_info=True)
