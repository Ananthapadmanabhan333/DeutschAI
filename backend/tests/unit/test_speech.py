"""Speaking without a database or a real recogniser: scoring, the confidence gate, fluency,
the feedback checks, speech output through the gateway, and the content."""

import io
import json
import math
import wave
from typing import Any

import pytest
from pydantic import ValidationError

from deutschai.modules.ai import SpeechError, Transcript, probe_audio
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.outputs import SpeakingFeedback
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.ai.speech import RecognisedWord
from deutschai.modules.ai.types import Provider
from deutschai.modules.speech import assess
from deutschai.modules.speech.catalog import catalog
from tests.conftest import make_settings
from tests.unit.test_ai_gateway import USER, Scripted


def heard(*words: tuple[str, float], gap: float = 0.1, length: float = 0.4) -> Transcript:
    """A transcript of words, each ``length`` seconds long, ``gap`` seconds apart."""
    out, t = [], 0.0
    for text, p in words:
        out.append(RecognisedWord(text, round(t, 2), round(t + length, 2), p))
        t += length + gap
    return Transcript(
        text=" ".join(w for w, _ in words),
        words=tuple(out),
        duration_s=round(t + 0.5, 2),
        language="de",
        language_probability=0.99,
        model="test:stt",
        latency_ms=10,
    )


def wav(seconds: float = 1.0, amplitude: float = 0.3, rate: int = 16000) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        frames = bytearray()
        for i in range(int(seconds * rate)):
            value = int(amplitude * 32767 * math.sin(2 * math.pi * 220 * i / rate))
            frames += value.to_bytes(2, "little", signed=True)
        w.writeframes(bytes(frames))
    return buffer.getvalue()


# --- reading and repeating sentences ------------------------------------------------------------


def test_every_word_heard_clearly_scores_full_clarity() -> None:
    result = assess.score_sentence(
        "Die Tür ist offen.", heard(("Die", 0.9), ("Tür", 0.8), ("ist", 0.95), ("offen.", 0.9))
    )
    assert (result.outcome, result.clarity_percent) == ("scored", 100)
    assert [w.status for w in result.words] == ["clear"] * 4
    assert result.extra_words == []


def test_a_word_heard_as_another_is_shown_with_what_was_heard() -> None:
    # Tür heard as "Tour": a likely ü problem, counted because the recogniser was sure.
    result = assess.score_sentence(
        "Die Tür ist offen.", heard(("Die", 0.9), ("Tour", 0.8), ("ist", 0.9), ("offen", 0.9))
    )
    assert [(w.word, w.status, w.heard) for w in result.words][1] == ("Tür", "different", "Tour")
    assert result.clarity_percent == 75


def test_unsure_words_are_never_counted_as_errors() -> None:
    result = assess.score_sentence(
        "Mein Bruder kauft fünf Bücher.",
        heard(("Mein", 0.9), ("Bruder", 0.9), ("kauft", 0.9), ("fünf", 0.3), ("Bücher", 0.9)),
    )
    assert result.words[3].status == "unsure"
    assert result.clarity_percent == 100  # 4 of 4 counted words, the unsure one left out
    # A different word heard with low confidence is "unsure" too, not "different".
    low = assess.score_sentence("Ich übe.", heard(("Ich", 0.9), ("ube", 0.2)))
    assert low.words[1].status == "unsure"


def test_a_word_split_or_merged_by_the_recogniser_is_unsure() -> None:
    # From the phase 11 check: a native speaker's "Diät" heard as "die Eid".
    result = assess.score_sentence(
        "Wer ist auf Diät?", heard(("Wer", 0.9), ("ist", 0.9), ("auf", 0.9), ("die", 0.9),
                                   ("Eid?", 0.56))
    )  # fmt: skip
    assert (result.words[3].status, result.words[3].heard) == ("unsure", "die Eid?")
    assert (result.clarity_percent, result.extra_words) == (100, [])


def test_too_many_unsure_words_ask_for_a_repeat_without_a_score() -> None:
    result = assess.score_sentence(
        "Wir üben jeden Tag.", heard(("Wir", 0.3), ("üben", 0.2), ("jeden", 0.9), ("Tag", 0.4))
    )
    assert (result.outcome, result.clarity_percent) == ("repeat", None)
    assert "try once more" in (result.hint or "")


def test_missing_and_extra_words_and_silence() -> None:
    result = assess.score_sentence(
        "Er hört gern Musik.", heard(("Er", 0.9), ("hört", 0.9), ("Musik", 0.9), ("ja", 0.9))
    )
    assert [w.status for w in result.words] == ["clear", "clear", "missing", "clear"]
    assert result.extra_words == ["ja"]
    silent = assess.score_sentence("Er hört gern Musik.", heard(), rms=0.001)
    assert (silent.outcome, silent.clarity_percent) == ("no_speech", None)
    assert "quiet" in (silent.hint or "")


def test_numbers_written_as_digits_match_the_words() -> None:
    # From the phase 11 check: "zwanzig" was transcribed as "20".
    result = assess.score_sentence(
        "Ich bin zwanzig Jahre alt.", heard(("Ich", 0.9), ("bin", 0.9), ("20", 0.9),
                                           ("Jahre", 0.9), ("alt", 0.9))
    )  # fmt: skip
    assert result.clarity_percent == 100
    assert [assess.number_word(n) for n in (1, 21, 35, 100, 365)] == [
        "eins", "einundzwanzig", "fünfunddreißig", "einhundert", "dreihundertfünfundsechzig"
    ]  # fmt: skip


