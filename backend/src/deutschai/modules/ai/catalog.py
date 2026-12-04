"""Model prices and task routes, loaded from versioned YAML files and validated at startup."""

from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator

from deutschai.modules.ai.types import Provider, Usage

CONFIG_DIR = Path(__file__).parent / "config"
MILLION = Decimal(1_000_000)


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)


class Price(_Strict):
    valid_from: date = Field(alias="from")
    input: Decimal = Field(ge=0)
    output: Decimal = Field(ge=0)
    cached_input: Decimal = Field(ge=0)


Reasoning = Literal["minimal", "low", "medium", "high"]


class ModelInfo(_Strict):
    provider: Provider
    model: str
    source: str
    checked_on: date
    prices: tuple[Price, ...] = Field(min_length=1)
    # Thinking levels the model accepts, where known; routes may only use these. None means
    # not yet checked (any level is allowed, and a wrong one fails as a bad request).
    reasoning_levels: tuple[Reasoning, ...] | None = None

    @model_validator(mode="after")
    def _ordered(self) -> "ModelInfo":
        dates = [p.valid_from for p in self.prices]
        if dates != sorted(dates) or len(set(dates)) != len(dates):
            raise ValueError(f"{self.model}: prices must be in date order without duplicates")
        return self

    def price_on(self, day: date) -> Price:
        current = [p for p in self.prices if p.valid_from <= day]
        # Before the first recorded price, the earliest one is the best estimate available.
        return current[-1] if current else self.prices[0]

    def cost(self, usage: Usage, day: date) -> Decimal:
        """Estimated cost in USD. Cached input tokens are billed at the cached rate."""
        price = self.price_on(day)
        cached = min(usage.cached_input_tokens, usage.input_tokens)
        return (
            Decimal(usage.input_tokens - cached) * price.input
            + Decimal(cached) * price.cached_input
            + Decimal(usage.output_tokens) * price.output
        ) / MILLION


class Route(_Strict):
    provider: Provider
    model: str
    timeout_s: float = Field(gt=0, le=120)
    attempts: int = Field(default=2, ge=1, le=5)
    temperature: float | None = Field(default=None, ge=0, le=2)
    reasoning: Reasoning | None = None
    approved_by: str | None = None

    @property
    def key(self) -> str:
        return f"{self.provider}:{self.model}"


class Task(_Strict):
    name: str
    description: str
    prompt: str  # "<id>@<version>"
    output: str | None = None  # a registered output model; None means free text
    stream: bool = False
    max_output_tokens: int = Field(default=1024, ge=16, le=32_000)
    # Earlier conversation turns the task may receive (0: none). The oldest are dropped first,
    # also when they exceed ``max_history_chars``.
    history: int = Field(default=0, ge=0, le=100)
    max_history_chars: int = Field(default=12_000, ge=500, le=200_000)
    routes: tuple[Route, ...] = Field(min_length=1)
    # Text-to-speech tasks name a voice and return audio instead of text.
    voice: str | None = Field(default=None, min_length=1, max_length=80)

    @property
    def prompt_id(self) -> str:
        return self.prompt.split("@", 1)[0]

    @property
    def prompt_version(self) -> int:
        return int(self.prompt.split("@", 1)[1])


class Catalog:
    def __init__(self, models: list[ModelInfo], tasks: list[Task]) -> None:
        self.models = {(m.provider, m.model): m for m in models}
        self.tasks = {t.name: t for t in tasks}
        for task in tasks:
            if "@" not in task.prompt:
                raise ValueError(f"{task.name}: prompt must be '<id>@<version>'")
            if task.stream and task.output:
                raise ValueError(f"{task.name}: streamed tasks return text, not structured output")
            if task.voice and (task.stream or task.output):
                raise ValueError(f"{task.name}: speech tasks return audio, not text")
            for route in task.routes:
                if (route.provider, route.model) not in self.models:
                    raise ValueError(
                        f"{task.name}: {route.key} has no price in models.yaml; "
                        "every routed model needs one so its cost can be tracked"
                    )
                levels = self.models[(route.provider, route.model)].reasoning_levels
                if route.reasoning and levels is not None and route.reasoning not in levels:
                    raise ValueError(
                        f"{task.name}: {route.key} does not accept reasoning "
                        f"{route.reasoning!r} (it accepts {', '.join(levels)})"
                    )

    def model(self, provider: Provider, model: str) -> ModelInfo:
        return self.models[(provider, model)]

    def task(self, name: str) -> Task:
        if name not in self.tasks:
            raise KeyError(f"Unknown AI task {name!r}")
        return self.tasks[name]

    @classmethod
    def load(cls, directory: Path = CONFIG_DIR) -> "Catalog":
        models_doc = yaml.safe_load((directory / "models.yaml").read_text(encoding="utf-8"))
        tasks_doc = yaml.safe_load((directory / "tasks.yaml").read_text(encoding="utf-8"))
        models = [ModelInfo.model_validate(m) for m in models_doc["models"]]
        tasks = [Task.model_validate({"name": n, **t}) for n, t in tasks_doc["tasks"].items()]
        return cls(models, tasks)
