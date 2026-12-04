"""Speech recognition on this server with faster-whisper (MIT licence, CTranslate2).

The model is loaded on first use from ``speech_whisper_dir`` (downloaded from Hugging Face the
first time). Recognition is CPU-bound, so it runs in a worker thread, one recording at a time
per process.

The expected sentence is never given as a prompt or hotwords: biasing the recogniser towards
it would hide pronunciation problems. An optional style prompt (``speech_whisper_prompt``)
shows the kind of transcript wanted: verbatim, errors included.
"""

import asyncio
import time
from pathlib import Path
from typing import Any

from deutschai.modules.ai.speech import RecognisedWord, SpeechError, Transcript, decode_16k


class WhisperRecognizer:
    def __init__(
        self,
        model: str,
        directory: str,
        device: str = "cpu",
        compute_type: str = "int8",
        prompt: str | None = None,
    ) -> None:
        self.name = f"faster-whisper:{model}"
        self._model_name = model
        self._directory = directory
        self._device = device
        self._compute_type = compute_type
        self._prompt = prompt
        self._model: Any = None
        self._load_lock = asyncio.Lock()
        self._run_lock = asyncio.Lock()

    async def _loaded(self) -> Any:
        if self._model is None:
            async with self._load_lock:
                if self._model is None:
                    self._model = await asyncio.to_thread(self._load)
        return self._model

    def _load(self) -> Any:
        from faster_whisper import WhisperModel

        root = Path(self._directory)
        local = root / self._model_name
        source = str(local) if (local / "model.bin").exists() else self._model_name
        return WhisperModel(
            source,
            device=self._device,
            compute_type=self._compute_type,
            download_root=str(root),
        )

    async def transcribe(self, audio: bytes, *, language: str = "de") -> Transcript:
        try:
            model = await self._loaded()
        except Exception as exc:
            raise SpeechError(
                "speech_unavailable", "The speech recogniser could not start"
            ) from exc
        started = time.perf_counter()
        async with self._run_lock:
            try:
                return await asyncio.to_thread(self._run, model, audio, language, started)
            except SpeechError:
                raise
            except Exception as exc:
                raise SpeechError("speech_unavailable", "Speech recognition failed") from exc

    def _run(self, model: Any, audio: bytes, language: str, started: float) -> Transcript:
        samples = decode_16k(audio)  # PyAV; faster-whisper's own decoder breaks on PyAV 16+
        if not samples.size:
            raise SpeechError("audio_unreadable", "The recording has no sound")
        segments, info = model.transcribe(
            samples,
            language=language,
            task="transcribe",
            beam_size=5,
            word_timestamps=True,
            vad_filter=True,
            condition_on_previous_text=False,
            initial_prompt=self._prompt,
        )
        words: list[RecognisedWord] = []
        texts: list[str] = []
        for segment in segments:
            texts.append(segment.text.strip())
            for w in segment.words or []:
                words.append(
                    RecognisedWord(
                        text=w.word.strip(),
                        start=round(float(w.start), 2),
                        end=round(float(w.end), 2),
                        probability=round(float(w.probability), 3),
                    )
                )
        return Transcript(
            text=" ".join(t for t in texts if t),
            words=tuple(w for w in words if w.text),
            duration_s=round(len(samples) / 16000, 2),
            language=info.language,
            language_probability=round(float(info.language_probability), 3),
            model=self.name,
            latency_ms=int((time.perf_counter() - started) * 1000),
        )

    async def aclose(self) -> None:
        self._model = None
