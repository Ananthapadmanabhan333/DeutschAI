"""Versioned prompt templates.

Each prompt lives in ``prompts/<id>/v<version>.yaml``. A published version is never edited:
a change is a new file with a new version number, and tasks.yaml chooses which version a task
uses. Every call records the prompt's version and a hash of its file, so any answer can be
traced to the exact text that produced it.

Templates use ``$name`` placeholders (``string.Template``): there is no code execution and a
missing variable is an error. Untrusted variables (learner text) may appear only in the user
message, never in the system prompt, and are length-limited.
"""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path
from string import Template

import yaml
from pydantic import BaseModel, ConfigDict, Field, model_validator

PROMPTS_DIR = Path(__file__).parent / "prompts"
_FILE = re.compile(r"^v(\d+)\.yaml$")


class Variable(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    description: str
    # Trusted values come from our own data (level, language). Learner text is untrusted.
    trusted: bool = False
    max_length: int = Field(default=2000, ge=1, le=50_000)


class Example(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    variables: dict[str, str]


class PromptFile(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    version: int = Field(ge=1)
    description: str
    system: str = Field(min_length=1)
    user: str = Field(min_length=1)
    variables: dict[str, Variable] = Field(default_factory=dict)
    examples: list[Example] = Field(min_length=1)
    changelog: str

    @model_validator(mode="after")
    def _placeholders(self) -> "PromptFile":
        system_names = _names(self.system)
        user_names = _names(self.user)
        declared = set(self.variables)
        undeclared = (system_names | user_names) - declared
        if undeclared:
            raise ValueError(f"{self.id}@{self.version}: undeclared variables {sorted(undeclared)}")
        unused = declared - system_names - user_names
        if unused:
            raise ValueError(f"{self.id}@{self.version}: unused variables {sorted(unused)}")
        untrusted_in_system = [n for n in system_names if not self.variables[n].trusted]
        if untrusted_in_system:
            raise ValueError(
                f"{self.id}@{self.version}: untrusted variables in the system prompt "
                f"{untrusted_in_system}; learner text belongs in the user message"
            )
        return self


def _names(template: str) -> set[str]:
    return {
        m.group("named") or m.group("braced")
        for m in Template.pattern.finditer(template)
        if m.group("named") or m.group("braced")
    }


class PromptVariableError(ValueError):
    pass


@dataclass(frozen=True)
class RenderedPrompt:
    id: str
    version: int
    hash: str
    system: str
    user: str


@dataclass(frozen=True)
class Prompt:
    spec: PromptFile
    hash: str  # first 16 hex characters of the file's SHA-256

    def render(self, variables: dict[str, str]) -> RenderedPrompt:
        expected = set(self.spec.variables)
        given = set(variables)
        if given != expected:
            missing, extra = sorted(expected - given), sorted(given - expected)
            raise PromptVariableError(
                f"{self.spec.id}@{self.spec.version}: missing {missing}, unexpected {extra}"
            )
        for name, value in variables.items():
            limit = self.spec.variables[name].max_length
            if len(value) > limit:
                raise PromptVariableError(f"{name} is longer than {limit} characters")
        return RenderedPrompt(
            id=self.spec.id,
            version=self.spec.version,
            hash=self.hash,
            system=Template(self.spec.system).substitute(variables).strip(),
            user=Template(self.spec.user).substitute(variables).strip(),
        )


class PromptRegistry:
    def __init__(self, prompts: list[Prompt]) -> None:
        self._prompts = {(p.spec.id, p.spec.version): p for p in prompts}

    def get(self, prompt_id: str, version: int) -> Prompt:
        try:
            return self._prompts[(prompt_id, version)]
        except KeyError:
            raise KeyError(f"No prompt {prompt_id}@{version}") from None

    def all(self) -> list[Prompt]:
        return sorted(self._prompts.values(), key=lambda p: (p.spec.id, p.spec.version))

    @classmethod
    def load(cls, directory: Path = PROMPTS_DIR) -> "PromptRegistry":
        prompts = []
        for path in sorted(directory.rglob("v*.yaml")):
            match = _FILE.match(path.name)
            if not match:
                continue
            raw = path.read_bytes()
            spec = PromptFile.model_validate(yaml.safe_load(raw.decode("utf-8")))
            expected_id = path.parent.relative_to(directory).as_posix()
            if spec.id != expected_id or spec.version != int(match.group(1)):
                raise ValueError(f"{path}: id and version must match the file's location")
            prompts.append(Prompt(spec, hashlib.sha256(raw).hexdigest()[:16]))
        return cls(prompts)
