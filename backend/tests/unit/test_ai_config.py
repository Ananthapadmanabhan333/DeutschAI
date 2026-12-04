"""Model prices, task routes and versioned prompts."""

from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from deutschai.modules.ai.catalog import Catalog, ModelInfo, Task
from deutschai.modules.ai.outputs import OUTPUT_MODELS
from deutschai.modules.ai.prompts import PromptFile, PromptRegistry, PromptVariableError
from deutschai.modules.ai.types import Provider, Usage


def test_the_shipped_configuration_is_valid_and_complete() -> None:
    catalog = Catalog.load()
    prompts = PromptRegistry.load()
    assert catalog.tasks, "no tasks configured"
    for task in catalog.tasks.values():
        prompt = prompts.get(task.prompt_id, task.prompt_version)
        assert task.output is None or task.output in OUTPUT_MODELS
        for route in task.routes:
            assert catalog.model(route.provider, route.model).prices
        # Every example in the prompt file renders.
        for example in prompt.spec.examples:
            rendered = prompt.render(example.variables)
            assert "$" not in rendered.system + rendered.user


def test_no_route_claims_an_evaluation_that_does_not_exist_yet() -> None:
    # Approval comes from the evaluation framework (a later phase). Until then no route may
    # say it was approved, so production refuses them all.
    catalog = Catalog.load()
    assert all(r.approved_by is None for t in catalog.tasks.values() for r in t.routes)


def test_cost_uses_the_price_valid_on_the_day_and_bills_cached_input_cheaper() -> None:
    flash = Catalog.load().model(Provider.GEMINI, "gemini-3.8-flash")
    usage = Usage(input_tokens=1_000_000, output_tokens=1_000_000)
    assert flash.cost(usage, date(2026, 12, 31)) == Decimal("4.50")  # 0.75 + 3.75
    assert flash.cost(usage, date(2027, 1, 1)) == Decimal("9.00")  # 1.50 + 7.50
    cached = Usage(input_tokens=1_000_000, output_tokens=0, cached_input_tokens=400_000)
    assert flash.cost(cached, date(2026, 12, 31)) == Decimal("0.45") + Decimal("0.03")


def test_prices_must_be_in_date_order() -> None:
    with pytest.raises(ValidationError, match="date order"):
        ModelInfo.model_validate(
            {
                "provider": "openai",
                "model": "m",
                "source": "x",
                "checked_on": "2026-12-04",
                "prices": [
                    {"from": "2027-01-01", "input": 1, "output": 1, "cached_input": 0},
                    {"from": "2026-12-04", "input": 1, "output": 1, "cached_input": 0},
                ],
            }
        )


def test_a_route_to_an_unpriced_model_is_refused() -> None:
    model = ModelInfo.model_validate(
        {
            "provider": "gemini",
            "model": "priced",
            "source": "x",
            "checked_on": "2026-12-04",
            "prices": [{"from": "2026-12-04", "input": 1, "output": 1, "cached_input": 0}],
        }
    )
    task = Task.model_validate(
        {
            "name": "t",
            "description": "d",
            "prompt": "system/connectivity_check@1",
            "routes": [{"provider": "gemini", "model": "unpriced", "timeout_s": 5}],
        }
    )
    with pytest.raises(ValueError, match="has no price"):
        Catalog([model], [task])


def test_a_route_may_only_use_thinking_levels_its_model_accepts() -> None:
    # Found live: gemini-3.8-flash rejects "minimal" with a 400, which would fail every call.
    model = ModelInfo.model_validate(
        {
            "provider": "gemini",
            "model": "m",
            "source": "x",
            "checked_on": "2026-12-04",
            "prices": [{"from": "2026-12-04", "input": 1, "output": 1, "cached_input": 0}],
            "reasoning_levels": ["low", "high"],
        }
    )

    def task(reasoning: str) -> Task:
        route = {"provider": "gemini", "model": "m", "timeout_s": 5, "reasoning": reasoning}
        return Task.model_validate(
            {"name": "t", "description": "d", "prompt": "p@1", "routes": [route]}
        )

    Catalog([model], [task("low")])
    with pytest.raises(ValueError, match="does not accept reasoning 'minimal'"):
        Catalog([model], [task("minimal")])


# --- prompts --------------------------------------------------------------------------------


def _write(tmp_path: Path, prompt_id: str, version: int, body: dict[str, object]) -> Path:
    path = tmp_path / prompt_id / f"v{version}.yaml"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(body), encoding="utf-8")
    return path


BASE = {
    "id": "t/p",
    "version": 1,
    "description": "d",
    "system": "Level $level.",
    "user": "<text>$text</text>",
    "variables": {
        "level": {"description": "level", "trusted": True, "max_length": 2},
        "text": {"description": "learner text", "max_length": 20},
    },
    "examples": [{"variables": {"level": "A1", "text": "Hallo"}}],
    "changelog": "First.",
}


def test_prompts_render_and_check_their_variables(tmp_path: Path) -> None:
    _write(tmp_path, "t/p", 1, BASE)
    prompt = PromptRegistry.load(tmp_path).get("t/p", 1)
    rendered = prompt.render({"level": "A2", "text": "Ich bin"})
    assert (rendered.system, rendered.user) == ("Level A2.", "<text>Ich bin</text>")
    with pytest.raises(PromptVariableError, match="missing"):
        prompt.render({"level": "A2"})
    with pytest.raises(PromptVariableError, match="longer than 20"):
        prompt.render({"level": "A2", "text": "x" * 21})
    # A placeholder in the value is inserted literally, not expanded.
    assert prompt.render({"level": "A2", "text": "$level"}).user == "<text>$level</text>"


def test_learner_text_may_not_reach_the_system_prompt() -> None:
    with pytest.raises(ValidationError, match="untrusted variables in the system prompt"):
        PromptFile.model_validate({**BASE, "system": "Level $level. $text"})


def test_every_placeholder_must_be_declared_and_used() -> None:
    with pytest.raises(ValidationError, match="undeclared"):
        PromptFile.model_validate({**BASE, "user": "$text $other"})
    with pytest.raises(ValidationError, match="unused"):
        PromptFile.model_validate({**BASE, "user": "no placeholders", "system": "Level $level."})


def test_the_file_location_must_match_its_id_and_version(tmp_path: Path) -> None:
    _write(tmp_path, "t/p", 2, BASE)  # says version 1 inside
    with pytest.raises(ValueError, match="must match"):
        PromptRegistry.load(tmp_path)


def test_the_hash_changes_with_the_text(tmp_path: Path) -> None:
    _write(tmp_path, "t/p", 1, BASE)
    first = PromptRegistry.load(tmp_path).get("t/p", 1).hash
    _write(tmp_path, "t/p", 1, {**BASE, "description": "changed"})
    assert PromptRegistry.load(tmp_path).get("t/p", 1).hash != first
