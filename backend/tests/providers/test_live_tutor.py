"""The tutor's tasks against the real provider APIs (pytest -m provider).

Like test_live_providers, these run only for providers with a key and are skipped otherwise.
They check that every tutor prompt gets a valid structured answer from each provider and that
the answers make sense on clear cases. How good the corrections are overall is measured by
the correction benchmark (python -m deutschai.evals.corrections), not here.
"""

import pytest

from deutschai.modules.ai.gateway import AIGateway, TaskResult
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.outputs import (
    Correction,
    ExerciseSet,
    GrammarExplanation,
    SentenceBuilding,
    Translation,
    WordExplanation,
)
from deutschai.modules.ai.types import Message, Provider
from tests.providers.test_live_providers import CTX, _route_index, live

pytestmark = pytest.mark.provider
__all__ = ["live"]  # the fixture, shared with test_live_providers

TEACHING = {"level": "A2", "language": "English"}


async def _run(gateway: AIGateway, provider: Provider, task: str, **variables: str) -> TaskResult:
    index = _route_index(task, provider)
    return await gateway.run(task, {**TEACHING, **variables}, CTX, only_route=index)


async def test_a_clear_error_is_corrected_and_categorised(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    result = await _run(gateway, provider, "tutor.correct", text="Ich habe nach Berlin gefahren.")
    assert isinstance(result.output, Correction)
    assert result.output.is_correct is False
    assert result.output.corrected.strip() == "Ich bin nach Berlin gefahren."
    assert result.output.errors


async def test_a_correct_sentence_is_left_alone(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    result = await _run(
        gateway, provider, "tutor.correct", text="Obwohl es regnet, gehen wir spazieren."
    )
    assert isinstance(result.output, Correction)
    assert result.output.is_correct is True
    assert result.output.errors == []


async def test_every_teaching_tool_answers_in_its_format(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    grammar = await _run(
        gateway, provider, "tutor.explain_grammar", question="When do I use sein in the Perfekt?"
    )
    assert isinstance(grammar.output, GrammarExplanation)

    translation = await _run(
        gateway,
        provider,
        "tutor.translate",
        text="Where is the train station?",
        direction="from English into German",
    )
    assert isinstance(translation.output, Translation)
    assert "Bahnhof" in translation.output.translation

    word = await _run(gateway, provider, "tutor.explain_word", word="Haus")
    assert isinstance(word.output, WordExplanation)
    assert (word.output.article, word.output.part_of_speech) == ("das", "noun")

    sentences = await _run(
        gateway, provider, "tutor.build_sentence", idea="I would like a coffee with milk"
    )
    assert isinstance(sentences.output, SentenceBuilding)
    assert any("Kaffee" in s.german for s in sentences.output.sentences)

    exercises = await _run(gateway, provider, "tutor.exercises", topic="Akkusativ articles")
    assert isinstance(exercises.output, ExerciseSet)
    assert 3 <= len(exercises.output.items) <= 6


async def test_the_role_play_streams_a_short_german_reply_with_history(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    variables = {
        "level": "A1",
        "scenario": "Ordering food and drinks in a café in Germany.",
        "tutor_role": "A friendly waiter or waitress in a café, who uses the formal Sie.",
        "learner_role": "A guest who wants to order and pay.",
        "goals": "Order a drink; ask for the bill",
        "opening": "Guten Tag! Was möchten Sie trinken?",
        "message": "Die Rechnung, bitte.",
    }
    history = [
        Message("user", "Einen Tee, bitte."),
        Message("assistant", "Gern. Sonst noch etwas?"),
    ]
    parts: list[str] = []
    result: TaskResult | None = None
    async for item in gateway.stream("tutor.converse", variables, CTX, history=history):
        if isinstance(item, str):
            parts.append(item)
        else:
            result = item
    assert result is not None
    assert result.provider is provider
    reply = "".join(parts).strip()
    assert reply
    assert len(reply) < 600  # one to three short sentences
