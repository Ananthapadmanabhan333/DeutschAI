"""Speaking practice for one learner: consent, recording checks, recognition, scoring, AI
feedback, storage of recordings, history and progress (docs/SPEAKING.md)."""

import hashlib
import math
import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import (
    AIGateway,
    CallContext,
    SpeechError,
    SpeechRecognizer,
    Transcript,
    probe_audio,
)
from deutschai.modules.ai.outputs import SpeakingFeedback
from deutschai.modules.billing.public import UsageMeter
from deutschai.modules.content.public import published_audio_segment
from deutschai.modules.identity.public import teaching_preferences
from deutschai.modules.speech import assess
from deutschai.modules.speech.catalog import Catalog, SentenceSet, SpeakingTask, catalog
from deutschai.modules.speech.models import SpeechAttempt, SpeechConsent, SpeechUsage
from deutschai.modules.speech.schemas import (
    CONSENT_TEXT,
    CONSENT_VERSION,
    PRACTICE_NOTE,
    ConsentOut,
    FeedbackStatus,
    FluencyOut,
    SentenceSetOut,
    SetProgress,
    SpeakingTaskOut,
    SpeechAttemptOut,
    SpeechAttemptSummary,
    SpeechProgressOut,
    TranscriptionOut,
    WeekOut,
    WordCount,
    WordResultOut,
)
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.ids import uuid7
from deutschai.platform.logging import get_logger
from deutschai.platform.pagination import PageParams, keyset_page
from deutschai.platform.storage import ObjectStore

log = get_logger("deutschai.speech")

LANGUAGE_NAMES = {"en": "English", "hi": "Hindi", "ml": "Malayalam", "ta": "Tamil", "te": "Telugu"}
# Browsers record WebM/Opus (Chrome, Firefox, Edge) or MP4/AAC (Safari); files may be WAV,
# MP3 or Ogg. The content is decoded to check it, whatever the header says.
AUDIO_TYPES = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
}
MIN_SECONDS = 0.4


def set_out(s: SentenceSet, cat: Catalog) -> SentenceSetOut:
    return SentenceSetOut(
        id=s.id,
        kind=s.kind,
        level=s.level,
        title=s.title,
        focus=s.focus,
        sentences=list(s.sentences),
        reviewed=cat.reviewed_by is not None,
    )


def task_out(t: SpeakingTask, cat: Catalog) -> SpeakingTaskOut:
    return SpeakingTaskOut(
        id=t.id,
        level=t.level,
        title=t.title,
        prompt_de=t.prompt_de,
        instructions=t.instructions,
        content_points=list(t.content_points),
        prep_seconds=t.prep_seconds,
        max_seconds=t.max_seconds,
        min_words=t.min_words,
        reviewed=cat.reviewed_by is not None,
    )


@dataclass(frozen=True)
class Upload:
    data: bytes
    content_type: str


def _base_type(content_type: str | None) -> str:
    return (content_type or "").split(";", 1)[0].strip().lower()


