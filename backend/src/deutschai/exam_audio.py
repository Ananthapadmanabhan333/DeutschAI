"""Voices the listening scripts of the exam practice papers (docs/EXAMS.md).

    uv run --env-file .env python -m deutschai.exam_audio [--slug SLUG] [--publish-unreviewed]

Each line of a script is spoken by its voice's text-to-speech task (``exam.voice.f1`` and so
on, Gemini TTS), the lines are joined with short pauses into one MP3, and the recording gets its
file and one timed segment per line. Only recordings that have no file yet are voiced, so the
command can be run again after a failure. The voices are computer-generated: the recordings
stay marked synthetic and every exam screen says so. ``--publish-unreviewed`` (local and test
databases only) then publishes the recordings and the papers without review.

Every call goes through the AI gateway and is recorded in the call ledger with its cost.
"""

import argparse
import asyncio
import io
import sys
import uuid
from dataclasses import dataclass

import av
import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.content_import import UNREVIEWED_NOTE, check_unreviewed_allowed
from deutschai.exam_content import AudioScript, PaperFile, paper_files, read_paper
from deutschai.modules.ai import AIGateway, CallContext
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.ledger import DbLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.content.audio import store_audio
from deutschai.modules.content.exam_papers import PaperBody
from deutschai.modules.content.models import AudioAsset, ExamPaper
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.service import ContentAdminService
from deutschai.platform.config import Settings, get_settings
from deutschai.platform.db import engine_options
from deutschai.platform.errors import AppError
from deutschai.platform.storage import ObjectStore, build_object_store
from deutschai.platform.types import PublicationStatus

RATE = 24000
LEAD_IN_S = 0.6  # silence before the first line
PAUSE_S = 0.7  # between lines


@dataclass
class Voiced:
    data: bytes
    segments: list[dict[str, object]]


def decode(mp3: bytes) -> np.ndarray:
    """Mono float samples at RATE."""
    container = av.open(io.BytesIO(mp3), mode="r")
    resampler = av.AudioResampler(format="flt", layout="mono", rate=RATE)
    chunks = []
    for frame in container.decode(audio=0):
        for out in resampler.resample(frame):
            chunks.append(out.to_ndarray().reshape(-1))
    for out in resampler.resample(None):
        chunks.append(out.to_ndarray().reshape(-1))
    container.close()
    return np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float32)


def encode(samples: np.ndarray) -> bytes:
    buffer = io.BytesIO()
    container = av.open(buffer, mode="w", format="mp3")
    stream = container.add_stream("libmp3lame", rate=RATE)
    stream.layout = "mono"
    stream.bit_rate = 64000
    frame_size = 1152
    pts = 0
    for start in range(0, len(samples), frame_size):
        chunk = samples[start : start + frame_size].astype(np.float32).reshape(1, -1)
        frame = av.AudioFrame.from_ndarray(chunk, format="flt", layout="mono")
        frame.sample_rate = RATE
        frame.pts = pts
        pts += chunk.shape[1]
        for packet in stream.encode(frame):
            container.mux(packet)
    for packet in stream.encode(None):
        container.mux(packet)
    container.close()
    return buffer.getvalue()


async def voice(gateway: AIGateway, script: AudioScript) -> Voiced:
    pieces = [np.zeros(int(LEAD_IN_S * RATE), dtype=np.float32)]
    segments: list[dict[str, object]] = []
    position = len(pieces[0])
    ctx = CallContext(feature="exams.voice")
    for i, line in enumerate(script.lines):
        result = await gateway.run(f"exam.voice.{line.voice}", {"text": line.text}, ctx)
        if not result.audio:
            raise AppError(status=503, code="speech_voice_unavailable", title="No audio")
        samples = decode(result.audio)
        start = position
        pieces.append(samples)
        position += len(samples)
        text = f"{line.label}: {line.text}" if len(script.speakers) > 1 else line.text
        segments.append(
            {
                "start_ms": round(1000 * start / RATE),
                "end_ms": round(1000 * position / RATE),
                "text": text,
            }
        )
        if i < len(script.lines) - 1:
            gap = np.zeros(int(PAUSE_S * RATE), dtype=np.float32)
            pieces.append(gap)
            position += len(gap)
    pieces.append(np.zeros(int(0.3 * RATE), dtype=np.float32))
    return Voiced(encode(np.concatenate(pieces)), segments)


async def run(settings: Settings, slug: str | None, publish_unreviewed: bool) -> int:
    if publish_unreviewed:
        check_unreviewed_allowed(settings)
    url, options = engine_options(settings)
    engine = create_async_engine(url, **options)
    sessionmaker = async_sessionmaker(engine, expire_on_commit=False)
    from deutschai.modules.ai import build_providers

    gateway = AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=MemoryLimits(),
        ledger=DbLedger(sessionmaker),
    )
    store: ObjectStore = build_object_store(settings, settings.content_audio_bucket)
    voiced = 0
    try:
        for path in paper_files():
            paper_file = read_paper(path)
            if slug and paper_file.slug != slug:
                continue
            async with sessionmaker() as session:
                voiced += await voice_paper(session, gateway, store, paper_file, publish_unreviewed)
    finally:
        await engine.dispose()
    print(f"Voiced {voiced} recordings.")
    return 0


async def voice_paper(
    session: AsyncSession,
    gateway: AIGateway,
    store: ObjectStore,
    paper_file: PaperFile,
    publish_unreviewed: bool,
) -> int:
    paper = await session.scalar(select(ExamPaper).where(ExamPaper.slug == paper_file.slug))
    if paper is None:
        print(f"{paper_file.slug}: not imported yet (run deutschai.content_import first)")
        return 0
    body = PaperBody.model_validate(paper.body)
    ids = {a.id: a.asset_id for m in body.modules for p in m.parts for a in p.audio}
    service = ContentAdminService(ContentRepository(session), None)
    count = 0
    for script in paper_file.scripts:
        asset = await session.get(AudioAsset, uuid.UUID(str(ids[script.id])))
        if asset is None:
            continue
        if asset.storage_key is None:
            result = await voice(gateway, script)
            fields = await store_audio(store, result.data, "audio/mpeg")
            for name, value in fields.items():
                setattr(asset, name, value)
            asset.segments = result.segments
            await session.commit()
            count += 1
            print(f"  voiced {asset.title} ({fields['duration_ms'] / 1000:.1f} s)")
        if publish_unreviewed and asset.status is PublicationStatus.DRAFT:
            await service.publish(asset, UNREVIEWED_NOTE, reviewed=False)
            await session.commit()
    if publish_unreviewed and paper.status is PublicationStatus.DRAFT:
        await service.publish(paper, UNREVIEWED_NOTE, reviewed=False)
        await session.commit()
        print(f"  published {paper.title} (unreviewed, local development)")
    return count


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--slug", help="only this paper")
    parser.add_argument(
        "--publish-unreviewed",
        action="store_true",
        help="publish the recordings and papers without review (local and test only)",
    )
    args = parser.parse_args(argv)
    try:
        return asyncio.run(run(get_settings(), args.slug, args.publish_unreviewed))
    except AppError as exc:
        print(f"Stopped: {exc.title} ({exc.code})", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
