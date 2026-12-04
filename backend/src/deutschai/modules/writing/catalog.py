"""Writing tasks and rubrics, loaded and checked at startup.

Rubrics live in ``rubrics/<id>/v<version>.yaml``. A published version is never edited: a
change is a new version, and each submission records the rubric version and file hash it was
scored with. Every rubric states its basis (what it is modelled on, what is unverified) and
who validated it (nobody yet).
"""

import hashlib
import re
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Annotated, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from deutschai.platform.types import CefrLevel

HERE = Path(__file__).parent
RUBRICS_DIR = HERE / "rubrics"
TASKS_FILE = HERE / "tasks.yaml"
_FILE = re.compile(r"^v(\d+)\.yaml$")

# The assessment categories every rubric criterion maps to (the brief's list).
AssessmentCategory = Literal[
    "grammar",
    "vocabulary",
    "spelling",
    "sentence_structure",
    "task_completion",
    "coherence",
    "cefr_appropriateness",
]
ASSESSMENT_CATEGORIES: tuple[str, ...] = AssessmentCategory.__args__  # type: ignore[attr-defined]
Exam = Literal["general", "goethe", "telc", "testdaf", "osd"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)


class Criterion(_Strict):
    id: Annotated[str, StringConstraints(pattern=r"^[a-z_]{2,40}$")]
    name: Text
    assesses: list[AssessmentCategory] = Field(min_length=1)
    max: int = Field(ge=1, le=10)
    bands: dict[int, Text]

    @model_validator(mode="after")
    def _bands(self) -> "Criterion":
        if set(self.bands) != set(range(self.max + 1)):
            raise ValueError(f"{self.id}: needs one band for every score from 0 to {self.max}")
        return self


class RubricFile(_Strict):
    id: Annotated[str, StringConstraints(pattern=r"^[a-z_]{2,40}$")]
    version: int = Field(ge=1)
    title: Text
    exam: Exam | None
    basis: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)]
    validated_by: str | None
    # A criterion that, when scored 0, makes the whole text score 0 (an off-task text).
    task_gate: str | None = None
    criteria: list[Criterion] = Field(min_length=1, max_length=10)
    changelog: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)
    ]

    @model_validator(mode="after")
    def _unique(self) -> "RubricFile":
        ids = [c.id for c in self.criteria]
        if len(set(ids)) != len(ids):
            raise ValueError(f"{self.id}: criterion ids must be unique")
        if self.task_gate is not None:
            gate = next((c for c in self.criteria if c.id == self.task_gate), None)
            if gate is None or "task_completion" not in gate.assesses:
                raise ValueError(f"{self.id}: task_gate must be a task-completion criterion")
        covered = {a for c in self.criteria for a in c.assesses}
        if covered != set(ASSESSMENT_CATEGORIES):
            missing = sorted(set(ASSESSMENT_CATEGORIES) - covered)
            raise ValueError(f"{self.id}: no criterion assesses {missing}")
        return self


@dataclass(frozen=True)
class Rubric:
    spec: RubricFile
    hash: str

    @property
    def key(self) -> str:
        return f"{self.spec.id}@{self.spec.version}"

    @property
    def max_points(self) -> int:
        return sum(c.max for c in self.spec.criteria)

    def render(self) -> str:
        """The rubric as the evaluation prompt shows it."""
        lines = []
        for c in self.spec.criteria:
            lines.append(f"- {c.id} (0 to {c.max}): {c.name}")
            lines.extend(
                f"    {score}: {c.bands[score]}" for score in sorted(c.bands, reverse=True)
            )
        if self.spec.task_gate:
            lines.append(
                f"Rule: if {self.spec.task_gate} scores 0 (the text does not address the task), "
                "the whole text scores 0 points. Still score the other criteria honestly: the "
                "learner sees them as feedback."
            )
        return "\n".join(lines)


class WritingTask(_Strict):
    id: Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{2,80}$")]
    exam: Exam
    level: CefrLevel
    text_type: Text
    # "register" in the YAML; the attribute avoids shadowing BaseModel.register.
    tone: Literal["formal", "informal", "neutral"] = Field(alias="register")
    title: Text
    instructions: Text
    prompt_de: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1500)
    ]
    content_points: list[Text] = Field(max_length=8)
    min_words: int = Field(ge=5, le=1000)
    max_words: int = Field(ge=5, le=1000)
    minutes: int = Field(ge=1, le=120)
    rubric: str
    reviewed_by: str | None

    @model_validator(mode="after")
    def _range(self) -> "WritingTask":
        if self.min_words > self.max_words:
            raise ValueError(f"{self.id}: min_words exceeds max_words")
        return self


class _TaskFile(_Strict):
    tasks: list[WritingTask] = Field(min_length=1)


# Free writing: the learner's own topic. Its task text is fixed, so no learner text ever
# reaches the system prompt; the topic shows only in the text itself.
FREE_TASK_ID = "free"
FREE_TYPES: dict[str, tuple[str, Literal["formal", "informal", "neutral"]]] = {
    "informal_email": ("informal email", "informal"),
    "formal_email": ("formal email", "formal"),
    "short_text": ("short text", "neutral"),
    "opinion_text": ("opinion text", "neutral"),
}


def free_task(text_type: str, level: CefrLevel) -> WritingTask:
    label, register = FREE_TYPES[text_type]
    return WritingTask.model_validate(
        {
            "id": FREE_TASK_ID,
            "exam": "general",
            "level": level,
            "text_type": label,
            "register": register,
            "title": f"Your own {label}",
            "instructions": f"Write a {label} on a topic you choose.",
            "prompt_de": (
                f"The learner chose their own topic and wrote a {label}. There are no content "
                "points: judge whether the text works as a whole for its own purpose."
            ),
            "content_points": [],
            "min_words": 20,
            "max_words": 300,
            "minutes": 30,
            "rubric": "general@2",
            "reviewed_by": None,
        }
    )


class Catalog:
    def __init__(self, rubrics: list[Rubric], tasks: list[WritingTask]) -> None:
        self.rubrics = {r.key: r for r in rubrics}
        self.tasks = {t.id: t for t in tasks}
        if len(self.tasks) != len(tasks):
            raise ValueError("writing task ids must be unique")
        if FREE_TASK_ID in self.tasks:
            raise ValueError(f"'{FREE_TASK_ID}' is reserved for free writing")
        for task in [*tasks, free_task("short_text", CefrLevel.A1)]:
            if task.rubric not in self.rubrics:
                raise ValueError(f"{task.id}: unknown rubric {task.rubric}")

    def rubric(self, key: str) -> Rubric:
        return self.rubrics[key]

    @classmethod
    def load(cls, rubrics_dir: Path = RUBRICS_DIR, tasks_file: Path = TASKS_FILE) -> "Catalog":
        rubrics = []
        for path in sorted(rubrics_dir.rglob("v*.yaml")):
            match = _FILE.match(path.name)
            if not match:
                continue
            raw = path.read_bytes()
            spec = RubricFile.model_validate(yaml.safe_load(raw.decode("utf-8")))
            if spec.id != path.parent.name or spec.version != int(match.group(1)):
                raise ValueError(f"{path}: id and version must match the file's location")
            rubrics.append(Rubric(spec, hashlib.sha256(raw).hexdigest()[:16]))
        tasks = _TaskFile.model_validate(yaml.safe_load(tasks_file.read_text(encoding="utf-8")))
        return cls(rubrics, tasks.tasks)


@cache
def catalog() -> Catalog:
    return Catalog.load()