class SpeechService:
    def __init__(
        self,
        session: AsyncSession,
        gateway: AIGateway,
        recognizer: SpeechRecognizer,
        store: ObjectStore,
        settings: Settings,
        user_id: uuid.UUID,
        request_id: str | None = None,
        cat: Catalog | None = None,
        now: datetime | None = None,
        meter: UsageMeter | None = None,
    ) -> None:
        # Plan allowances (docs/BILLING.md): recognised audio counts as voice seconds, and a
        # speaking task with feedback as a speaking task.
        self.meter = meter
        self.session = session
        self.gateway = gateway
        self.recognizer = recognizer
        self.store = store
        self.settings = settings
        self.user_id = user_id
        self.request_id = request_id
        self.catalog = cat or catalog()
        self.now = now or datetime.now(UTC)
        self._duration = 0.0  # seconds, of the recording being handled

    # --- consent -----------------------------------------------------------------------------

    async def consent(self) -> ConsentOut:
        row = await self.session.get(SpeechConsent, self.user_id)
        current = row is not None and row.version == CONSENT_VERSION
        days = self.settings.speech_recording_retention_days
        return ConsentOut(
            processing=bool(row and row.processing and current),
            keep_recordings=bool(row and row.keep_recordings and current),
            version=row.version if row else None,
            current_version=CONSENT_VERSION,
            retention_days=days,
            text=[t.format(days=days) for t in CONSENT_TEXT],
            updated_at=row.updated_at if row else None,
        )

    async def set_consent(self, processing: bool, keep_recordings: bool) -> ConsentOut:
        keep = processing and keep_recordings
        row = await self.session.get(SpeechConsent, self.user_id)
        if row is None:
            row = SpeechConsent(user_id=self.user_id, processing=processing, keep_recordings=keep)
            self.session.add(row)
        row.processing, row.keep_recordings, row.version = processing, keep, CONSENT_VERSION
        row.updated_at = self.now
        if not keep:
            await self._delete_recordings()
        await self.session.commit()
        return await self.consent()

    async def _require_consent(self) -> SpeechConsent:
        row = await self.session.get(SpeechConsent, self.user_id)
        if row is None or not row.processing or row.version != CONSENT_VERSION:
            raise conflict(
                "speech_consent_required",
                "Allow voice processing first",
                "Speaking practice needs your consent to process your voice. You can give it "
                "on the speaking page.",
            )
        return row

    async def _delete_recordings(self) -> int:
        rows = (
            await self.session.execute(
                select(SpeechAttempt.id, SpeechAttempt.recording_key).where(
                    SpeechAttempt.user_id == self.user_id,
                    SpeechAttempt.recording_key.is_not(None),
                )
            )
        ).all()
        for _, key in rows:
            if key:
                await self.store.delete(key)
        if rows:
            await self.session.execute(
                update(SpeechAttempt)
                .where(SpeechAttempt.id.in_([r.id for r in rows]))
                .values(recording_key=None, recording_mime=None, recording_expires_at=None)
            )
        return len(rows)

    # --- recordings in -----------------------------------------------------------------------

    async def _accept(self, upload: Upload, max_seconds: int) -> float:
        """Checks a recording before anything is recognised; returns its loudness (RMS)."""
        if not upload.data:
            raise AppError(status=422, code="speech_empty", title="The recording is empty")
        if len(upload.data) > self.settings.speech_max_upload_bytes:
            raise AppError(
                status=413,
                code="speech_too_large",
                title="The recording is too large",
                detail=f"Recordings can be at most {max_seconds} seconds long.",
            )
        if _base_type(upload.content_type) not in AUDIO_TYPES:
            raise AppError(
                status=415,
                code="speech_unsupported_format",
                title="This audio format isn't supported",
                detail="Record in the app, or upload WebM, Ogg, MP4, MP3 or WAV audio.",
            )
        try:
            info = probe_audio(upload.data)
        except SpeechError as exc:
            raise AppError(
                status=422, code="speech_unreadable", title="The recording could not be read"
            ) from exc
        if info.duration_s < MIN_SECONDS:
            raise AppError(
                status=422,
                code="speech_too_short",
                title="The recording is too short",
                detail="Hold the button while you speak, then stop.",
            )
        limit = min(max_seconds, self.settings.speech_max_seconds) + 2  # a little slack
        if info.duration_s > limit:
            raise AppError(
                status=422,
                code="speech_too_long",
                title="The recording is too long",
                detail=f"This exercise allows up to {max_seconds} seconds.",
            )
        used = await self.seconds_today()
        if used + info.duration_s > self.settings.speech_daily_seconds_per_user:
            raise AppError(
                status=429,
                code="speech_daily_limit",
                title="You've reached today's speaking limit",
                detail="It resets at midnight UTC.",
            )
        if self.meter:
            await self.meter.check("voice_seconds", math.ceil(info.duration_s))
        self._duration = info.duration_s
        return info.rms

    async def seconds_today(self) -> int:
        start = self.now.replace(hour=0, minute=0, second=0, microsecond=0)
        total = await self.session.scalar(
            select(func.coalesce(func.sum(SpeechUsage.audio_ms), 0)).where(
                SpeechUsage.user_id == self.user_id, SpeechUsage.created_at >= start
            )
        )
        return int(total or 0) // 1000

    async def _recognise(self, upload: Upload, purpose: str) -> Transcript:
        audio_ms = max(1, round(self._duration * 1000))
        self.session.add(SpeechUsage(user_id=self.user_id, purpose=purpose, audio_ms=audio_ms))
        if self.meter:
            await self.meter.record("voice_seconds", math.ceil(audio_ms / 1000))
        await self.session.flush()
        try:
            transcript = await self.recognizer.transcribe(upload.data, language="de")
        except SpeechError as exc:
            await self.session.commit()  # the usage still counts
            if exc.code == "audio_unreadable":
                raise AppError(
                    status=422, code="speech_unreadable", title="The recording could not be read"
                ) from exc
            log.error("speech.recognition_failed", error=str(exc))
            raise AppError(
                status=503,
                code="speech_unavailable",
                title="Speech recognition isn't available right now",
                detail="Your recording wasn't saved. Please try again in a moment.",
            ) from exc
        log.info(
            "speech.recognised",
            model=transcript.model,
            audio_seconds=transcript.duration_s,
            latency_ms=transcript.latency_ms,
            words=len(transcript.words),
        )
        return transcript

    async def _keep(self, consent: SpeechConsent, attempt: SpeechAttempt, upload: Upload) -> None:
        if not consent.keep_recordings or attempt.outcome == "no_speech":
            return
        base = _base_type(upload.content_type)
        key = f"recordings/{self.user_id}/{attempt.id}.{AUDIO_TYPES[base]}"
        try:
            await self.store.put(key, upload.data, base)
        except Exception:  # storage is optional for the result: keep the score, say so
            log.exception("speech.recording_not_stored")
            return
        attempt.recording_key = key
        attempt.recording_mime = base
        attempt.recording_expires_at = self.now + timedelta(
            days=self.settings.speech_recording_retention_days
        )

    # --- sentences ---------------------------------------------------------------------------

    def _sentence(self, set_id: str, index: int) -> tuple[SentenceSet, str]:
        found = self.catalog.set(set_id)
        if found is None or not 0 <= index < len(found.sentences):
            raise not_found("Sentence")
        return found, found.sentences[index]

    async def attempt_sentence(self, set_id: str, index: int, upload: Upload) -> SpeechAttemptOut:
        sentence_set, sentence = self._sentence(set_id, index)
        consent = await self._require_consent()
        rms = await self._accept(upload, max_seconds=30)
        transcript = await self._recognise(upload, sentence_set.kind)
        result = assess.score_sentence(sentence, transcript, rms)
        row = SpeechAttempt(
            id=uuid7(),
            user_id=self.user_id,
            kind=sentence_set.kind,
            item_id=f"{set_id}#{index}",
            level=sentence_set.level.value,
            target_text=sentence,
            transcript=transcript.text,
            outcome=result.outcome,
            clarity_percent=result.clarity_percent,
            words_per_minute=result.fluency.words_per_minute,
            result=result.to_json(),
            stt_model=transcript.model,
            audio_ms=max(1, round(self._duration * 1000)),
        )
        await self._keep(consent, row, upload)
        self.session.add(row)
        await self.session.commit()
        return self.out(row)

    async def attempt_shadowing(
        self, asset_id: uuid.UUID, index: int, upload: Upload
    ) -> SpeechAttemptOut:
        """Repeating a sentence of a published listening recording (docs/LISTENING.md)."""
        found = await published_audio_segment(self.session, asset_id, index)
        if found is None:
            raise not_found("Sentence")
        asset, sentence = found
        consent = await self._require_consent()
        rms = await self._accept(upload, max_seconds=30)
        transcript = await self._recognise(upload, "shadowing")
        result = assess.score_sentence(sentence, transcript, rms)
        row = SpeechAttempt(
            id=uuid7(),
            user_id=self.user_id,
            kind="shadowing",
            item_id=f"{asset_id}#{index}",
            level=asset.cefr_level.value,
            target_text=sentence,
            transcript=transcript.text,
            outcome=result.outcome,
            clarity_percent=result.clarity_percent,
            words_per_minute=result.fluency.words_per_minute,
            result=result.to_json(),
            stt_model=transcript.model,
            audio_ms=max(1, round(self._duration * 1000)),
        )
        await self._keep(consent, row, upload)
        self.session.add(row)
        await self.session.commit()
        return self.out(row)

    # --- speaking tasks ----------------------------------------------------------------------

    async def attempt_task(self, task_id: str, upload: Upload) -> SpeechAttemptOut:
        task = self.catalog.task(task_id)
        if task is None:
            raise not_found("Speaking task")
        consent = await self._require_consent()
        if self.meter:
            await self.meter.check("speaking_task")
        rms = await self._accept(upload, max_seconds=task.max_seconds)
        transcript = await self._recognise(upload, "task")
        speech = assess.assess_free_speech(transcript, rms)
        feedback: SpeakingFeedback | None = None
        status: FeedbackStatus = "skipped"
        model = prompt_version = None
        if speech.outcome == "scored":
            feedback, model, prompt_version = await self._feedback(task, speech)
            status = "ready" if feedback else "unavailable"
        result = speech.to_json() | {"feedback_status": status}
        row = SpeechAttempt(
            id=uuid7(),
            user_id=self.user_id,
            kind="task",
            item_id=task.id,
            level=task.level.value,
            target_text=None,
            transcript=transcript.text,
            outcome=speech.outcome,
            clarity_percent=None,
            words_per_minute=speech.fluency.words_per_minute,
            result=result,
            feedback=feedback.model_dump(mode="json") if feedback else None,
            feedback_model=model,
            feedback_prompt_version=prompt_version,
            stt_model=transcript.model,
            audio_ms=max(1, round(self._duration * 1000)),
        )
        await self._keep(consent, row, upload)
        self.session.add(row)
        if self.meter and status == "ready":
            await self.meter.record("speaking_task", scope=task.id)
        await self.session.commit()
        return self.out(row)

    async def _feedback(
        self, task: SpeakingTask, speech: assess.FreeSpeech
    ) -> tuple[SpeakingFeedback | None, str | None, str | None]:
        prefs = await teaching_preferences(self.session, self.user_id)
        variables = {
            "level": task.level.value,
            "language": LANGUAGE_NAMES.get(prefs.explanation_language.value, "English"),
            "task_title": task.title,
            "task_prompt": f"{task.prompt_de} ({task.instructions})",
            "content_points": "\n".join(f"{i}. {p}" for i, p in enumerate(task.content_points, 1)),
            "point_count": str(len(task.content_points)),
            "duration": f"{round(self._duration)} seconds, {speech.fluency.words} words",
            "transcript": speech.marked[:4000],
            "unsure_words": ", ".join(speech.unsure_words)[:1000] or "none",
        }
        ctx = CallContext(
            feature="speaking.evaluate", user_id=self.user_id, request_id=self.request_id
        )
        try:
            result = await self.gateway.run("speaking.evaluate", variables, ctx)
        except AppError as exc:
            # The transcript and fluency are still worth keeping; the learner is told.
            log.warning("speech.feedback_unavailable", code=exc.code)
            return None, None, None
        if not isinstance(result.output, SpeakingFeedback):
            return None, None, None
        return (
            result.output,
            result.model,
            f"{result.prompt_id}@{result.prompt_version}",
        )

    # --- role-play voice turns ---------------------------------------------------------------

    async def transcribe(self, upload: Upload) -> TranscriptionOut:
        """A voice turn: recognised and returned for the learner to confirm, not stored."""
        await self._require_consent()
        rms = await self._accept(upload, max_seconds=60)
        transcript = await self._recognise(upload, "role_play")
        speech = assess.assess_free_speech(transcript, rms)
        await self.session.commit()
        return TranscriptionOut(
            transcript=transcript.text,
            marked=speech.marked,
            unsure_words=speech.unsure_words,
            outcome=speech.outcome,
            hint=speech.hint,
            duration_seconds=round(self._duration, 1),
        )

    # --- reading -----------------------------------------------------------------------------

    def _title(self, row: SpeechAttempt) -> str:
        if row.kind == "shadowing":
            text = row.target_text or ""
            return "Shadowing: " + (text if len(text) <= 40 else text[:39].rstrip() + "…")
        if row.kind == "task":
            task = self.catalog.task(row.item_id)
            return task.title if task else "A retired task"
        found = self.catalog.set(row.item_id.split("#", 1)[0])
        return found.title if found else "A retired set"

    def _has_recording(self, row: SpeechAttempt) -> bool:
        return (
            row.recording_key is not None
            and row.recording_expires_at is not None
            and row.recording_expires_at > self.now
        )

    def out(self, row: SpeechAttempt) -> SpeechAttemptOut:
        r: dict[str, Any] = row.result
        words = r.get("words") if row.kind != "task" else None
        feedback = SpeakingFeedback.model_validate(row.feedback) if row.feedback else None
        status: FeedbackStatus = (
            r.get("feedback_status", "skipped") if row.kind == "task" else "not_requested"
        )
        return SpeechAttemptOut(
            id=row.id,
            created_at=row.created_at or self.now,
            kind=row.kind,  # type: ignore[arg-type]
            item_id=row.item_id,
            title=self._title(row),
            level=row.level,  # type: ignore[arg-type]
            target_text=row.target_text,
            transcript=row.transcript,
            outcome=row.outcome,  # type: ignore[arg-type]
            hint=r.get("hint"),
            clarity_percent=row.clarity_percent,
            words=[WordResultOut(**w) for w in words] if words is not None else None,
            extra_words=list(r.get("extra_words", [])),
            unsure_words=list(r.get("unsure_words", [])),
            fluency=FluencyOut(**r["fluency"]),
            feedback=feedback,
            feedback_status=status,
            note=PRACTICE_NOTE,
            stt_model=row.stt_model,
            feedback_model=row.feedback_model,
            has_recording=self._has_recording(row),
            recording_expires_at=row.recording_expires_at if self._has_recording(row) else None,
        )

    async def _own(self, attempt_id: uuid.UUID) -> SpeechAttempt:
        row = await self.session.scalar(
            select(SpeechAttempt).where(
                SpeechAttempt.id == attempt_id, SpeechAttempt.user_id == self.user_id
            )
        )
        if row is None:
            raise not_found("Recording")
        return row

    async def get(self, attempt_id: uuid.UUID) -> SpeechAttemptOut:
        return self.out(await self._own(attempt_id))

    async def recording(self, attempt_id: uuid.UUID) -> tuple[bytes, str]:
        row = await self._own(attempt_id)
        if not self._has_recording(row) or row.recording_key is None:
            raise not_found("Recording")
        stored = await self.store.get(row.recording_key)
        if stored is None:
            raise not_found("Recording")
        return stored.data, row.recording_mime or stored.content_type

    async def history(
        self, params: PageParams, kind: str | None = None
    ) -> tuple[list[SpeechAttemptSummary], str | None]:
        stmt = select(SpeechAttempt).where(SpeechAttempt.user_id == self.user_id)
        if kind:
            stmt = stmt.where(SpeechAttempt.kind == kind)
        rows, cursor = await keyset_page(
            self.session, stmt, [SpeechAttempt.created_at, SpeechAttempt.id], params
        )
        return [
            SpeechAttemptSummary(
                id=r.id,
                created_at=r.created_at,
                kind=r.kind,  # type: ignore[arg-type]
                item_id=r.item_id,
                title=self._title(r),
                level=r.level,  # type: ignore[arg-type]
                outcome=r.outcome,  # type: ignore[arg-type]
                clarity_percent=r.clarity_percent,
                words_per_minute=r.words_per_minute,
                has_recording=self._has_recording(r),
            )
            for r in rows
        ], cursor

    async def delete(self, attempt_id: uuid.UUID) -> None:
        row = await self._own(attempt_id)
        if row.recording_key:
            await self.store.delete(row.recording_key)
        await self.session.execute(delete(SpeechAttempt).where(SpeechAttempt.id == row.id))
        await self.session.commit()

    async def progress(self, days: int = 56) -> SpeechProgressOut:
        since = self.now - timedelta(days=days)
        rows = (
            await self.session.scalars(
                select(SpeechAttempt)
                .where(SpeechAttempt.user_id == self.user_id, SpeechAttempt.created_at >= since)
                .order_by(SpeechAttempt.created_at)
            )
        ).all()
        scored = [r for r in rows if r.outcome == "scored"]
        clarity = [r.clarity_percent for r in scored if r.clarity_percent is not None]
        wpm = [r.words_per_minute for r in scored if r.words_per_minute is not None]
        weeks: dict[Any, list[SpeechAttempt]] = defaultdict(list)
        for r in rows:
            day = r.created_at.date()
            weeks[day - timedelta(days=day.weekday())].append(r)
        week_out = []
        for start, items in sorted(weeks.items()):
            c = [i.clarity_percent for i in items if i.clarity_percent is not None]
            w = [i.words_per_minute for i in items if i.words_per_minute is not None]
            week_out.append(
                WeekOut(
                    week_start=start,
                    attempts=len(items),
                    clarity_avg=round(sum(c) / len(c)) if c else None,
                    words_per_minute_avg=round(sum(w) / len(w)) if w else None,
                )
            )
        by_set: dict[str, list[SpeechAttempt]] = defaultdict(list)
        for r in rows:
            if r.kind != "task":
                by_set[r.item_id.split("#", 1)[0]].append(r)
        sets = []
        for set_id, items in by_set.items():
            found = self.catalog.set(set_id)
            best = [i.clarity_percent for i in items if i.clarity_percent is not None]
            sets.append(
                SetProgress(
                    set_id=set_id,
                    title=found.title if found else set_id,
                    attempts=len(items),
                    best_clarity=max(best) if best else None,
                )
            )
        hardest = assess.word_difficulties([r.result for r in scored if r.kind != "task"])
        return SpeechProgressOut(
            attempts=len(rows),
            scored=len(scored),
            clarity_avg=round(sum(clarity) / len(clarity)) if clarity else None,
            words_per_minute_avg=round(sum(wpm) / len(wpm)) if wpm else None,
            weeks=week_out,
            hardest_words=[WordCount(word=w, count=c) for w, c in hardest[:8]],
            sets=sorted(sets, key=lambda s: s.title),
            seconds_today=await self.seconds_today(),
            daily_limit_seconds=self.settings.speech_daily_seconds_per_user,
            note=PRACTICE_NOTE,
        )

    # --- model audio -------------------------------------------------------------------------

    async def speak(self, text: str) -> tuple[bytes, str]:
        """German text read aloud by the configured voice, generated once and cached."""
        ctx = CallContext(
            feature="speech.synthesize", user_id=self.user_id, request_id=self.request_id
        )
        return await cached_speech(self.gateway, self.store, text, ctx)


