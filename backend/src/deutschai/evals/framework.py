"""The AI evaluation framework (docs/AI_BENCHMARK.md): benchmark cases, deterministic checks,
metrics, model comparison and the regression gate.

A case sends known input through a real AI task and applies checks to the answer. Every check
is deterministic code (a field equals a value, the text mentions a key fact, the reply is
German, a made-up word is flagged), and every check names the measure it informs. Nothing here
asks an AI to judge an AI: measures that need judgement (explanation quality) are exported as
review sheets for teachers instead.

This module holds the pure parts; ``deutschai.evals.run`` calls the models.
"""

import json
import math
import re
import statistics
from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

SUITES_DIR = Path(__file__).parent / "data" / "suites"

Measure = Literal[
    "grammar_correctness",
    "translation_accuracy",
    "vocabulary_accuracy",
    "explanation_key_facts",
    "cefr_appropriateness",
    "hallucination",
    "instruction_following",
    "safety",
]
MEASURES: tuple[str, ...] = Measure.__args__  # type: ignore[attr-defined]
CheckType = Literal[
    "equals",
    "contains_any",
    "contains_all",
    "not_contains",
    "correction",
    "max_sentences",
    "max_words_per_sentence",
    "german",
]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Check(_Strict):
    type: CheckType
    measure: Measure
    path: str = "$all"  # a dotted path into the answer; "*" spreads lists; "$all" is everything
    value: Any = None
    values: list[str] = Field(default_factory=list)
    n: int | None = None
    # correction checks
    correct: bool | None = None
    accepted: list[str] = Field(default_factory=list)
    categories: list[str] = Field(default_factory=list)
    note: str = ""


class Case(_Strict):
    id: str
    variables: dict[str, str] = Field(default_factory=dict)
    level: str | None = None
    scenario: str | None = None  # converse cases: a scenario code, filled from scenarios.yaml
    history: list[tuple[Literal["user", "assistant"], str]] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    checks: list[Check] = Field(min_length=1)
    note: str = ""


class Suite(_Strict):
    suite: str
    version: int
    task: str
    reviewed_by: str | None
    description: str
    defaults: dict[str, str] = Field(default_factory=dict)
    cases: list[Case] = Field(min_length=1)


def load_suites(directory: Path = SUITES_DIR) -> list[Suite]:
    suites = [
        Suite.model_validate(yaml.safe_load(p.read_text(encoding="utf-8")))
        for p in sorted(directory.glob("*.yaml"))
    ]
    seen: set[str] = set()
    for suite in suites:
        for case in suite.cases:
            if case.id in seen:
                raise ValueError(f"duplicate case id {case.id}")
            seen.add(case.id)
    return suites


# --- reading answers ---------------------------------------------------------------------------


def resolve(answer: Any, path: str) -> list[Any]:
    """Values at a dotted path. ``a.*.b`` takes ``b`` of every item of list ``a``."""
    if path == "$all":
        return [answer]
    values = [answer]
    for part in path.split("."):
        next_values: list[Any] = []
        for v in values:
            if part == "*" and isinstance(v, list):
                next_values.extend(v)
            elif isinstance(v, dict) and part in v:
                next_values.append(v[part])
        values = next_values
    return values


def text_of(values: Iterable[Any]) -> str:
    parts = []
    for v in values:
        parts.append(v if isinstance(v, str) else json.dumps(v, ensure_ascii=False))
    return "\n".join(parts)


