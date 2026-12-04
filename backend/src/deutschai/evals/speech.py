"""The speech check (docs/SPEAKING.md): how the on-server recogniser and the scoring behave on
real and generated German audio.

    uv run --env-file .env python -m deutschai.evals.speech [--skip-generated] [--out DIR]

1. Native speech: 20 CC BY 4.0 recordings from Tatoeba (data/speech/tatoeba_clips.yaml),
   downloaded once into .cache/speech/tatoeba. Measures word error rate, how often a native
   speaker would be marked wrong (false errors), unsure words and speed.
2. Learner errors: 20 sentences with typical errors and their correct versions
   (data/speech/learner_sentences.yaml), read aloud by the configured text-to-speech voice
   (cached in .cache/speech/tts) and recognised. Measures whether the transcript keeps the
   learner's error (verbatim) or quietly corrects it, and whether sentence scoring flags the
   error word against the correct sentence.

Step 2 calls the text-to-speech provider (a fraction of a cent per sentence) the first time.
Writes speech-report.md and speech-run.json into --out (default evals-output/speech).
"""

import argparse
import asyncio
import hashlib
import json
import statistics
import sys
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import yaml

from deutschai.modules.speech import assess

DATA = Path(__file__).parent / "data" / "speech"
CACHE = Path(".cache/speech")


def words(text: str) -> list[str]:
    return [assess.normalise(w) for w in assess.words_of(text)]


def edit_distance(ref: list[str], hyp: list[str]) -> int:
    row = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        prev, row[0] = row[0], i
        for j, h in enumerate(hyp, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (r != h))
    return row[-1]


def wer(ref: str, hyp: str) -> float:
    r = words(ref)
    return edit_distance(r, words(hyp)) / max(len(r), 1)


@dataclass
class Row:
    id: str
    group: str
    reference: str
    transcript: str
    wer: float
    clarity: int | None
    outcome: str
    statuses: list[tuple[str, str]]
    latency_ms: int
    audio_s: float
    extra: dict[str, Any]


def _download(clip: dict[str, Any]) -> bytes:
    path = CACHE / "tatoeba" / f"{clip['audio_id']}.mp3"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(
            f"https://tatoeba.org/audio/download/{clip['audio_id']}",
            headers={"User-Agent": "speech-test-client/1.0"},
        )
        with urllib.request.urlopen(request, timeout=30) as response:  # noqa: S310 (fixed host)
            path.write_bytes(response.read())
    return path.read_bytes()


async def _speak(gateway: Any, text: str) -> bytes:
    from deutschai.modules.ai import CallContext

    task = gateway.catalog.task("speech.synthesize")
    key = hashlib.sha256(f"{task.prompt}|{task.voice}|{text}".encode()).hexdigest()[:24]
    path = CACHE / "tts" / f"{key}.mp3"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        result = await gateway.run("speech.synthesize", {"text": text}, CallContext("eval.speech"))
        if not result.audio:
            raise RuntimeError(f"no audio for {text!r}")
        path.write_bytes(result.audio)
    return path.read_bytes()


async def _recognise(
    recognizer: Any,
    row_id: str,
    group: str,
    target: str,
    audio: bytes,
    extra: dict[str, Any] | None = None,
) -> Row:
    from deutschai.modules.ai import probe_audio

    transcript = await recognizer.transcribe(audio)
    scored = assess.score_sentence(target, transcript, probe_audio(audio).rms)
    return Row(
        id=row_id,
        group=group,
        reference=target,
        transcript=transcript.text,
        wer=round(wer(target, transcript.text), 3),
        clarity=scored.clarity_percent,
        outcome=scored.outcome,
        statuses=[(w.word, w.status) for w in scored.words],
        latency_ms=transcript.latency_ms,
        audio_s=transcript.duration_s,
        extra=extra or {},
    )