async def cached_speech(
    gateway: AIGateway, store: ObjectStore, text: str, ctx: CallContext
) -> tuple[bytes, str]:
    """The cache is shared: the same text, prompt version and voice give the same audio to
    everyone, so each sentence is generated once."""
    text = " ".join(text.split())
    task = gateway.catalog.task("speech.synthesize")
    digest = hashlib.sha256(f"{task.prompt}|{task.voice}|{text}".encode()).hexdigest()
    key = f"tts/{digest}.mp3"
    cached = await store.get(key)
    if cached is not None:
        return cached.data, cached.content_type
    result = await gateway.run("speech.synthesize", {"text": text}, ctx)
    if not result.audio:
        raise AppError(status=503, code="speech_voice_unavailable", title="No audio")
    mime = result.audio_mime or "audio/mpeg"
    try:
        await store.put(key, result.audio, mime)
    except Exception:
        log.exception("speech.tts_not_cached")
    return result.audio, mime


async def purge_expired_recordings(session: AsyncSession, store: ObjectStore, now: datetime) -> int:
    """Deletes kept recordings whose retention has ended, and recording files whose attempt no
    longer exists (deleted with its learner's account, for example). Run hourly
    (docs/SPEAKING.md); returns how many files were deleted."""
    rows = (
        await session.execute(
            select(SpeechAttempt.id, SpeechAttempt.recording_key).where(
                SpeechAttempt.recording_key.is_not(None),
                SpeechAttempt.recording_expires_at <= now,
            )
        )
    ).all()
    for _, key in rows:
        if key:
            await store.delete(key)
    if rows:
        await session.execute(
            update(SpeechAttempt)
            .where(SpeechAttempt.id.in_([r.id for r in rows]))
            .values(recording_key=None, recording_mime=None, recording_expires_at=None)
        )
    await session.commit()
    known = set(
        (
            await session.scalars(
                select(SpeechAttempt.recording_key).where(SpeechAttempt.recording_key.is_not(None))
            )
        ).all()
    )
    orphans = [k for k in await store.keys("recordings/") if k not in known]
    for key in orphans:
        await store.delete(key)
    return len(rows) + len(orphans)
