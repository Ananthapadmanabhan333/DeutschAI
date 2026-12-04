"""Conversation scenarios: reviewed briefs the tutor works from (scenarios.yaml)."""

from functools import cache
from pathlib import Path
from typing import Annotated

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from deutschai.platform.types import CefrLevel

SCENARIOS_FILE = Path(__file__).parent / "scenarios.yaml"
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]


class Phrase(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    german: Text
    english: Text


class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    code: Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{2,80}$")]
    title: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    summary: Text
    tutor_role: Annotated[str, StringConstraints(min_length=1, max_length=400)]
    learner_role: Annotated[str, StringConstraints(min_length=1, max_length=400)]
    goals: list[Annotated[str, StringConstraints(min_length=1, max_length=160)]] = Field(
        min_length=1, max_length=6
    )
    phrases: list[Phrase] = Field(min_length=1, max_length=8)
    min_level: CefrLevel
    opening: Annotated[str, StringConstraints(min_length=1, max_length=400)]
    reviewed_by: str | None


class _File(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scenarios: list[Scenario] = Field(min_length=1)


@cache
def scenarios() -> dict[str, Scenario]:
    data = _File.model_validate(yaml.safe_load(SCENARIOS_FILE.read_text(encoding="utf-8")))
    by_code = {s.code: s for s in data.scenarios}
    if len(by_code) != len(data.scenarios):
        raise ValueError("scenario codes must be unique")
    return by_code
