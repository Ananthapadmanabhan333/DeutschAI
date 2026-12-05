"""Speaking through the API with real PostgreSQL and real audio decoding; the recogniser and the
AI provider are scripted (real recognition is tested in tests/providers/test_speech_live.py).

Checked here: consent first, upload checks, the daily limit, sentence scoring, task feedback
that never corrects unclear words, keeping and deleting recordings, withdrawing consent,
role-play voice turns that store nothing, model audio cached once, history and progress, and
spoken feedback reaching the learner model only as AI observations.
"""

import json
from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Any

import pytest

from deutschai.modules.ai import SpeechError, Transcript
from deutschai.modules.ai.types import Provider
from deutschai.modules.identity.permissions import Role
from deutschai.platform.storage import MemoryObjectStore
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_speech import feedback, heard, wav

pytestmark = pytest.mark.integration
SAID = ["Ich", "heiße", "Ravi.", "Ich", "wohne", "seit", "zwei", "Jahren", "hier", "nicht."]
S = "/v1/speech"


@dataclass
class ScriptedRecognizer:
    script: list[Transcript | Exception] = field(default_factory=list)
    calls: int = 0
    name: str = "test:stt"

    async def transcribe(self, audio: bytes, *, language: str = "de") -> Transcript:
        self.calls += 1
        step = self.script.pop(0)
        if isinstance(step, Exception):
            raise step
        return step

    async def aclose(self) -> None:
        pass


@pytest.fixture
def speech(world: World) -> Iterator[tuple[ScriptedRecognizer, MemoryObjectStore, Scripted]]:
    app = world.client.app
    recognizer, store = ScriptedRecognizer(), MemoryObjectStore()
    saved = (app.state.speech_recognizer, app.state.speech_store, dict(app.state.ai.providers))
    app.state.speech_recognizer, app.state.speech_store = recognizer, store
    gemini = Scripted(Provider.GEMINI, [])
    app.state.ai.providers.clear()
    app.state.ai.providers[Provider.GEMINI] = gemini
    yield recognizer, store, gemini
    app.state.speech_recognizer, app.state.speech_store = saved[0], saved[1]
    app.state.ai.providers.clear()
    app.state.ai.providers.update(saved[2])


def upload(seconds: float = 2.0, content_type: str = "audio/wav") -> dict[str, Any]:
    return {"files": {"audio": ("take.wav", wav(seconds), content_type)}}


def consent(actor: Actor, keep: bool = True) -> None:
    ok(actor.put(f"{S}/consent", json={"processing": True, "keep_recordings": keep}))


def test_nothing_is_recorded_without_consent(world: World, speech: Any) -> None:
    recognizer, *_ = speech
    learner = world.user()
    state = ok(learner.get(f"{S}/consent"))
    assert (state["processing"], state["version"], state["current_version"]) == (False, None, 1)
    assert "deleted automatically after 30 days" in " ".join(state["text"])
    refused = learner.post(f"{S}/sets/sound_ue/sentences/0/attempts", **upload())
    assert (refused.status_code, refused.json()["code"]) == (409, "speech_consent_required")
    turn = learner.post(f"{S}/transcriptions", **upload())
    assert turn.json()["code"] == "speech_consent_required"
    assert recognizer.calls == 0


def test_uploads_are_checked_before_recognition(world: World, speech: Any) -> None:
    recognizer, *_ = speech
    learner = world.user()
    consent(learner)
    url = f"{S}/sets/sound_ue/sentences/0/attempts"
    cases = [
        (upload(content_type="video/mp4"), 415, "speech_unsupported_format"),
        ({"files": {"audio": ("x.wav", b"RIFF-not-audio", "audio/wav")}}, 422, "speech_unreadable"),
        (upload(0.2), 422, "speech_too_short"),
        (upload(40), 422, "speech_too_long"),  # sentences allow 30 seconds
    ]
    for body, code, error in cases:
        response = learner.post(url, **body)
        assert (response.status_code, response.json()["code"]) == (code, error), error
    assert learner.post(f"{S}/sets/sound_ue/sentences/9/attempts", **upload()).status_code == 404
    assert learner.post(f"{S}/sets/nope/sentences/0/attempts", **upload()).status_code == 404
    assert recognizer.calls == 0


