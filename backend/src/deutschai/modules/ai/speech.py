"""Speech recognition (ADR-011): the interface other modules use, and audio checks.

The recogniser must return word timestamps and a per-word confidence (or a documented proxy),
so that words it is unsure of are never counted as a learner's errors. Only this module
imports speech libraries.
"""

import io
from dataclasses import dataclass
from typing import Any, Protocol

import numpy as np


@dataclass(frozen=True)
class RecognisedWord:
    text: str
    start: float  # seconds from the start of the recording
    end: float
    # 0 to 1. faster-whisper gives the word's mean token probability, a documented proxy for
    # confidence (docs/SPEAKING.md says how the thresholds were set).
    probability: float


@dataclass(frozen=True)
class Transcript:
    text: str
    words: tuple[RecognisedWord, ...]
    duration_s: float  # length of the whole recording
    language: str
    language_probability: float
    model: str  # "<engine>:<model>", stored with each result
    latency_ms: int


class SpeechError(Exception):
    """``code`` is "audio_unreadable" (the file is not audio we can decode) or
    "speech_unavailable" (the recogniser failed)."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


class SpeechRecognizer(Protocol):
    name: str

    async def transcribe(self, audio: bytes, *, language: str = "de") -> Transcript: ...

    async def aclose(self) -> None: ...


@dataclass(frozen=True)
class AudioInfo:
    duration_s: float
    peak: float  # 0 to 1, the loudest sample
    rms: float  # 0 to 1, average loudness


def decode_16k(audio: bytes) -> "np.ndarray[Any, np.dtype[np.float32]]":
    """The recording as 16 kHz mono float samples, the recogniser's input. Raises
    SpeechError("audio_unreadable") for anything that is not decodable audio."""
    import av

    try:
        with av.open(io.BytesIO(audio), mode="r") as container:
            if not container.streams.audio:
                raise SpeechError("audio_unreadable", "The file has no audio track")
            resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
            chunks = []
            for frame in container.decode(audio=0):
                for out in resampler.resample(frame):
                    chunks.append(out.to_ndarray().reshape(-1))
            for out in resampler.resample(None):
                chunks.append(out.to_ndarray().reshape(-1))
    except SpeechError:
        raise
    except Exception as exc:  # PyAV raises many error types for broken input
        raise SpeechError("audio_unreadable", "The recording could not be read") from exc
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32)


def probe_audio(audio: bytes) -> AudioInfo:
    """Decodes the recording once to check that it is audio and how long and loud it is."""
    samples = decode_16k(audio)
    if not samples.size:
        return AudioInfo(0.0, 0.0, 0.0)
    return AudioInfo(
        duration_s=len(samples) / 16000,
        peak=float(np.max(np.abs(samples))),
        rms=float(np.sqrt(np.mean(samples**2))),
    )
