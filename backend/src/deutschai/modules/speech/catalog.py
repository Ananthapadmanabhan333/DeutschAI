"""Speaking content: pronunciation and repeat-after-me sets, and speaking tasks
(``exercises.yaml``), loaded and checked once."""

from functools import cache
from pathlib import Path
from typing import Annotated, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from deutschai.platform.types import CefrLevel

FILE = Path(__file__).parent / "exercises.yaml"
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
SetKind = Literal["pronunciation", "repeat"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class SentenceSet(_Strict):
    id: str = Field(pattern=r"^[a-z0-9_]+$")
    kind: SetKind
    level: CefrLevel
    title: Text
    focus: Text
    sentences: tuple[Text, ...] = Field(min_length=1, max_length=12)


class SpeakingTask(_Strict):
    id: str = Field(pattern=r"^[a-z0-9_]+$")
    level: CefrLevel
    title: Text
    prompt_de: Text
    instructions: Text
    content_points: tuple[Text, ...] = Field(min_length=1, max_length=8)
    prep_seconds: int = Field(ge=0, le=300)
    max_seconds: int = Field(ge=10, le=300)
    min_words: int = Field(ge=1, le=500)


class Catalog(_Strict):
    reviewed_by: str | None
    sets: tuple[SentenceSet, ...]
    tasks: tuple[SpeakingTask, ...]

    @model_validator(mode="after")
    def _unique(self) -> "Catalog":
        ids = [s.id for s in self.sets] + [t.id for t in self.tasks]
        if len(ids) != len(set(ids)):
            raise ValueError("set and task ids must be unique")
        return self

    def set(self, set_id: str) -> SentenceSet | None:
        return next((s for s in self.sets if s.id == set_id), None)

    def task(self, task_id: str) -> SpeakingTask | None:
        return next((t for t in self.tasks if t.id == task_id), None)


@cache
def catalog() -> Catalog:
    return Catalog.model_validate(yaml.safe_load(FILE.read_text(encoding="utf-8")))
