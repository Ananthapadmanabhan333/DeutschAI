"""Scoring a recording from the recogniser's words, in code (docs/SPEAKING.md).

Nothing here judges pronunciation directly. For a sentence the learner read or repeated, the
measure is intelligibility to the speech recogniser: which target words it heard, and how sure
it was. Words it was unsure of are never counted as the learner's errors (PRD SPK-FR-04); if
too many are unsure, the learner is asked to repeat and nothing is scored.

The thresholds are set from the phase 11 audio checks (docs/SPEAKING.md, "Calibration") and
are not validated against teachers' judgements.
"""

import difflib
import itertools
import re
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from typing import Any, Literal

from deutschai.modules.ai import Transcript

# A recognised word below this probability is "unsure": shown, never counted against the
# learner.
UNSURE_BELOW = 0.45
# More than this share of unsure words (or nothing heard) means: ask to repeat, don't score.
MAX_UNSURE_SHARE = 0.34
# A gap between words at least this long counts as a pause (seconds).
PAUSE_SECONDS = 0.7
# Quieter recordings than this (RMS, 0 to 1) get a "speak closer to the microphone" hint.
QUIET_RMS = 0.01

_APOSTROPHE = "\u2019"
_WORD = re.compile(r"[^\W\d_]+(?:['\u2019-][^\W\d_]+)*|\d+")

WordStatus = Literal["clear", "unsure", "different", "missing"]
Outcome = Literal["scored", "repeat", "no_speech"]


_UNITS = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun",
          "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn",
          "achtzehn", "neunzehn"]  # fmt: skip
_TENS = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig",
         "neunzig"]  # fmt: skip


def number_word(n: int) -> str | None:
    """German words for 0 to 999, as the recogniser may write digits ("20" for "zwanzig")."""
    if n < 20:
        return _UNITS[n]
    if n < 100:
        tens, unit = divmod(n, 10)
        if unit == 0:
            return _TENS[tens]
        return ("ein" if unit == 1 else _UNITS[unit]) + "und" + _TENS[tens]
    if n < 1000:
        hundreds, rest = divmod(n, 100)
        head = ("ein" if hundreds == 1 else _UNITS[hundreds]) + "hundert"
        return head + ((number_word(rest) or "") if rest else "")
    return None


def normalise(word: str) -> str:
    if word.isdigit():
        spoken = number_word(int(word))
        if spoken is not None:
            word = spoken
    return word.casefold().replace("ß", "ss").replace(_APOSTROPHE, "'")


def words_of(text: str) -> list[str]:
    return _WORD.findall(text)


@dataclass(frozen=True)
class WordResult:
    word: str  # the target word as written
    status: WordStatus
    heard: str | None  # what the recogniser heard in its place
    probability: float | None


@dataclass(frozen=True)
class Fluency:
    words: int
    speaking_seconds: float  # first word start to last word end
    words_per_minute: int | None
    pauses: int
    longest_pause_seconds: float


@dataclass(frozen=True)
class SentenceResult:
    outcome: Outcome
    words: list[WordResult]
    extra_words: list[str]  # heard but not in the sentence
    clarity_percent: int | None  # clear / (clear + different + missing), when scored
    fluency: Fluency
    hint: str | None

    def to_json(self) -> dict[str, Any]:
        return asdict(self)


def fluency(transcript: Transcript) -> Fluency:
    words = transcript.words
    if not words:
        return Fluency(0, 0.0, None, 0, 0.0)
    span = max(words[-1].end - words[0].start, 0.0)
    gaps = [b.start - a.end for a, b in itertools.pairwise(words)]
    pauses = [g for g in gaps if g >= PAUSE_SECONDS]
    return Fluency(
        words=len(words),
        speaking_seconds=round(span, 2),
        words_per_minute=round(len(words) / span * 60) if span >= 1 else None,
        pauses=len(pauses),
        longest_pause_seconds=round(max(pauses, default=0.0), 2),
    )


def _hint(transcript: Transcript, rms: float | None) -> str | None:
    if rms is not None and rms < QUIET_RMS:
        return "The recording is very quiet. Speak closer to the microphone."
    if not transcript.words:
        return "No speech was heard. Check your microphone and try again."
    return None