def test_spelling_variants_match() -> None:
    result = assess.score_sentence("Die Straße ist lang.", heard(("die", 0.9), ("Strasse", 0.9),
                                   ("ist", 0.9), ("lang", 0.9)))  # fmt: skip
    assert result.clarity_percent == 100


def test_fluency_counts_speed_and_pauses() -> None:
    flu = assess.fluency(heard(*[("wort", 0.9)] * 10, gap=0.1, length=0.4))
    assert (flu.words, flu.pauses) == (10, 0)
    assert flu.words_per_minute == round(10 / 4.9 * 60)
    paused = assess.fluency(heard(("eins", 0.9), ("zwei", 0.9), gap=1.5))
    assert (paused.pauses, paused.longest_pause_seconds) == (1, 1.5)
    assert paused.words_per_minute == round(2 / 2.3 * 60)  # pauses slow the rate
    assert assess.fluency(heard(("ja", 0.9))).words_per_minute is None  # under a second


# --- free answers ------------------------------------------------------------------------------


def test_free_speech_marks_unsure_words_for_the_ai() -> None:
    speech = assess.assess_free_speech(
        heard(("Ich", 0.9), ("wohne", 0.3), ("in", 0.9), ("Köln.", 0.9))
    )
    assert speech.marked == "Ich [?wohne] in Köln."
    assert (speech.unsure_words, speech.outcome) == (["wohne"], "scored")
    unclear = assess.assess_free_speech(heard(("a", 0.1), ("b", 0.2), ("Haus", 0.9)))
    assert unclear.outcome == "repeat"


def feedback(**overrides: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "summary": "Good start.",
        "content_points": [
            {"point": "Name", "status": "covered", "note": "Clear."},
            {"point": "Land", "status": "missing", "note": "Say where you come from."},
        ],
        "corrections": [
            {
                "category": "verb_position",
                "wrong": "ich wohne seit zwei Jahren hier nicht",
                "right": "ich wohne seit zwei Jahren nicht hier",
                "explanation": "nicht before the place.",
            }
        ],
        "vocabulary": [],
        "strengths": [],
        "improvements": [],
        "better_version": "Ich heiße Ravi.",
    }
    data.update(overrides)
    return data


def test_speaking_feedback_must_quote_the_transcript_and_leave_unclear_words_alone() -> None:
    inputs = {
        "transcript": "Ich heiße Ravi. Ich wohne seit zwei Jahren hier nicht.",
        "unsure_words": "none",
        "point_count": "2",
    }
    assert SpeakingFeedback.model_validate(feedback(), context={"inputs": inputs})
    with pytest.raises(ValidationError, match="not in the transcript"):
        SpeakingFeedback.model_validate(
            feedback(corrections=[{**feedback()["corrections"][0], "wrong": "Ich komme"}]),
            context={"inputs": inputs},
        )
    with pytest.raises(ValidationError, match="unsure of"):
        SpeakingFeedback.model_validate(
            feedback(), context={"inputs": {**inputs, "unsure_words": "Jahren"}}
        )
    with pytest.raises(ValidationError, match="exactly 3 content_points"):
        SpeakingFeedback.model_validate(
            feedback(), context={"inputs": {**inputs, "point_count": "3"}}
        )
    assert SpeakingFeedback.model_validate(feedback())  # a stored answer: nothing to compare


# --- speech output through the gateway -----------------------------------------------------------


def _gateway(script: list[Any]) -> tuple[AIGateway, Scripted]:
    provider = Scripted(Provider.GEMINI, script)
    gateway = AIGateway(
        settings=make_settings(),
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers={Provider.GEMINI: provider},  # type: ignore[dict-item]
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    return gateway, provider


async def test_speech_is_synthesised_with_the_style_apart_from_the_words() -> None:
    gateway, provider = _gateway([b"", b"ID3-mp3-bytes"])  # no audio, then audio
    result = await gateway.run(
        "speech.synthesize", {"text": "Guten Morgen!"}, CallContext("test", USER)
    )
    assert (result.audio, result.audio_mime) == (b"ID3-mp3-bytes", "audio/mpeg")
    assert result.attempts == 2  # an answer without audio is retried
    request = provider.requests[0]
    assert request.voice == "Kore"
    assert request.messages[-1].text == "Guten Morgen!"
    assert "Hochdeutsch" in request.system
    assert "Guten Morgen" not in request.system
    assert request.model == "gemini-3.8-flash-lite-tts"


def test_speech_tasks_cannot_return_text() -> None:
    catalog_ = Catalog.load()
    task = catalog_.task("speech.synthesize").model_copy(update={"output": "SpeakingFeedback"})
    with pytest.raises(ValueError, match="speech tasks return audio"):
        Catalog(list(catalog_.models.values()), [task])


# --- audio checks and content -------------------------------------------------------------------


def test_audio_is_decoded_to_check_length_and_loudness() -> None:
    info = probe_audio(wav(1.5))
    assert info.duration_s == pytest.approx(1.5, abs=0.02)
    assert 0.15 < info.rms < 0.25
    with pytest.raises(SpeechError) as caught:
        probe_audio(b"not audio at all" * 100)
    assert caught.value.code == "audio_unreadable"


def test_the_speaking_content_is_complete_and_unreviewed() -> None:
    cat = catalog()
    assert cat.reviewed_by is None
    kinds = {s.kind for s in cat.sets}
    assert kinds == {"pronunciation", "repeat"}
    assert {t.level.value for t in cat.tasks} == {"A1", "A2", "B1"}
    for task in cat.tasks:
        assert task.prep_seconds < task.max_seconds
    # Every sentence has words the scorer can align.
    assert all(assess.words_of(s) for st in cat.sets for s in st.sentences)
    json.dumps([s.model_dump() for s in cat.sets])  # serialisable for the API
