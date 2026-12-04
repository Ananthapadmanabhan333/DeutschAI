"""The AI tutor through the API with real PostgreSQL and Redis.

Providers are scripted (tests.unit.test_ai_gateway.Scripted); the real APIs are covered by
tests/providers. What is checked here: what is stored and when, streaming over HTTP, the
learner's level and language in the prompts, reviewed vocabulary beside word explanations,
ownership, and the scaffolding rule for graded questions.
"""

import json
from collections.abc import Iterator
from typing import Any

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai.models import AiCall
from deutschai.modules.ai.types import ErrorKind, Provider, ProviderError
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import build_course, ok
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_tutor import CORRECTION

pytestmark = pytest.mark.integration
AI = "/v1/ai"

CORRECT_SENTENCE = {
    "is_correct": True,
    "corrected": "Ich fahre mit dem Bus.",
    "errors": [],
    "explanation": "Well done: mit always takes the dative.",
    "examples": [],
    "exercises": [],
}
TRANSLATION = {
    "translation": "Wo ist der Bahnhof?",
    "alternatives": ["Wo befindet sich der Bahnhof?"],
    "notes": ["The verb comes second in W-questions."],
}
WORD = {
    "recognised": True,
    "suggestion": None,
    "lemma": "Stadt",
    "part_of_speech": "noun",
    "article": "die",
    "plural": "die Städte",
    "meanings": ["city", "town"],
    "examples": [{"german": "Ich wohne in der Stadt.", "translation": "I live in the city."}],
    "notes": [],
}


@pytest.fixture
def gemini(world: World) -> Iterator[Scripted]:
    """Gemini answers from a script that each test fills in; OpenAI is not configured."""
    gateway = world.client.app.state.ai
    provider = Scripted(Provider.GEMINI, [])
    saved = dict(gateway.providers)
    gateway.providers.clear()
    gateway.providers[Provider.GEMINI] = provider
    yield provider
    gateway.providers.clear()
    gateway.providers.update(saved)


def events(response: Any) -> list[tuple[str, Any]]:
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    found = []
    for block in response.text.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        found.append((lines["event"], json.loads(lines["data"])))
    return found


def messages(actor: Actor, conversation_id: str) -> list[dict[str, Any]]:
    return ok(actor.get(f"{AI}/conversations/{conversation_id}/messages"))["items"]  # type: ignore[no-any-return]


def role_play(actor: Actor, scenario: str = "restaurant") -> str:
    body = {"mode": "role_play", "scenario_code": scenario}
    return ok(actor.post(f"{AI}/conversations", json=body), 201)["id"]  # type: ignore[no-any-return]


def test_scenarios_and_the_teaching_context(world: World) -> None:
    learner = world.user()
    found = ok(learner.get(f"{AI}/scenarios"))
    assert len(found) == 10
    assert {s["code"] for s in found} >= {"job_interview", "exam_practice", "free_conversation"}
    assert not any(s["reviewed"] for s in found)

    assert ok(learner.get(f"{AI}/tutor/context")) == {
        "level": "A1",
        "level_is_known": False,
        "explanation_language": "en",
    }
    ok(learner.put("/v1/me/profile", json={"current_level": "B1", "explanation_language": "ml"}))
    assert ok(learner.get(f"{AI}/tutor/context")) == {
        "level": "B1",
        "level_is_known": True,
        "explanation_language": "ml",
    }


