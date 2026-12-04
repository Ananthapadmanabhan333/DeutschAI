"""Listening without a database: signed media links, dictation scoring, draft segments from
recognised words, what blocks publishing a recording, and the importer's question format."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from deutschai.content_import import Words, parse_question
from deutschai.modules.ai.speech import RecognisedWord
from deutschai.modules.content import scoring
from deutschai.modules.content.audio import publish_blockers, segments_from_words
from deutschai.modules.content.models import AudioAsset, AudioLicence, QuestionType
from deutschai.modules.content.schemas import AudioClip, QuestionCreate
from deutschai.platform import media
from tests.conftest import make_settings

ASSET = uuid.uuid4()


def test_links_are_signed_expire_and_are_stable_within_the_hour() -> None:
    settings = make_settings()
    now = datetime(2026, 12, 4, 10, 5, tzinfo=UTC)
    url, expires = media.audio_link(settings, ASSET, now)
    assert expires == datetime(2026, 12, 4, 17, 0, tzinfo=UTC)  # rounded up, plus six hours
    same, _ = media.audio_link(settings, ASSET, now + timedelta(minutes=40))
    assert same == url  # cacheable: the same URL for the rest of the hour
    exp = int(expires.timestamp())
    sig = url.rsplit("sig=", 1)[1]
    assert media.valid(settings, ASSET, exp, sig, now)
    assert not media.valid(settings, uuid.uuid4(), exp, sig, now)  # another recording
    assert not media.valid(settings, ASSET, exp + 3600, sig, now)  # a longer expiry
    assert not media.valid(settings, ASSET, exp, sig, expires + timedelta(seconds=1))
    other = make_settings(media_signing_key="another-key-" + "x" * 20)
    assert not media.valid(other, ASSET, exp, sig, now)


def test_question_payloads_get_a_playback_link() -> None:
    settings = make_settings()
    payload = {"audio": {"asset_id": str(ASSET), "start_ms": 1000, "end_ms": 1900}}
    signed = media.sign_clip(payload, settings)
    assert signed["audio"]["url"].startswith(f"/v1/media/audio/{ASSET}?exp=")
    assert signed["audio"]["start_ms"] == 1000
    assert media.sign_clip({"text": "x"}, settings) == {"text": "x"}


@pytest.mark.parametrize(
    ("given", "correct"),
    [
        ("Wo kann ich parken?", True),
        ("Wo kann ich parken", True),  # punctuation doesn't count
        ("Wo  kann ich  parken !", True),  # nor spacing
        ("wo kann ich parken?", False),  # capitals do
        ("Wo kann ich Parken?", False),
        ("Wo kan ich parken?", False),  # and spelling
        ("„Wo kann ich parken?“", True),
    ],
)
def test_dictation_counts_words_spelling_and_capitals(given: str, correct: bool) -> None:
    answer = {"accepted": ["Wo kann ich parken?"]}
    response = scoring.validate_response(QuestionType.DICTATION, {"text": given})
    assert scoring.score(QuestionType.DICTATION, answer, 2, response).is_correct is correct


def test_draft_segments_split_at_sentence_ends() -> None:
    words = [
        RecognisedWord("Guten", 0.0, 0.3, 0.9),
        RecognisedWord("Tag!", 0.3, 0.6, 0.9),
        RecognisedWord("Was", 1.0, 1.2, 0.9),
        RecognisedWord("möchten", 1.2, 1.6, 0.9),
        RecognisedWord("Sie", 1.6, 1.9, 0.9),
    ]
    assert segments_from_words(words) == [
        {"start_ms": 0, "end_ms": 600, "text": "Guten Tag!"},
        {"start_ms": 1000, "end_ms": 1900, "text": "Was möchten Sie"},
    ]


def _asset(**overrides: object) -> AudioAsset:
    fields: dict[str, object] = {
        "title": "Anna",
        "storage_key": "audio/x.mp3",
        "sha256": "x" * 64,
        "duration_ms": 2000,
        "transcript": "Hallo.",
        "segments": [{"start_ms": 0, "end_ms": 2000, "text": "Hallo."}],
        "speakers": ["Anna"],
        "is_synthetic": False,
        "licence": AudioLicence.OWNED,
        "licence_url": None,
        "attribution": None,
        "source_url": None,
    }
    fields.update(overrides)
    return AudioAsset(**fields)


def test_what_blocks_publishing_a_recording() -> None:
    assert publish_blockers(_asset()) == []
    assert "still a script" in publish_blockers(_asset(storage_key=None, sha256=None))[0]
    assert any("by a person" in b for b in publish_blockers(_asset(is_synthetic=True)))
    late = _asset(segments=[{"start_ms": 0, "end_ms": 9000, "text": "Hallo."}])
    assert any("ends after the recording" in b for b in publish_blockers(late))
    cc_by = publish_blockers(_asset(licence=AudioLicence.CC_BY_4))
    assert any("attribution" in b for b in cc_by)
    assert any("source and licence links" in b for b in cc_by)


def test_dictation_needs_audio_and_imports_from_the_compact_format() -> None:
    fields = parse_question(
        {"dictation": "Write what you hear.", "answers": ["Wo kann ich parken?"]},
        Words(),
        "test",
    )
    assert fields["spec"] == {"type": "dictation", "accepted": ["Wo kann ich parken?"]}
    with pytest.raises(ValueError, match="needs audio"):
        QuestionCreate(exercise_id=uuid.uuid4(), position=1, **fields)
    created = QuestionCreate(
        exercise_id=uuid.uuid4(), position=1, audio=AudioClip(asset_id=ASSET), **fields
    )
    assert created.audio is not None
    with pytest.raises(ValueError, match="end_ms must be after start_ms"):
        AudioClip(asset_id=ASSET, start_ms=2000, end_ms=1000)
