"""The AI tutor without a database: conversation history in the gateway, output models,
prompts, scenarios, the scaffolding guard and stream formatting.

Storage, the API and streaming over HTTP are covered in tests/integration/test_tutor_api.py,
and the real providers in tests/providers.
"""

import json
from typing import Any

import pytest
from pydantic import ValidationError

from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext, TaskResult, _history
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.outputs import (
    OUTPUT_MODELS,
    Correction,
    ExerciseItem,
    ExerciseSet,
    GrammarExplanation,
    SentenceBuilding,
    Translation,
    WordExplanation,
)
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.ai.providers.schema import strict_json_schema
from deutschai.modules.ai.types import Message, Provider
from deutschai.modules.tutor.api import sse
from deutschai.modules.tutor.guard import touches_graded_question
from deutschai.modules.tutor.scenarios import scenarios
from deutschai.modules.tutor.service import KIND_FIELD, TOOLS, summary
from tests.conftest import make_settings
from tests.unit.test_ai_gateway import USER, Scripted

CORRECTION = {
    "is_correct": False,
    "corrected": "Ich bin nach Berlin gefahren.",
    "errors": [
        {
            "category": "conjugation",
            "wrong": "habe",
            "right": "bin",
            "explanation": "Verbs of movement form the Perfekt with sein.",
        }
    ],
    "explanation": "Use sein with fahren in the Perfekt.",
    "examples": [{"german": "Ich bin nach Hause gegangen.", "translation": "I went home."}],
    "exercises": [
        {"instruction": "Fill the gap.", "question": "Wir ___ ins Kino gegangen.", "answer": "sind"}
    ],
}


