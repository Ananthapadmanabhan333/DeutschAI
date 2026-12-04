"""Exam blueprints: the format of each exam as configuration (PRD EXM-FR-01, docs/EXAMS.md).

A blueprint lists an exam's modules (Hören, Lesen, ...), their parts, the task type and
number of items in each part, the points, how often listening texts are played, the timed
blocks a mock runs in, and the pass rules. Nothing about a particular exam is coded
anywhere else: the mock runner, the scoring and the readiness panel read the blueprint.

Blueprints live in ``exam_blueprints/<id>/v<version>.yaml``. A version is never edited once
papers use it: a change of format is a new version. Each file says which facts were checked
against the certifier's public pages and which still need checking against the official
model test (``verification``), so nothing unverified is presented as fact.
"""

import re
from functools import cache
from pathlib import Path
from typing import Annotated, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from deutschai.platform.types import CefrLevel

BLUEPRINTS_DIR = Path(__file__).parent / "exam_blueprints"
_FILE = re.compile(r"^v(\d+)\.yaml$")

Key = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{1,40}$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]
Certifier = Literal["goethe", "telc", "osd", "testdaf"]
Skill = Literal["listening", "reading", "writing", "speaking", "language_elements"]
# single_choice: a/b/c, richtig/falsch, ja/nein and matching (choose the matching text);
# gap_fill: a form or text with gaps; writing and speaking: a task scored as a whole.
TaskKind = Literal["single_choice", "gap_fill", "writing", "speaking"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Part(_Strict):
    key: Key
    title: Text  # "Teil 1"
    task: TaskKind
    description: Text  # what the learner does, in English
    items: int = Field(ge=1, le=40)  # writing and speaking parts: 1
    points: float = Field(gt=0, le=100)  # per item (raw points)
    plays: int | None = Field(default=None, ge=1, le=3)  # listening parts only
    preparation_minutes: int | None = Field(default=None, ge=0, le=30)  # speaking

    @property
    def max_points(self) -> float:
        return self.items * self.points


class Module(_Strict):
    key: Key
    title: Text  # as the certifier names it: "Hören"
    skill: Skill
    # The points the certifier reports for this module; raw points are scaled to it.
    reported_max: float = Field(gt=0, le=300)
    parts: list[Part] = Field(min_length=1, max_length=8)
    # Criteria scored across the whole module (for example pronunciation in speaking), with
    # their points. Not scored by DeutschAI; listed so the format is complete.
    module_criteria: list[tuple[Text, float]] = Field(default_factory=list, max_length=4)

    @property
    def raw_max(self) -> float:
        return sum(p.max_points for p in self.parts) + sum(p for _, p in self.module_criteria)

    def part(self, key: str) -> Part | None:
        return next((p for p in self.parts if p.key == key), None)


class Block(_Strict):
    """A timed sitting: one or more modules done together, against one clock."""

    key: Key
    title: Text
    minutes: int = Field(ge=1, le=180)
    modules: list[Key] = Field(min_length=1, max_length=3)


class PassRule(_Strict):
    title: Text  # "Whole exam", "Written exam", "Each module"
    modules: list[Key] = Field(min_length=1)
    min_percent: int = Field(ge=1, le=100)


class Verification(_Strict):
    checked_on: str  # ISO date
    sources: list[Annotated[str, StringConstraints(pattern=r"^https://")]] = Field(min_length=1)
    confirmed: list[Text]  # facts read on the sources
    to_confirm: list[Text]  # facts from general knowledge of the format, not yet checked
    signed_off_by: str | None  # the curriculum lead, after checking the model test (EXM-FR-02)


class BlueprintFile(_Strict):
    id: Key
    version: int = Field(ge=1)
    certifier: Certifier
    level: CefrLevel
    exam_name: Text  # the certifier's name for the exam, used descriptively only
    short_name: Text  # "Goethe A1"
    official_url: Annotated[str, StringConstraints(pattern=r"^https://")]
    # Whether the certifier lets candidates sit and re-sit modules separately.
    modular: bool
    speaking_format: Literal["individual", "pair", "group"]
    blocks: list[Block] = Field(min_length=1, max_length=6)
    modules: list[Module] = Field(min_length=1, max_length=6)
    pass_rules: list[PassRule] = Field(min_length=1, max_length=6)
    verification: Verification

    @model_validator(mode="after")
    def _consistent(self) -> "BlueprintFile":
        keys = [m.key for m in self.modules]
        if len(set(keys)) != len(keys):
            raise ValueError(f"{self.id}: module keys repeat")
        blocked = [k for b in self.blocks for k in b.modules]
        if sorted(blocked) != sorted(keys):
            raise ValueError(f"{self.id}: every module must be in exactly one timed block")
        for rule in self.pass_rules:
            if unknown := set(rule.modules) - set(keys):
                raise ValueError(f"{self.id}: pass rule names unknown modules {sorted(unknown)}")
        for module in self.modules:
            part_keys = [p.key for p in module.parts]
            if len(set(part_keys)) != len(part_keys):
                raise ValueError(f"{self.id}: part keys repeat in {module.key}")
            for part in module.parts:
                if (part.plays is not None) != (module.skill == "listening"):
                    raise ValueError(f"{self.id}: plays is set exactly for listening parts")
                if part.task in ("writing", "speaking") and part.items != 1:
                    raise ValueError(f"{self.id}: {part.key} is scored as a whole (items: 1)")
        return self

    @property
    def key(self) -> str:
        return f"{self.id}@{self.version}"

    def module(self, key: str) -> Module | None:
        return next((m for m in self.modules if m.key == key), None)

    def block_of(self, module_key: str) -> Block:
        return next(b for b in self.blocks if module_key in b.modules)


class Blueprints:
    def __init__(self, items: list[BlueprintFile]) -> None:
        self.by_key = {b.key: b for b in items}
        latest: dict[str, BlueprintFile] = {}
        for b in sorted(items, key=lambda b: b.version):
            latest[b.id] = b
        self.latest = latest

    def get(self, key: str) -> BlueprintFile | None:
        """By "id@version", or by id for the latest version."""
        return self.by_key.get(key) or (self.latest.get(key) if "@" not in key else None)

    @classmethod
    def load(cls, directory: Path = BLUEPRINTS_DIR) -> "Blueprints":
        items = []
        for folder in sorted(p for p in directory.iterdir() if p.is_dir()):
            for path in sorted(folder.glob("v*.yaml")):
                match = _FILE.match(path.name)
                if not match:
                    raise ValueError(f"unexpected blueprint file {path}")
                data = yaml.safe_load(path.read_text(encoding="utf-8"))
                blueprint = BlueprintFile.model_validate(data)
                if blueprint.id != folder.name or blueprint.version != int(match.group(1)):
                    raise ValueError(f"{path}: id and version must match the file's place")
                items.append(blueprint)
        return cls(items)


@cache
def blueprints() -> Blueprints:
    return Blueprints.load()