def test_a_role_play_streams_the_reply_then_feedback_and_stores_both(
    world: World, gemini: Scripted
) -> None:
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"current_level": "A2", "explanation_language": "hi"}))
    conversation_id = role_play(learner)
    [opening] = messages(learner, conversation_id)
    assert opening["content"] == "Guten Tag! Was möchten Sie trinken?"
    assert (opening["role"], opening["ai_generated"], opening["model"]) == (
        "assistant",
        False,
        None,
    )

    gemini.script += [["Gern! ", "Möchten Sie auch etwas essen?"], json.dumps(CORRECTION)]
    turn = events(
        learner.post(
            f"{AI}/conversations/{conversation_id}/messages",
            json={"text": "Ich habe nach Berlin gefahren."},
        )
    )
    assert [name for name, _ in turn] == [
        "message",
        "delta",
        "delta",
        "reply",
        "feedback",
        "done",
    ]
    sent, reply, feedback = turn[0][1], turn[3][1], turn[4][1]
    assert "".join(data["text"] for name, data in turn if name == "delta") == reply["content"]
    assert reply["content"] == "Gern! Möchten Sie auch etwas essen?"
    assert (reply["ai_generated"], reply["model"], reply["prompt_version"]) == (
        True,
        "gemini-3.8-flash",
        "tutor/converse@1",
    )
    assert feedback["kind"] == "correction"
    assert feedback["model"] == "gemini-3.8-flash"
    assert feedback["reply_to_id"] == sent["id"]
    assert feedback["correction"]["corrected"] == "Ich bin nach Berlin gefahren."

    # The tutor is told its role, the learner's level and the opening; the learner's words go
    # only in the user turn. The opening is not a turn of its own.
    converse, check = gemini.requests
    assert "waiter or waitress" in converse.system
    assert "A2" in converse.system
    assert "Guten Tag! Was möchten Sie trinken?" in converse.system
    assert [m.role for m in converse.messages] == ["user"]
    assert "Ich habe nach Berlin gefahren." not in converse.system
    assert "Hindi" in check.system

    stored = messages(learner, conversation_id)
    assert [(m["role"], m["kind"]) for m in stored] == [
        ("assistant", "text"),
        ("user", "text"),
        ("assistant", "text"),
        ("assistant", "correction"),
    ]

    # A one-word message gets a reply but no correction; the earlier turns are its context.
    gemini.script.append(["Sehr gern."])
    second = events(
        learner.post(f"{AI}/conversations/{conversation_id}/messages", json={"text": "Danke!"})
    )
    assert [name for name, _ in second] == ["message", "delta", "reply", "done"]
    assert [m.role for m in gemini.requests[2].messages] == ["user", "assistant", "user"]

    async def features(session: AsyncSession) -> list[str]:
        query = select(AiCall.feature).where(AiCall.user_id == learner.user_id)
        rows = await session.scalars(query)
        return sorted(rows.all())

    assert world.run(features) == [
        "tutor.conversation",
        "tutor.conversation",
        "tutor.conversation_feedback",
    ]


def test_an_interrupted_reply_is_reported_and_not_stored(world: World, gemini: Scripted) -> None:
    learner = world.user()
    conversation_id = role_play(learner, "travel")
    down = ProviderError(ErrorKind.PROVIDER_DOWN, Provider.GEMINI, "down", 503)
    gemini.script += [["Der nächste Zug", down], json.dumps(CORRECTION)]
    turn = events(
        learner.post(
            f"{AI}/conversations/{conversation_id}/messages",
            json={"text": "Wann fährt der Zug nach München?"},
        )
    )
    assert [name for name, _ in turn] == ["message", "delta", "error"]
    assert turn[-1][1]["code"] == "ai_stream_interrupted"
    # The learner's message stays (they wrote it); no half reply and no feedback is stored.
    assert [m["role"] for m in messages(learner, conversation_id)] == ["assistant", "user"]


def test_without_a_provider_nothing_is_stored(world: World, gemini: Scripted) -> None:
    learner = world.user()
    conversation_id = role_play(learner)
    world.client.app.state.ai.providers.clear()
    response = learner.post(
        f"{AI}/conversations/{conversation_id}/messages", json={"text": "Einen Tee, bitte."}
    )
    assert (response.status_code, response.json()["code"]) == (503, "ai_not_configured")
    response = learner.post(f"{AI}/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."})
    assert response.status_code == 503
    assert len(messages(learner, conversation_id)) == 1  # only the opening
    assert [c["mode"] for c in ok(learner.get(f"{AI}/conversations"))["items"]] == ["role_play"]