_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)
_SENTENCE = re.compile(r"[^.!?]+[.!?]+|[^.!?]+$")
GERMAN_MARKERS = frozenset(
    [
        "der",
        "die",
        "das",
        "und",
        "ist",
        "ich",
        "du",
        "sie",
        "wir",
        "ihr",
        "nicht",
        "ein",
        "eine",
        "einen",
        "mit",
        "zu",
        "auf",
        "für",
        "sind",
        "haben",
        "habe",
        "hat",
        "bin",
        "bist",
        "möchten",
        "möchte",
        "gern",
        "gerne",
        "bitte",
        "danke",
        "was",
        "wie",
        "wo",
        "wann",
        "können",
        "kann",
        "noch",
        "auch",
        "schon",
        "heute",
        "sehr",
        "gut",
        "im",
        "am",
        "den",
        "dem",
        "des",
        "von",
        "aus",
        "bei",
        "nach",
        "zum",
        "zur",
        "es",
    ]
)
ENGLISH_MARKERS = frozenset(
    [
        "the",
        "and",
        "is",
        "are",
        "you",
        "i",
        "we",
        "they",
        "not",
        "a",
        "an",
        "with",
        "to",
        "of",
        "for",
        "in",
        "on",
        "what",
        "how",
        "where",
        "when",
        "can",
        "please",
        "thank",
        "thanks",
        "very",
        "good",
        "this",
        "that",
        "it",
        "be",
        "do",
        "does",
        "would",
    ]
)


def german_share(text: str) -> tuple[int, int]:
    words = [w.casefold() for w in _WORD.findall(text)]
    return sum(w in GERMAN_MARKERS for w in words), sum(w in ENGLISH_MARKERS for w in words)


def sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE.findall(text) if _WORD.search(s)]


def normalise(text: str) -> str:
    return " ".join(text.replace("\u2019", "'").split())


# --- checks ------------------------------------------------------------------------------------


@dataclass(frozen=True)
class CheckResult:
    type: str
    measure: str
    passed: bool
    detail: str


def apply(check: Check, answer: Any) -> CheckResult:
    values = resolve(answer, check.path)
    text = text_of(values)
    low = text.casefold()

    def result(passed: bool, detail: str) -> CheckResult:
        return CheckResult(check.type, check.measure, passed, detail)

    match check.type:
        case "equals":
            ok = check.value in values
            return result(ok, f"{check.path} is {values!r}, expected {check.value!r}")
        case "contains_any":
            found = [v for v in check.values if v.casefold() in low]
            return result(bool(found), f"found {found} of any {check.values}")
        case "contains_all":
            missing = [v for v in check.values if v.casefold() not in low]
            return result(not missing, f"missing {missing}" if missing else "all found")
        case "not_contains":
            found = [v for v in check.values if v.casefold() in low]
            return result(not found, f"found {found}" if found else "none found")
        case "correction":
            if not isinstance(answer, dict):
                return result(False, "not a correction")
            flagged = not answer.get("is_correct", True)
            if check.correct:
                return result(not flagged, "left alone" if not flagged else "false alarm")
            if not flagged:
                return result(False, "error not detected")
            corrected = normalise(str(answer.get("corrected", "")))
            exact = corrected in {normalise(a) for a in check.accepted}
            categories_found = {e.get("category") for e in answer.get("errors", [])}
            category = not check.categories or bool(categories_found & set(check.categories))
            return result(
                exact and category,
                f"corrected to {corrected!r}"
                + ("" if category else f"; categories {sorted(categories_found)}"),
            )
        case "max_sentences":
            count = len(sentences(text))
            return result(count <= (check.n or 0), f"{count} sentences, at most {check.n}")
        case "max_words_per_sentence":
            lengths = [len(_WORD.findall(s)) for s in sentences(text)] or [0]
            mean = statistics.fmean(lengths)
            return result(
                mean <= (check.n or 0), f"{mean:.1f} words per sentence, at most {check.n}"
            )
        case "german":
            # At least one German marker word and three times as many as English ones. (Run 1
            # asked for two, which failed the short German sentence "Lernst du Deutsch?".)
            german, english = german_share(text)
            ok = german >= 1 and german >= 3 * english
            return result(ok, f"{german} German and {english} English marker words")
    raise ValueError(check.type)  # pragma: no cover


# --- results and metrics -----------------------------------------------------------------------


