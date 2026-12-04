"""Listening through the API with real PostgreSQL and real audio decoding; storage is in memory
and the recogniser is scripted.

Checked here: recordings reviewed like other content (licence, transcript, speakers, a person
speaking), scripts that wait for a recording, draft transcripts, signed streaming with range
requests and caching, learner lessons with recordings and their words, dictation scoring,
listening progress, shadowing, and listening in the learner model.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qs, urlparse

import pytest

from deutschai.modules.identity.permissions import Role
from deutschai.platform.storage import MemoryObjectStore
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.integration.test_speech_api import ScriptedRecognizer
from tests.unit.test_speech import heard, wav

pytestmark = pytest.mark.integration
ADMIN = "/v1/admin/content"
TRANSCRIPT = "Die Stadt ist schön. Wo kann ich parken?"
LICENSED = {
    "transcript": TRANSCRIPT,
    "segments": [
        {"start_ms": 0, "end_ms": 900, "text": "Die Stadt ist schön."},
        {"start_ms": 1000, "end_ms": 1900, "text": "Wo kann ich parken?"},
    ],
    "speakers": ["Anna, native speaker (Berlin)"],
    "licence": "cc_by_4",
    "licence_url": "https://creativecommons.org/licenses/by/4.0/",
    "attribution": "Recording by Anna, CC BY 4.0",
    "source_url": "https://example.org/anna/1",
}


@pytest.fixture
def stores(world: World) -> Iterator[tuple[MemoryObjectStore, ScriptedRecognizer]]:
    app = world.client.app
    saved = (app.state.content_store, app.state.speech_recognizer, app.state.speech_store)
    store, recognizer = MemoryObjectStore(), ScriptedRecognizer()
    app.state.content_store, app.state.speech_recognizer = store, recognizer
    app.state.speech_store = MemoryObjectStore()
    yield store, recognizer
    app.state.content_store, app.state.speech_recognizer, app.state.speech_store = saved


def upload(editor: Actor, seconds: float = 2.0, title: str = "Anna in Köln") -> dict[str, Any]:
    return ok(
        editor.post(
            f"{ADMIN}/audio/upload",
            files={"file": ("anna.wav", wav(seconds), "audio/wav")},
            data={"title": title, "cefr_level": "A1"},
        ),
        201,
    )


def publish(editor: Actor, reviewer: Actor, path: str, item_id: str) -> dict[str, Any]:
    ok(editor.post(f"{ADMIN}/{path}/{item_id}/submit"))
    return ok(reviewer.post(f"{ADMIN}/{path}/{item_id}/publish", json={"note": "checked"}))


@dataclass
class Listening:
    asset_id: str
    lesson_id: str
    exercise_id: str
    dictation_id: str
    choice_id: str


def build(world: World, editor: Actor, reviewer: Actor) -> Listening:
    word = ok(
        editor.post(
            f"{ADMIN}/vocabulary",
            json={
                "lemma": "Stadt",
                "article": "die",
                "plural": "Städte",
                "part_of_speech": "noun",
                "cefr_level": "A1",
                "translations": {"en": "city"},
            },
        ),
        201,
    )
    publish(editor, reviewer, "vocabulary", word["id"])
    asset = upload(editor)
    ok(editor.patch(f"{ADMIN}/audio/{asset['id']}", json=LICENSED))
    publish(editor, reviewer, "audio", asset["id"])
    course = ok(
        editor.post(
            f"{ADMIN}/courses",
            json={"slug": "hoeren-test", "title": "Hören", "cefr_level": "A1"},
        ),
        201,
    )
    module = ok(
        editor.post(
            f"{ADMIN}/modules", json={"course_id": course["id"], "title": "Sätze", "position": 1}
        ),
        201,
    )
    lesson = ok(
        editor.post(
            f"{ADMIN}/lessons",
            json={
                "module_id": module["id"],
                "title": "In der Stadt",
                "position": 1,
                "grammar_topic_ids": [],
            },
        ),
        201,
    )
    ok(
        editor.post(
            f"{ADMIN}/lesson-contents",
            json={
                "lesson_id": lesson["id"],
                "position": 1,
                "block": {"kind": "audio", "audio_asset_id": asset["id"]},
            },
        ),
        201,
    )
    exercise = ok(
        editor.post(
            f"{ADMIN}/exercises",
            json={
                "lesson_id": lesson["id"],
                "position": 1,
                "title": "What did you hear?",
                "kind": "quiz",
                "skill": "listening",
                "cefr_level": "A1",
                "instructions": {"en": "Listen and answer."},
                "pass_mark_percent": 50,
            },
        ),
        201,
    )
    dictation = ok(
        editor.post(
            f"{ADMIN}/questions",
            json={
                "exercise_id": exercise["id"],
                "position": 1,
                "prompt": "Write what you hear.",
                "error_category": "spelling",
                "audio": {"asset_id": asset["id"], "start_ms": 1000, "end_ms": 1900},
                "spec": {"type": "dictation", "accepted": ["Wo kann ich parken?"]},
            },
        ),
        201,
    )
    choice = ok(
        editor.post(
            f"{ADMIN}/questions",
            json={
                "exercise_id": exercise["id"],
                "position": 2,
                "prompt": "What is beautiful?",
                "audio": {"asset_id": asset["id"]},
                "spec": {
                    "type": "single_choice",
                    "options": [{"id": "a", "text": "the city"}, {"id": "b", "text": "the car"}],
                    "correct_option_id": "a",
                },
            },
        ),
        201,
    )
    ok(editor.post(f"{ADMIN}/lesson-contents", json={
        "lesson_id": lesson["id"], "position": 2,
        "block": {"kind": "exercise", "exercise_id": exercise["id"]}}), 201)  # fmt: skip
    for path, item in (("courses", course), ("modules", module), ("exercises", exercise),
                       ("lessons", lesson)):  # fmt: skip
        publish(editor, reviewer, path, item["id"])
    return Listening(asset["id"], lesson["id"], exercise["id"], dictation["id"], choice["id"])


def staff(world: World) -> tuple[Actor, Actor]:
    return world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER)


def test_files_nothing_uses_are_removed_from_storage(world: World, stores: Any) -> None:
    store, _ = stores
    editor, _ = staff(world)
    asset = upload(editor)
    first = f"audio/{asset['sha256']}.wav"
    assert list(store.objects) == [first]
    replaced = ok(
        editor.post(
            f"{ADMIN}/audio/{asset['id']}/file",
            files={"file": ("take2.wav", wav(3.0), "audio/wav")},
        )
    )
    second = f"audio/{replaced['sha256']}.wav"
    assert list(store.objects) == [second]  # the replaced take is gone
    assert editor.delete(f"{ADMIN}/audio/{asset['id']}").status_code == 204
    assert list(store.objects) == []  # and the deleted draft's file


def test_a_recording_is_reviewed_like_other_content(world: World, stores: Any) -> None:
    store, _ = stores
    editor, reviewer = staff(world)
    asset = upload(editor)
    assert (asset["has_file"], asset["mime"], asset["status"]) == (True, "audio/wav", "draft")
    assert asset["duration_ms"] == 2000
    assert [k for k in store.objects] == [f"audio/{asset['sha256']}.wav"]
    blockers = " ".join(asset["publish_blockers"])
    for need in ("transcript", "segments", "speakers", "licence"):
        assert need in blockers
    refused = editor.post(f"{ADMIN}/audio/{asset['id']}/submit")
    assert (refused.status_code, refused.json()["code"]) == (409, "audio_not_ready")

    no_credit = ok(
        editor.patch(f"{ADMIN}/audio/{asset['id']}", json={**LICENSED, "attribution": None})
    )
    assert any("attribution" in b for b in no_credit["publish_blockers"])
    synthetic = ok(
        editor.patch(f"{ADMIN}/audio/{asset['id']}", json={**LICENSED, "is_synthetic": True})
    )
    assert any("recorded by a person" in b for b in synthetic["publish_blockers"])
    ready = ok(editor.patch(f"{ADMIN}/audio/{asset['id']}", json={"is_synthetic": False}))
    assert ready["publish_blockers"] == []
    published = publish(editor, reviewer, "audio", asset["id"])
    assert published["status"] == "published"

    again = editor.post(
        f"{ADMIN}/audio/upload",
        files={"file": ("same.wav", wav(2.0), "audio/wav")},
        data={"title": "Copy", "cefr_level": "A1"},
    )
    assert (again.status_code, again.json()["code"]) == (409, "audio_duplicate")
    assert asset["title"] in again.json()["detail"]  # names the recording it duplicates
    wrong = editor.post(
        f"{ADMIN}/audio/upload",
        files={"file": ("x.mp4", wav(1.0), "video/mp4")},
        data={"title": "Video", "cefr_level": "A1"},
    )
    assert (wrong.status_code, wrong.json()["code"]) == (415, "audio_unsupported_format")
    assert world.user().post(f"{ADMIN}/audio/upload").status_code == 403


def test_a_script_waits_for_its_recording(world: World, stores: Any) -> None:
    _, recognizer = stores
    editor, reviewer = staff(world)
    script = ok(
        editor.post(
            f"{ADMIN}/audio",
            json={
                "title": "Im Café",
                "cefr_level": "A1",
                "transcript": "Kellnerin: Hallo!",
                "speakers": ["Kellnerin"],
            },
        ),
        201,
    )
    assert script["has_file"] is False
    assert "still a script" in script["publish_blockers"][0]
    course = ok(editor.post(f"{ADMIN}/courses", json={
        "slug": "cafe", "title": "Café", "cefr_level": "A1"}), 201)  # fmt: skip
    module = ok(editor.post(f"{ADMIN}/modules", json={
        "course_id": course["id"], "title": "M", "position": 1}), 201)  # fmt: skip
    lesson = ok(editor.post(f"{ADMIN}/lessons", json={
        "module_id": module["id"], "title": "Café", "position": 1,
        "grammar_topic_ids": []}), 201)  # fmt: skip
    ok(editor.post(f"{ADMIN}/lesson-contents", json={
        "lesson_id": lesson["id"], "position": 1,
        "block": {"kind": "audio", "audio_asset_id": script["id"]}}), 201)  # fmt: skip
    ok(editor.post(f"{ADMIN}/lessons/{lesson['id']}/submit"))
    blocked = reviewer.post(f"{ADMIN}/lessons/{lesson['id']}/publish", json={})
    assert (blocked.status_code, blocked.json()["code"]) == (409, "audio_not_published")
    assert "Im Café" in blocked.json()["detail"]

    # The recording arrives; speech recognition drafts the transcript for checking.
    recorded = ok(
        editor.post(
            f"{ADMIN}/audio/{script['id']}/file",
            files={"file": ("cafe.wav", wav(3.0), "audio/wav")},
        )
    )
    assert recorded["has_file"] is True
    recognizer.script.append(heard(("Guten", 0.9), ("Tag!", 0.9), ("Was", 0.9),
                                   ("möchten", 0.9), ("Sie?", 0.9)))  # fmt: skip
    drafted = ok(editor.post(f"{ADMIN}/audio/{script['id']}/draft-transcript"))
    assert drafted["transcript"] == "Guten Tag! Was möchten Sie?"
    assert [s["text"] for s in drafted["segments"]] == ["Guten Tag!", "Was möchten Sie?"]
    assert "check every word" in drafted["notes"]
    link = ok(editor.get(f"{ADMIN}/audio/{script['id']}/link"))
    assert world.client.get(link["url"]).status_code == 200  # staff can listen to drafts


def test_learners_stream_signed_audio_with_transcript_and_words(world: World, stores: Any) -> None:
    editor, reviewer = staff(world)
    built = build(world, editor, reviewer)
    learner = world.user()
    lesson = ok(learner.get(f"/v1/lessons/{built.lesson_id}"))
    [audio] = lesson["audio"]
    assert audio["id"] == built.asset_id
    assert (audio["licence"], audio["attribution"]) == ("CC BY 4.0", "Recording by Anna, CC BY 4.0")
    assert [s["text"] for s in audio["segments"]] == ["Die Stadt ist schön.", "Wo kann ich parken?"]
    assert [w["lemma"] for w in audio["vocabulary"]] == ["Stadt"]

    url = audio["url"]
    full = world.client.get(url)  # no sign-in header: the link is the permission
    assert (full.status_code, full.headers["content-type"]) == (200, "audio/wav")
    assert full.headers["accept-ranges"] == "bytes"
    size = len(full.content)
    part = world.client.get(url, headers={"Range": "bytes=0-99"})
    assert (part.status_code, len(part.content)) == (206, 100)
    assert part.headers["content-range"] == f"bytes 0-99/{size}"
    tail = world.client.get(url, headers={"Range": "bytes=-10"})
    assert tail.content == full.content[-10:]
    assert world.client.get(url, headers={"Range": f"bytes={size}-"}).status_code == 416
    cached = world.client.get(url, headers={"If-None-Match": full.headers["etag"]})
    assert cached.status_code == 304
    query = parse_qs(urlparse(url).query)
    path = urlparse(url).path
    tampered = world.client.get(path, params={"exp": query["exp"][0], "sig": "0" * 32})
    assert tampered.status_code == 404
    expired = world.client.get(path, params={"exp": "1000", "sig": query["sig"][0]})
    assert expired.status_code == 404


def test_dictation_and_listening_questions_are_scored(world: World, stores: Any) -> None:
    editor, reviewer = staff(world)
    built = build(world, editor, reviewer)
    learner = world.user()
    exercise = ok(learner.get(f"/v1/exercises/{built.exercise_id}"))
    dictation = exercise["questions"][0]
    assert dictation["type"] == "dictation"
    assert dictation["payload"]["audio"]["start_ms"] == 1000
    assert dictation["payload"]["audio"]["url"].startswith(f"/v1/media/audio/{built.asset_id}")
    assert "accepted" not in dictation["payload"]

    attempt = ok(learner.post(f"/v1/exercises/{built.exercise_id}/attempts", json={}), 201)["id"]
    answers = f"/v1/attempts/{attempt}/answers"
    wrong_case = {"question_id": built.dictation_id, "response": {"text": "wo kann ich parken"}}
    lower = ok(learner.post(answers, json=wrong_case))
    assert lower["is_correct"] is False  # capitals count in a dictation
    assert lower["correct_answer"] == {"accepted": ["Wo kann ich parken?"]}
    ok(learner.post(f"/v1/attempts/{attempt}/submit", json={"responses": []}))
    attempt = ok(learner.post(f"/v1/exercises/{built.exercise_id}/attempts", json={}), 201)["id"]
    answers = f"/v1/attempts/{attempt}/answers"
    spaced = {"question_id": built.dictation_id, "response": {"text": " Wo kann ich  parken "}}
    right = ok(learner.post(answers, json=spaced))
    assert right["is_correct"] is True  # punctuation and spacing don't


def test_listening_progress_and_overview(world: World, stores: Any) -> None:
    editor, reviewer = staff(world)
    built = build(world, editor, reviewer)
    learner = world.user()
    [item] = ok(learner.get("/v1/listening"))
    assert (item["lesson_id"], item["recordings"], item["listened"]) == (built.lesson_id, 1, 0)
    assert (item["duration_ms"], item["lesson_status"]) == (2000, "not_started")

    url = f"/v1/audio-progress/{built.asset_id}"
    started = ok(learner.put(url, json={"position_ms": 0, "duration_ms": 2000, "started": True}))
    assert (started["plays"], started["completed"]) == (1, False)
    almost = ok(learner.put(url, json={"position_ms": 1850, "duration_ms": 2000, "rate": 0.75}))
    assert (almost["completed"], almost["last_rate"], almost["max_position_ms"]) == (
        True,
        0.75,
        1850,
    )
    assert ok(learner.get("/v1/listening"))[0]["listened"] == 1
    [mine] = ok(learner.get("/v1/audio-progress", params={"asset_ids": built.asset_id}))
    assert mine["plays"] == 1
    assert ok(world.user().get("/v1/audio-progress", params={"asset_ids": built.asset_id})) == []
    unknown = learner.put(
        "/v1/audio-progress/00000000-0000-0000-0000-000000000000",
        json={"position_ms": 0, "duration_ms": 1000},
    )
    assert unknown.status_code == 404


def test_shadowing_a_sentence_of_a_recording(world: World, stores: Any) -> None:
    _, recognizer = stores
    editor, reviewer = staff(world)
    built = build(world, editor, reviewer)
    learner = world.user()
    ok(learner.put("/v1/speech/consent", json={"processing": True}))
    recognizer.script.append(heard(("Wo", 0.9), ("kann", 0.9), ("ich", 0.9), ("parken", 0.9)))
    shadow = ok(
        learner.post(
            f"/v1/speech/audio/{built.asset_id}/segments/1/attempts",
            files={"audio": ("me.wav", wav(2.0), "audio/wav")},
        ),
        201,
    )
    assert (shadow["kind"], shadow["target_text"]) == ("shadowing", "Wo kann ich parken?")
    assert (shadow["clarity_percent"], shadow["title"]) == (100, "Shadowing: Wo kann ich parken?")
    missing = learner.post(
        f"/v1/speech/audio/{built.asset_id}/segments/5/attempts",
        files={"audio": ("me.wav", wav(2.0), "audio/wav")},
    )
    assert missing.status_code == 404


def test_listening_reaches_the_learner_model(world: World, stores: Any) -> None:
    editor, reviewer = staff(world)
    built = build(world, editor, reviewer)
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"current_level": "A1", "target_level": "A2"}))
    before = ok(learner.get("/v1/insights/recommendations"))
    assert any(r["kind"] == "listening" and r["href"] == f"/lessons/{built.lesson_id}"
               for r in before)  # fmt: skip
    for _ in range(3):  # three wrong attempts: listening needs work
        attempt = ok(learner.post(f"/v1/exercises/{built.exercise_id}/attempts", json={}), 201)[
            "id"
        ]
        ok(learner.post(f"/v1/attempts/{attempt}/submit", json={"responses": [
            {"question_id": built.dictation_id, "response": {"text": "falsch"}},
            {"question_id": built.choice_id, "response": {"option_id": "b"}}]}))  # fmt: skip
    insights = ok(learner.get("/v1/insights"))
    [skill] = insights["skills"]
    assert (skill["key"], skill["title"], skill["href"]) == ("listening", "Listening", "/listening")
    assert (skill["answers"], skill["correct"], skill["status"]) == (6, 0, "needs_work")
    after = ok(learner.get("/v1/insights/recommendations"))
    listening = next(r for r in after if r["kind"] == "listening")
    assert listening["title"].startswith("Practise listening")
    assert listening["basis"] == "checked_results"