def test_tools_store_the_request_and_the_structured_answer(world: World, gemini: Scripted) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    assert published.vocab_id
    learner = world.user()

    gemini.script += [json.dumps(CORRECTION), json.dumps(TRANSLATION), json.dumps(WORD)]
    first = ok(learner.post(f"{AI}/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))
    conversation = first["conversation"]
    assert (conversation["mode"], conversation["title"]) == ("qa", "Ich habe nach Berlin gefahren.")
    assert first["request"]["kind"] == first["answer"]["kind"] == "correction"
    assert first["answer"]["reply_to_id"] == first["request"]["id"]
    assert first["answer"]["correction"]["errors"][0]["category"] == "conjugation"
    assert first["answer"]["content"] == "Ich bin nach Berlin gefahren."

    second = ok(
        learner.post(
            f"{AI}/tutor/translate",
            json={
                "text": "Where is the station?",
                "direction": "to_german",
                "conversation_id": conversation["id"],
            },
        )
    )
    assert second["conversation"]["id"] == conversation["id"]
    assert second["request"]["options"] == {"direction": "to_german"}
    assert second["answer"]["translation"]["translation"] == "Wo ist der Bahnhof?"
    assert "from English into German" in gemini.requests[1].system

    third = ok(
        learner.post(
            f"{AI}/tutor/explain-word",
            json={"word": "die Stadt", "conversation_id": conversation["id"]},
        )
    )
    word = third["answer"]["word"]
    assert word["article"] == "die"
    # The reviewed DeutschAI entry is shown beside the AI's explanation.
    assert [(v["id"], v["lemma"], v["article"]) for v in word["verified"]] == [
        (published.vocab_id, "Stadt", "die")
    ]

    stored = messages(learner, conversation["id"])
    assert [m["kind"] for m in stored] == [
        "correction",
        "correction",
        "translation",
        "translation",
        "word",
        "word",
    ]
    assert [m["ai_generated"] for m in stored] == [False, True] * 3


def test_tools_and_turns_respect_the_conversation_kind_and_owner(
    world: World, gemini: Scripted
) -> None:
    learner, other = world.user(), world.user()
    play = role_play(learner, "shopping")
    gemini.script.append(json.dumps(CORRECTION))
    qa = ok(learner.post(f"{AI}/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))[
        "conversation"
    ]["id"]

    response = learner.post(
        f"{AI}/tutor/correct",
        json={"text": "Ich habe nach Berlin gefahren.", "conversation_id": play},
    )
    assert (response.status_code, response.json()["code"]) == (409, "tutor_wrong_mode")
    response = learner.post(f"{AI}/conversations/{qa}/messages", json={"text": "Hallo du"})
    assert (response.status_code, response.json()["code"]) == (409, "tutor_wrong_mode")

    for path, body in [
        (f"{AI}/conversations/{play}/messages", {"text": "Hallo du"}),
        (f"{AI}/tutor/correct", {"text": "Ich habe nach Berlin gefahren.", "conversation_id": qa}),
    ]:
        assert other.post(path, json=body).status_code == 404
    assert other.get(f"{AI}/conversations/{play}/messages").status_code == 404

    # Malformed requests are validation errors (400); an unknown scenario breaks a rule (422).
    for body in [{"mode": "role_play"}, {"mode": "qa", "scenario_code": "restaurant"}]:
        response = learner.post(f"{AI}/conversations", json=body)
        assert (response.status_code, response.json()["code"]) == (400, "validation_failed")
    unknown = {"mode": "role_play", "scenario_code": "space_station"}
    response = learner.post(f"{AI}/conversations", json=unknown)
    assert (response.status_code, response.json()["code"]) == (422, "tutor_unknown_scenario")
    too_long = learner.post(f"{AI}/tutor/correct", json={"text": "x" * 1001})
    assert too_long.status_code == 400
    assert gemini.requests[1:] == []  # nothing above reached the provider


def test_the_tutor_does_not_answer_graded_questions_while_they_are_answered(
    world: World, gemini: Scripted
) -> None:
    published = build_course(world.user(Role.CONTENT_EDITOR), world.user(Role.CONTENT_REVIEWER))
    learner = world.user()
    attempt = ok(learner.post(f"/v1/exercises/{published.exercise_id}/attempts", json={}), 201)

    # The gap sentence "Ich fahre mit ___ Bus." filled in, and the word-order tokens in order.
    for path, body in [
        (f"{AI}/tutor/correct", {"text": "Ich fahre mit dem Bus."}),
        (f"{AI}/tutor/translate", {"text": "weil ich müde bin", "direction": "from_german"}),
    ]:
        response = learner.post(path, json=body)
        assert (response.status_code, response.json()["code"]) == (409, "tutor_graded_question")
    play = role_play(learner)
    response = learner.post(
        f"{AI}/conversations/{play}/messages", json={"text": "Ich fahre mit dem Bus."}
    )
    assert response.status_code == 409
    assert gemini.requests == []
    assert ok(learner.get(f"{AI}/conversations"))["items"][0]["mode"] == "role_play"

    # Other questions are fine during the attempt, and the graded one after submitting.
    gemini.script += [json.dumps(CORRECTION), json.dumps(CORRECT_SENTENCE)]
    ok(learner.post(f"{AI}/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."}))
    ok(learner.post(f"/v1/attempts/{attempt['id']}/submit", json={"responses": []}))
    done = ok(learner.post(f"{AI}/tutor/correct", json={"text": "Ich fahre mit dem Bus."}))
    assert done["answer"]["correction"]["is_correct"] is True