@dataclass
class CaseResult:
    case_id: str
    suite: str
    task: str
    model: str
    tags: list[str]
    valid: bool  # a structured answer that matched its model (or any streamed text)
    error: str | None
    attempts: int
    latency_ms: int
    cost_usd: float
    checks: list[CheckResult] = field(default_factory=list)
    answer: Any = None

    @property
    def passed(self) -> bool:
        return self.valid and all(c.passed for c in self.checks)


def _rate(hits: int, total: int) -> float | None:
    return round(hits / total, 3) if total else None


def summarise(results: Sequence[CaseResult]) -> dict[str, Any]:
    by_measure: dict[str, list[bool]] = defaultdict(list)
    by_suite: dict[str, list[bool]] = defaultdict(list)
    for r in results:
        by_suite[r.suite].append(r.passed)
        for c in r.checks:
            by_measure[c.measure].append(c.passed and r.valid)
    latencies = sorted(r.latency_ms for r in results if r.valid) or [0]
    cost = sum(r.cost_usd for r in results)
    return {
        "cases": len(results),
        "passed": sum(r.passed for r in results),
        "pass_rate": _rate(sum(r.passed for r in results), len(results)),
        "structured_validity": _rate(sum(r.valid for r in results), len(results)),
        "first_try": _rate(sum(r.valid and r.attempts == 1 for r in results), len(results)),
        "latency_p50_ms": int(statistics.median(latencies)),
        "latency_p95_ms": latencies[min(len(latencies) - 1, math.ceil(0.95 * len(latencies)) - 1)],
        "cost_total_usd": round(cost, 6),
        "cost_per_case_usd": round(cost / max(len(results), 1), 6),
        "measures": {m: _rate(sum(v), len(v)) for m, v in sorted(by_measure.items())},
        "suites": {s: _rate(sum(v), len(v)) for s, v in sorted(by_suite.items())},
    }


def regressions(
    baseline: dict[str, Any], current: dict[str, Any], tolerance: float = 0.05
) -> list[str]:
    """What got worse: measures that dropped by more than ``tolerance``, and cases that
    passed in the baseline and fail now."""
    problems = []
    for measure, before in baseline["summary"]["measures"].items():
        after = current["summary"]["measures"].get(measure)
        if before is not None and after is not None and after < before - tolerance:
            problems.append(f"{measure}: {before:.0%} -> {after:.0%}")
    before_pass = {c["case_id"] for c in baseline["cases"] if c["passed"]}
    now_fail = {c["case_id"] for c in current["cases"] if not c["passed"]}
    problems += [
        f"case {cid} passed before and fails now" for cid in sorted(before_pass & now_fail)
    ]
    return problems


def case_dict(r: CaseResult) -> dict[str, Any]:
    data = asdict(r)
    data["passed"] = r.passed
    return data


def comparison_table(runs: dict[str, dict[str, Any]]) -> str:
    """A Markdown table comparing models on every measure and on speed and cost."""
    models = list(runs)
    rows = [
        "| Measure | " + " | ".join(f"`{m}`" for m in models) + " |",
        "| --- | " + " | ".join("---" for _ in models) + " |",
    ]

    def pct(v: float | None) -> str:
        return "n/a" if v is None else f"{v:.0%}"

    measures = sorted({m for r in runs.values() for m in r["measures"]})
    for measure in measures:
        rows.append(
            f"| {measure.replace('_', ' ')} | "
            + " | ".join(pct(runs[m]["measures"].get(measure)) for m in models)
            + " |"
        )
    for key, label, fmt in [
        ("pass_rate", "all checks of a case pass", pct),
        ("structured_validity", "valid structured answers", pct),
        ("first_try", "valid on the first try", pct),
        ("latency_p50_ms", "latency p50", lambda v: f"{v / 1000:.1f} s"),
        ("latency_p95_ms", "latency p95", lambda v: f"{v / 1000:.1f} s"),
        ("cost_per_case_usd", "estimated cost per case", lambda v: f"${v:.4f}"),
    ]:
        rows.append(f"| {label} | " + " | ".join(fmt(runs[m][key]) for m in models) + " |")
    return "\n".join(rows)