def test_a_sentence_is_scored_and_its_recording_kept_for_replay(world: World, speech: Any) -> None:
    recognizer, store, _ = speech
    learner, other = world.user(), world.user()
    consent(learner)
    recognizer.script.append(heard(("Die", 0.9), ("Tour", 0.8), ("ist", 0.9), ("offen", 0.95)))
    result = ok(learner.post(f"{S}/sets/sound_ue/sentences/0/attempts", **upload()), 201)
    assert (result["kind"], result["target_text"], result["title"]) == (
        "pronunciation",
        "Die Tür ist offen.",
        "ü and u",
    )
    assert (result["outcome"], result["clarity_percent"]) == ("scored", 75)
    assert result["words"][1] == {
        "word": "Tür",
        "status": "different",
        "heard": "Tour",
        "probability": 0.8,
    }
    assert "not a pronunciation grade" in result["note"]
    assert result["has_recording"] is True
    assert result["feedback_status"] == "not_requested"
    [key] = store.objects
    assert key.startswith(f"recordings/{learner.user_id}/")

    audio = learner.get(f"{S}/attempts/{result['id']}/recording")
    assert (audio.status_code, audio.headers["content-type"]) == (200, "audio/wav")
    assert audio.headers["cache-control"] == "private, no-store"
    assert other.get(f"{S}/attempts/{result['id']}/recording").status_code == 404
    assert other.get(f"{S}/attempts/{result['id']}").status_code == 404

    assert learner.delete(f"{S}/attempts/{result['id']}").status_code == 204
    assert store.objects == {}
    assert learner.get(f"{S}/attempts/{result['id']}").status_code == 404


def test_unclear_audio_asks_for_a_repeat_and_failures_are_explained(
    world: World, speech: Any
) -> None:
    recognizer, store, _ = speech
    learner = world.user()
    consent(learner, keep=False)
    recognizer.script += [
        heard(("Wir", 0.2), ("üben", 0.3), ("jeden", 0.9), ("Tag", 0.2)),
        SpeechError("speech_unavailable", "model crashed"),
    ]
    url = f"{S}/sets/sound_ue/sentences/3/attempts"
    unclear = ok(learner.post(url, **upload()), 201)
    assert (unclear["outcome"], unclear["clarity_percent"]) == ("repeat", None)
    assert unclear["has_recording"] is False
    assert store.objects == {}  # not kept without consent
    failed = learner.post(url, **upload())
    assert (failed.status_code, failed.json()["code"]) == (503, "speech_unavailable")
    assert "wasn't saved" in failed.json()["detail"]


def test_a_task_answer_gets_feedback_that_leaves_unclear_words_alone(
    world: World, speech: Any
) -> None:
    recognizer, _, gemini = speech
    learner = world.user()
    consent(learner)
    recognizer.script.append(
        heard(
            *[(w, 0.9) for w in SAID],
            ("Bangalore", 0.3),
        )
    )
    points = [{"point": p, "status": "covered", "note": "ok"} for p in range(7)]
    points = [{**p, "point": str(p["point"])} for p in points]
    touches_unclear = {
        **feedback()["corrections"][0],
        "wrong": "Bangalore",
        "right": "Bengaluru",
    }
    gemini.script += [
        json.dumps(feedback(content_points=points, corrections=[touches_unclear])),
        json.dumps(feedback(content_points=points)),
    ]
    result = ok(learner.post(f"{S}/tasks/a1_introduce/attempts", **upload(8)), 201)
    assert (result["outcome"], result["feedback_status"]) == ("scored", "ready")
    assert result["unsure_words"] == ["Bangalore"]
    assert result["feedback"]["corrections"][0]["right"].endswith("nicht hier")
    assert result["words"] is None
    assert result["clarity_percent"] is None
    # The model saw the unclear word marked, in the user message only; the repair named it.
    first, repair = gemini.requests
    assert "[?Bangalore]" in first.messages[-1].text
    assert "Bangalore" not in first.system
    assert "unsure of" in repair.messages[-1].text

    # The learner model gets the corrections as AI observations only.
    insights = ok(learner.get("/v1/insights"))
    assert insights["ai_observations"]["categories"] == {"verb_position": 1}


def test_feedback_failure_keeps_the_transcript(world: World, speech: Any) -> None:
    recognizer, _, gemini = speech
    learner = world.user()
    consent(learner)
    recognizer.script.append(heard(*[("Hallo", 0.9)] * 12))
    gemini.script += ["not json", "still not json"]
    result = ok(learner.post(f"{S}/tasks/a1_day/attempts", **upload(6)), 201)
    assert (result["feedback_status"], result["feedback"]) == ("unavailable", None)
    assert result["transcript"].startswith("Hallo")


def test_role_play_voice_turns_are_recognised_but_not_stored(world: World, speech: Any) -> None:
    recognizer, store, _ = speech
    learner = world.user()
    consent(learner)
    recognizer.script.append(heard(("Ich", 0.9), ("möchte", 0.3), ("Kaffee", 0.9)))
    turn = ok(learner.post(f"{S}/transcriptions", **upload()))
    assert turn["marked"] == "Ich [?möchte] Kaffee"
    assert turn["duration_seconds"] == 2.0
    assert store.objects == {}
    assert ok(learner.get(f"{S}/attempts"))["items"] == []
    assert ok(learner.get(f"{S}/progress"))["seconds_today"] == 2


def test_the_daily_limit_counts_every_recognised_second(world: World, speech: Any) -> None:
    recognizer, *_ = speech
    learner = world.user()
    consent(learner)
    # The limit is changed the way staff change it: in the configuration console.
    admin = world.user(Role.ADMIN)
    key = "/v1/admin/config/speech_daily_seconds_per_user"
    ok(admin.put(key, json={"value": 5, "reason": "Test a low limit"}))
    try:
        recognizer.script.append(heard(("Hallo", 0.9)))
        ok(learner.post(f"{S}/transcriptions", **upload(3)))
        over = learner.post(f"{S}/transcriptions", **upload(3))
        assert (over.status_code, over.json()["code"]) == (429, "speech_daily_limit")
    finally:
        ok(admin.delete(key, params={"reason": "Back to the default"}))