async def run(skip_generated: bool) -> list[Row]:
    from deutschai.evals.run import gateway_for
    from deutschai.modules.ai import build_speech_recognizer
    from deutschai.platform.config import get_settings

    recognizer = build_speech_recognizer(get_settings())
    rows: list[Row] = []
    clips = yaml.safe_load((DATA / "tatoeba_clips.yaml").read_text(encoding="utf-8"))["clips"]
    for clip in clips:
        rows.append(
            await _recognise(
                recognizer,
                f"tatoeba_{clip['audio_id']}",
                "native",
                clip["text"],
                _download(clip),
                {"author": clip["author"]},
            )
        )
    if not skip_generated:
        gateway = gateway_for(None, {"speech.synthesize"})
        items = yaml.safe_load((DATA / "learner_sentences.yaml").read_text(encoding="utf-8"))
        try:
            for item in items["items"]:
                said = await _speak(gateway, item["said"])
                correct = await _speak(gateway, item["correct"])
                row = await _recognise(
                    recognizer,
                    item["id"],
                    "learner_error",
                    item["correct"],
                    said,
                    {"said": item["said"]},
                )
                # Verbatim: the transcript is compared with what was actually said.
                row.extra["wer_vs_said"] = round(wer(item["said"], row.transcript), 3)
                row.extra["wer_vs_correct"] = row.wer
                heard = words(row.transcript)
                if item.get("error_order"):
                    row.extra["kept_error"] = heard == words(item["said"])
                    row.extra["flagged"] = None  # word order isn't scored word by word
                else:
                    row.extra["kept_error"] = all(e in heard for e in item["error"])
                    # The correct words the learner did not say: does scoring against the
                    # correct sentence mark them?
                    changed = set(words(item["correct"])) - set(words(item["said"]))
                    marks = [st for w, st in row.statuses if assess.normalise(w) in changed]
                    row.extra["flagged"] = any(st in ("different", "missing") for st in marks)
                    row.extra["noticed"] = any(st != "clear" for st in marks)
                rows.append(row)
                rows.append(
                    await _recognise(
                        recognizer, item["id"] + "_ok", "learner_control", item["correct"], correct
                    )
                )
        finally:
            await gateway.aclose()
    await recognizer.aclose()
    return rows


def summary(rows: list[Row]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for group in ("native", "learner_control", "learner_error"):
        g = [r for r in rows if r.group == group]
        if not g:
            continue
        statuses = [s for r in g for _, s in r.statuses]
        ref_words = sum(len(words(r.reference)) for r in g)
        errors = sum(edit_distance(words(r.reference), words(r.transcript)) for r in g)
        out[group] = {
            "clips": len(g),
            "wer": round(errors / max(ref_words, 1), 3),
            "exact_transcripts": sum(r.wer == 0 for r in g),
            "word_statuses": {s: statuses.count(s) for s in sorted(set(statuses))},
            "clarity_100": sum(r.clarity == 100 for r in g),
            "outcomes": {o: sum(r.outcome == o for r in g) for o in {r.outcome for r in g}},
            "latency_p50_ms": int(statistics.median(r.latency_ms for r in g)),
            "real_time_factor": round(
                sum(r.latency_ms for r in g) / 1000 / max(sum(r.audio_s for r in g), 0.1), 2
            ),
        }
        if group == "learner_error":
            out[group]["errors_kept_verbatim"] = sum(bool(r.extra["kept_error"]) for r in g)
            word_level = [r for r in g if r.extra["flagged"] is not None]
            out[group]["word_errors_flagged"] = (
                f"{sum(bool(r.extra['flagged']) for r in word_level)} of {len(word_level)}"
            )
            out[group]["word_errors_noticed_incl_unsure"] = (
                f"{sum(bool(r.extra.get('noticed')) for r in word_level)} of {len(word_level)}"
            )
    return out


def report(rows: list[Row], result: dict[str, Any]) -> str:
    lines = ["# Speech check", "", "```json", json.dumps(result, indent=2), "```", ""]
    for r in rows:
        bad = [f"{w}:{s}" for w, s in r.statuses if s != "clear"]
        lines.append(
            f"- `{r.id}` ({r.group}) WER {r.wer:.0%}, clarity {r.clarity}, {r.outcome}: "
            f"{r.reference!r} → {r.transcript!r}"
            + (f" [{', '.join(bad)}]" if bad else "")
            + (f" {r.extra}" if r.group == "learner_error" else "")
        )
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--skip-generated", action="store_true")
    parser.add_argument("--out", type=Path, default=Path("evals-output/speech"))
    args = parser.parse_args()
    rows = asyncio.run(run(args.skip_generated))
    result = summary(rows)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "speech-run.json").write_text(
        json.dumps(
            {
                "run_at": datetime.now(UTC).isoformat(timespec="seconds"),
                "summary": result,
                "rows": [r.__dict__ for r in rows],
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (args.out / "speech-report.md").write_text(report(rows, result), encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