def score_sentence(target: str, transcript: Transcript, rms: float | None = None) -> SentenceResult:
    """Aligns the recognised words with the sentence the learner read or repeated."""
    target_words = words_of(target)
    heard = [w for w in transcript.words if words_of(w.text)]
    flu = fluency(transcript)
    if not heard:
        return SentenceResult(
            "no_speech",
            [WordResult(w, "missing", None, None) for w in target_words],
            [],
            None,
            flu,
            _hint(transcript, rms) or "No speech was heard.",
        )
    heard_norm = [normalise(" ".join(words_of(w.text))) for w in heard]
    matcher = difflib.SequenceMatcher(
        a=[normalise(w) for w in target_words], b=heard_norm, autojunk=False
    )
    results: list[WordResult] = []
    extra: list[str] = []
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        if op == "equal":
            for i, j in zip(range(i1, i2), range(j1, j2), strict=True):
                p = heard[j].probability
                status: WordStatus = "clear" if p >= UNSURE_BELOW else "unsure"
                results.append(WordResult(target_words[i], status, heard[j].text, p))
        elif op == "replace" and i2 - i1 != j2 - j1:
            # One word heard as several, or several as one ("Diät" heard as "die Eid" from a
            # native speaker in the phase 11 check): a typical recognition artefact, so the
            # words are unsure, never errors.
            joined = " ".join(heard[j].text for j in range(j1, j2))
            low = min(heard[j].probability for j in range(j1, j2))
            for i in range(i1, i2):
                results.append(WordResult(target_words[i], "unsure", joined, low))
        elif op in ("replace", "delete"):
            for k, i in enumerate(range(i1, i2)):
                j = j1 + k
                if op == "replace" and j < j2:
                    p = heard[j].probability
                    # Heard as another word: an error only if the recogniser was sure.
                    status = "different" if p >= UNSURE_BELOW else "unsure"
                    results.append(WordResult(target_words[i], status, heard[j].text, p))
                else:
                    results.append(WordResult(target_words[i], "missing", None, None))
        else:  # insert
            extra += [heard[j].text for j in range(j1, j2)]
    unsure = sum(r.status == "unsure" for r in results)
    if unsure > MAX_UNSURE_SHARE * len(results):
        return SentenceResult(
            "repeat",
            results,
            extra,
            None,
            flu,
            _hint(transcript, rms)
            or "The recogniser wasn't sure what it heard. Please try once more.",
        )
    counted = [r for r in results if r.status != "unsure"]
    clear = sum(r.status == "clear" for r in counted)
    percent = round(100 * clear / len(counted)) if counted else None
    return SentenceResult("scored", results, extra, percent, flu, _hint(transcript, rms))


@dataclass(frozen=True)
class FreeSpeech:
    outcome: Outcome
    transcript: str
    marked: str  # the transcript with unsure words written [?wort]
    unsure_words: list[str]
    fluency: Fluency
    distinct_words: int
    hint: str | None

    def to_json(self) -> dict[str, Any]:
        return asdict(self)


def mark_transcript(transcript: Transcript) -> tuple[str, list[str]]:
    parts: list[str] = []
    unsure: list[str] = []
    for w in transcript.words:
        if w.probability < UNSURE_BELOW and words_of(w.text):
            core = " ".join(words_of(w.text))
            unsure.append(core)
            parts.append(f"[?{core}]")
        else:
            parts.append(w.text)
    return " ".join(parts), unsure


def assess_free_speech(transcript: Transcript, rms: float | None = None) -> FreeSpeech:
    """A free answer: transcript, unsure words and fluency. The AI feedback comes after, and
    only when the transcript is clear enough."""
    marked, unsure = mark_transcript(transcript)
    flu = fluency(transcript)
    distinct = len({normalise(w) for t in transcript.words for w in words_of(t.text)})
    if not transcript.words:
        outcome: Outcome = "no_speech"
    elif len(unsure) > MAX_UNSURE_SHARE * len(transcript.words):
        outcome = "repeat"
    else:
        outcome = "scored"
    hint = _hint(transcript, rms)
    if outcome == "repeat" and hint is None:
        hint = "The recogniser wasn't sure of many words. Please try once more, a little slower."
    return FreeSpeech(outcome, transcript.text, marked, unsure, flu, distinct, hint)


def word_difficulties(results: Sequence[dict[str, Any]]) -> list[tuple[str, int]]:
    """Target words most often not heard clearly, across stored sentence results."""
    counts: dict[str, int] = {}
    for result in results:
        for w in result.get("words", []):
            if w.get("status") in ("different", "missing"):
                key = w["word"]
                counts[key] = counts.get(key, 0) + 1
    return sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