def test_withdrawing_consent_deletes_kept_recordings(world: World, speech: Any) -> None:
    recognizer, store, _ = speech
    learner = world.user()
    consent(learner)
    recognizer.script.append(heard(("Die", 0.9), ("Tür", 0.9), ("ist", 0.9), ("offen", 0.9)))
    attempt = ok(learner.post(f"{S}/sets/sound_ue/sentences/0/attempts", **upload()), 201)
    assert len(store.objects) == 1
    withdrawn = ok(learner.put(f"{S}/consent", json={"processing": False}))
    assert (withdrawn["processing"], withdrawn["keep_recordings"]) == (False, False)
    assert store.objects == {}
    # The scored attempt stays (the learner can delete it); the recording is gone.
    kept = ok(learner.get(f"{S}/attempts/{attempt['id']}"))
    assert (kept["has_recording"], kept["clarity_percent"]) == (False, 100)


def test_history_and_progress(world: World, speech: Any) -> None:
    recognizer, *_ = speech
    learner = world.user()
    consent(learner, keep=False)
    recognizer.script += [
        heard(("Die", 0.9), ("Tour", 0.9), ("ist", 0.9), ("offen", 0.9)),
        heard(("Die", 0.9), ("Tür", 0.9), ("ist", 0.9), ("offen", 0.9)),
    ]
    for _ in range(2):
        ok(learner.post(f"{S}/sets/sound_ue/sentences/0/attempts", **upload()), 201)
    items = ok(learner.get(f"{S}/attempts", params={"kind": "pronunciation"}))["items"]
    assert [i["clarity_percent"] for i in items] == [100, 75]
    progress = ok(learner.get(f"{S}/progress"))
    assert (progress["attempts"], progress["clarity_avg"]) == (2, 88)
    assert progress["hardest_words"] == [{"word": "Tür", "count": 1}]
    assert progress["sets"] == [
        {"set_id": "sound_ue", "title": "ü and u", "attempts": 2, "best_clarity": 100}
    ]
    assert progress["weeks"][0]["attempts"] == 2


def test_model_audio_is_generated_once_and_cached(world: World, speech: Any) -> None:
    _, store, gemini = speech
    learner = world.user()
    gemini.script.append(b"ID3-fake-mp3")
    first = learner.post(f"{S}/speak", json={"text": "Die Tür ist  offen."})
    assert (first.status_code, first.headers["content-type"]) == (200, "audio/mpeg")
    assert first.content == b"ID3-fake-mp3"
    again = learner.post(f"{S}/speak", json={"text": "Die Tür ist offen."})
    assert again.content == b"ID3-fake-mp3"
    assert len(gemini.requests) == 1  # the second came from the cache
    assert [k.startswith("tts/") for k in store.objects] == [True]
    too_long = learner.post(f"{S}/speak", json={"text": "a" * 401})
    assert too_long.status_code == 400


def test_content_endpoints(world: World) -> None:
    learner = world.user()
    sets = ok(learner.get(f"{S}/sets", params={"kind": "repeat"}))
    assert {s["kind"] for s in sets} == {"repeat"}
    assert all(s["reviewed"] is False for s in sets)
    task = ok(learner.get(f"{S}/tasks/b1_opinion"))
    assert (task["max_seconds"], len(task["content_points"])) == (120, 4)
    assert learner.get(f"{S}/tasks/nope").status_code == 404


async def _purge(world: World, store: MemoryObjectStore, now: Any) -> int:
    from deutschai.modules.speech.service import purge_expired_recordings

    async with world.client.app.state.database.sessionmaker() as session:
        return await purge_expired_recordings(session, store, now)


def test_expired_and_orphaned_recordings_are_purged(world: World, speech: Any) -> None:
    from datetime import UTC, datetime, timedelta

    recognizer, store, _ = speech
    learner = world.user()
    consent(learner)
    recognizer.script.append(heard(("Die", 0.9), ("Tür", 0.9), ("ist", 0.9), ("offen", 0.9)))
    attempt = ok(learner.post(f"{S}/sets/sound_ue/sentences/0/attempts", **upload()), 201)
    store.objects["recordings/someone-gone/old.webm"] = store.objects[
        next(iter(store.objects))
    ]  # a file whose attempt was deleted with its account
    now = datetime.now(UTC)
    assert world.client.portal.call(_purge, world, store, now) == 1  # only the orphan
    assert len(store.objects) == 1
    later = now + timedelta(days=31)
    assert world.client.portal.call(_purge, world, store, later) == 1  # retention over
    assert store.objects == {}
    kept = ok(learner.get(f"{S}/attempts/{attempt['id']}"))
    assert (kept["has_recording"], kept["clarity_percent"]) == (False, 100)