def _tutor_gateway(gemini: list[Any]) -> tuple[AIGateway, Scripted]:
    provider = Scripted(Provider.GEMINI, gemini)
    gateway = AIGateway(
        settings=make_settings(),
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers={Provider.GEMINI: provider},  # type: ignore[dict-item]
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    return gateway, provider


# --- conversation history in the gateway -------------------------------------------------------


def test_history_starts_with_the_learner_alternates_and_ends_with_the_tutor() -> None:
    turns = [
        Message("assistant", "Guten Tag! Was möchten Sie trinken?"),  # the opening line
        Message("user", "Einen Kaffee."),
        Message("user", "Mit Milch, bitte."),  # sent twice in a row: merged
        Message("assistant", "Gern. Noch etwas?"),
        Message("user", "Ein Stück Kuchen"),  # never answered: dropped
    ]
    kept, redactions = _history(turns, limit=20, max_chars=8000)
    assert kept == (
        Message("user", "Einen Kaffee.\n\nMit Milch, bitte."),
        Message("assistant", "Gern. Noch etwas?"),
    )
    assert redactions == 0


def test_history_keeps_the_newest_turns_within_the_limits_and_redacts_learner_text() -> None:
    turns = [Message("user" if i % 2 == 0 else "assistant", f"Satz {i}") for i in range(10)]
    kept, _ = _history(turns, limit=4, max_chars=8000)
    assert [t.text for t in kept] == ["Satz 6", "Satz 7", "Satz 8", "Satz 9"]

    long = [Message("user", "x" * 300), Message("assistant", "y" * 300)] * 3
    kept, _ = _history(long, limit=20, max_chars=700)
    assert len(kept) == 2  # only the newest pair fits

    private = [Message("user", "Schreib mir an lena@example.com"), Message("assistant", "Gern.")]
    kept, redactions = _history(private, limit=20, max_chars=8000)
    assert "lena@example.com" not in kept[0].text
    assert redactions == 1


async def test_a_streamed_task_sends_history_before_the_new_message() -> None:
    gateway, provider = _tutor_gateway([["Gern", ", gleich!"]])
    variables = {
        "level": "A1",
        "scenario": "Café",
        "tutor_role": "Kellner",
        "learner_role": "Gast",
        "goals": "bestellen",
        "opening": "Guten Tag!",
        "message": "Die Rechnung, bitte.",
    }
    history = [Message("user", "Einen Tee, bitte."), Message("assistant", "Gern.")]
    items = [
        i
        async for i in gateway.stream(
            "tutor.converse", variables, CallContext("test", USER), history=history
        )
    ]
    assert "".join(i for i in items if isinstance(i, str)) == "Gern, gleich!"
    assert isinstance(items[-1], TaskResult)
    request = provider.requests[0]
    assert [m.role for m in request.messages] == ["user", "assistant", "user"]
    assert "Die Rechnung, bitte." in request.messages[-1].text
    assert "Kellner" in request.system
    assert "Die Rechnung" not in request.system


async def test_history_is_refused_by_tasks_that_do_not_take_it() -> None:
    gateway, _ = _tutor_gateway([json.dumps(CORRECTION)])
    with pytest.raises(ValueError, match="does not take conversation history"):
        await gateway.run(
            "tutor.correct",
            {"level": "A1", "language": "English", "text": "Ich habe gefahren."},
            CallContext("test", USER),
            history=[Message("user", "Hallo")],
        )


async def test_a_correction_runs_through_the_gateway_into_its_output_model() -> None:
    gateway, provider = _tutor_gateway([json.dumps(CORRECTION)])
    result = await gateway.run(
        "tutor.correct",
        {"level": "A2", "language": "Hindi", "text": "Ich habe nach Berlin gefahren."},
        CallContext("tutor.correct", USER),
    )
    assert isinstance(result.output, Correction)
    assert result.output.errors[0].category == "conjugation"
    request = provider.requests[0]
    assert request.json_schema is not None
    assert "Hindi" in request.system
    assert "A2" in request.system
    assert "<text>Ich habe nach Berlin gefahren.</text>" in request.messages[-1].text


async def test_an_inconsistent_correction_gets_a_repair_attempt() -> None:
    inconsistent = {**CORRECTION, "is_correct": True}  # "correct", yet with an error
    gateway, provider = _tutor_gateway([json.dumps(inconsistent), json.dumps(CORRECTION)])
    result = await gateway.run(
        "tutor.correct",
        {"level": "A1", "language": "English", "text": "Ich habe nach Berlin gefahren."},
        CallContext("test", USER),
    )
    assert isinstance(result.output, Correction)
    assert not result.output.is_correct
    assert "did not pass the checks" in provider.requests[1].messages[-1].text


async def test_a_correction_that_changes_words_no_error_lists_is_repaired() -> None:
    # Found by the AI benchmark: "will" silently became "vill" while the listed error only
    # moved the verb.
    text = "Ich lerne Deutsch, weil ich will in Deutschland arbeiten."
    error = {
        "category": "verb_position",
        "wrong": "weil ich will in Deutschland arbeiten",
        "right": "weil ich in Deutschland arbeiten will",
        "explanation": "After weil the verb goes to the end.",
    }
    good = {**CORRECTION, "errors": [error], "corrected": text.replace("will in", "in")[:-1]
            + " will."}  # fmt: skip
    bad = {**good, "corrected": good["corrected"].replace("will.", "vill.")}
    gateway, provider = _tutor_gateway([json.dumps(bad), json.dumps(good)])
    result = await gateway.run(
        "tutor.correct",
        {"level": "A2", "language": "English", "text": text},
        CallContext("test", USER),
    )
    assert isinstance(result.output, Correction)
    assert result.output.corrected == "Ich lerne Deutsch, weil ich in Deutschland arbeiten will."
    repair = provider.requests[1].messages[-1].text
    assert "neither in the learner's text nor in any error's right: vill" in repair

    # Words that only change case, or come from a listed error, are fine; without the input
    # (a stored answer) there is nothing to compare with.
    capitalised = {**CORRECTION, "corrected": "Ich bin nach berlin gefahren."}
    context = {"inputs": {"text": "Ich habe nach Berlin gefahren."}}
    assert Correction.model_validate(capitalised, context=context)
    assert Correction.model_validate({**good, "corrected": "Ganz neu."})

    # A contraction of words that are there is no new word: "in" plus the listed "das".
    cinema = {
        **CORRECTION,
        "corrected": "Ich gehe ins Kino.",
        "errors": [{**CORRECTION["errors"][0], "wrong": "die", "right": "das"}],
    }
    context = {"inputs": {"text": "Ich gehe in die Kino."}}
    assert Correction.model_validate(cinema, context=context)
    with pytest.raises(ValidationError, match="any error's right: zum"):
        Correction.model_validate({**cinema, "corrected": "Ich gehe zum Kino."}, context=context)


def test_an_unrecognised_word_has_no_invented_meanings() -> None:
    unknown = {
        "recognised": False,
        "suggestion": "Plumpsack",
        "lemma": "Plumbelsack",
        "part_of_speech": "other",
        "article": None,
        "plural": None,
        "meanings": [],
        "examples": [],
        "notes": ["I don't know this word."],
    }
    word = WordExplanation.model_validate(unknown)
    assert summary(word) == "Plumbelsack: not a word the tutor recognises. Did you mean Plumpsack?"
    with pytest.raises(ValidationError, match="never invent them"):
        WordExplanation.model_validate({**unknown, "meanings": ["plum bag"]})
    with pytest.raises(ValidationError, match="at least one meaning"):
        WordExplanation.model_validate({**unknown, "recognised": True, "suggestion": None})


# --- output models -----------------------------------------------------------------------------


def test_tutor_output_models_validate_their_own_rules() -> None:
    assert Correction.model_validate(CORRECTION).corrected.startswith("Ich bin")
    with pytest.raises(ValidationError, match="at least one error"):
        Correction.model_validate({**CORRECTION, "errors": []})
    with pytest.raises(ValidationError):
        Correction.model_validate(
            {**CORRECTION, "errors": [{**CORRECTION["errors"][0], "category": "tense"}]}
        )

    choice = {
        "kind": "choice",
        "instruction": "Choose.",
        "question": "Ich sehe ___ Hund.",
        "options": ["den", "der"],
        "answer": "den",
        "explanation": "Akkusativ.",
    }
    assert ExerciseItem.model_validate(choice).answer == "den"
    with pytest.raises(ValidationError, match="must be one of its options"):
        ExerciseItem.model_validate({**choice, "answer": "dem"})
    with pytest.raises(ValidationError, match="only choice items have options"):
        ExerciseItem.model_validate({**choice, "kind": "gap_fill"})


@pytest.mark.parametrize("name", sorted(OUTPUT_MODELS))
def test_every_output_schema_works_in_strict_mode(name: str) -> None:
    schema = strict_json_schema(OUTPUT_MODELS[name].model_json_schema())

    def objects(node: Any) -> list[dict[str, Any]]:
        found = []
        if isinstance(node, dict):
            if node.get("type") == "object" and "properties" in node:
                found.append(node)
            for value in node.values():
                found.extend(objects(value))
        elif isinstance(node, list):
            for item in node:
                found.extend(objects(item))
        return found

    for obj in objects(schema):
        assert obj["additionalProperties"] is False
        assert set(obj["required"]) == set(obj["properties"])
    assert "default" not in json.dumps(schema)


# --- prompts, tasks and scenarios --------------------------------------------------------------


def test_every_tool_has_a_structured_task_with_its_prompt() -> None:
    catalog, prompts = Catalog.load(), PromptRegistry.load()
    for tool in TOOLS.values():
        task = catalog.task(tool.task)
        assert task.output in OUTPUT_MODELS
        assert not task.stream
        prompt = prompts.get(task.prompt_id, task.prompt_version)
        assert not prompt.spec.variables[tool.variable].trusted
        assert prompt.spec.variables["level"].trusted
        assert tool.kind in KIND_FIELD
    converse = catalog.task("tutor.converse")
    assert converse.stream
    assert converse.history > 0


def test_the_ten_conversation_modes_have_complete_briefs() -> None:
    found = scenarios()
    assert list(found) == [
        "beginner",
        "daily_life",
        "shopping",
        "restaurant",
        "travel",
        "university",
        "professional",
        "job_interview",
        "free_conversation",
        "exam_practice",
    ]
    prompt = PromptRegistry.load().get("tutor/converse", 1)
    for scenario in found.values():
        rendered = prompt.render(
            {
                "level": scenario.min_level.value,
                "scenario": scenario.summary.strip(),
                "tutor_role": scenario.tutor_role,
                "learner_role": scenario.learner_role,
                "goals": "; ".join(scenario.goals),
                "opening": scenario.opening,
                "message": "Hallo!",
            }
        )
        assert scenario.opening in rendered.system
        assert scenario.reviewed_by is None  # no teacher has reviewed the briefs yet
    assert "not a real exam" in found["exam_practice"].summary


# --- the scaffolding rule ----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("text", "questions", "refused"),
    [
        # The gap sentence, filled in by the learner.
        ("Ich komme aus Indien.", [("Ich ___ aus Indien.",)], True),
        # The word-order tokens, put in order.
        ("Ich bin nach Berlin gefahren", [("nach Berlin gefahren bin ich",)], True),
        # A choice question pasted with a question mark and an extra word.
        ("Which article goes with Haus? der, die, das", [("Which article goes with Haus?",)], True),
        # Unrelated text, or too little overlap.
        ("Ich wohne in Köln.", [("Ich ___ aus Indien.",)], False),
        ("Ich bin müde.", [("nach Berlin gefahren bin ich",)], False),
        # Questions with too few words are never matched.
        ("Haus", [("Haus",)], False),
        ("Ich komme aus Indien.", [], False),
    ],
)
def test_graded_questions_are_recognised(
    text: str, questions: list[tuple[str, ...]], refused: bool
) -> None:
    assert touches_graded_question(text, questions) is refused


# --- stored text and the event stream ----------------------------------------------------------


def test_each_tool_answer_has_a_plain_text_summary() -> None:
    example = {"german": "Das ist ein Haus.", "translation": "That is a house."}
    practice = {"instruction": "Fill.", "question": "Das ___ ein Haus.", "answer": "ist"}
    outputs = [
        Correction.model_validate(CORRECTION),
        GrammarExplanation(
            topic="Perfekt",
            summary="Past tense.",
            rules=[{"rule": "haben or sein", "example": example}],  # type: ignore[list-item]
            common_mistakes=[],
            exercises=[practice],  # type: ignore[list-item]
        ),
        Translation(translation="Wo ist der Bahnhof?", alternatives=[], notes=[]),
        WordExplanation(
            recognised=True,
            suggestion=None,
            lemma="Haus",
            part_of_speech="noun",
            article="das",
            plural="die Häuser",
            meanings=["house", "home"],
            examples=[example],  # type: ignore[list-item]
            notes=[],
        ),
        SentenceBuilding(
            sentences=[{**example, "note": "Verb second."}],  # type: ignore[list-item]
            explanation="Verb second.",
        ),
        ExerciseSet.model_validate(
            {
                "topic": "Akkusativ",
                "items": [
                    {
                        "kind": "gap_fill",
                        "instruction": "Fill.",
                        "question": f"Ich sehe ___ Hund {i}.",
                        "options": [],
                        "answer": "den",
                        "explanation": "Akkusativ.",
                    }
                    for i in range(3)
                ],
            }
        ),
    ]
    assert [summary(o) for o in outputs] == [
        "Ich bin nach Berlin gefahren.",
        "Perfekt: Past tense.",
        "Wo ist der Bahnhof?",
        "Haus: house; home",
        "Das ist ein Haus.",
        "Akkusativ (3 exercises)",
    ]


def test_server_sent_events_are_one_json_line_each() -> None:
    event = sse("delta", {"text": "Grüß Gott!\nWie geht's?"})
    assert event == 'event: delta\ndata: {"text": "Grüß Gott!\\nWie geht\'s?"}\n\n'
