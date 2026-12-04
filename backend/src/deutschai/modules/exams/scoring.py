"""Exam scoring, readiness and calibration rules, as plain functions (docs/EXAMS.md).

Everything here is deterministic and reads the blueprint: raw points per part, scaling to
the points the certifier reports, the pass rules, the readiness status and the calibration
rule. AI is used only upstream, to evaluate writing and speaking answers.
"""

import math
import statistics
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any, Literal

from deutschai.modules.content.exam_blueprints import BlueprintFile, Module, Part
from deutschai.modules.content.exam_papers import PaperItem
from deutschai.modules.content.models import QuestionType
from deutschai.modules.content.scoring import InvalidResponseError, normalise, validate_response

# --- items --------------------------------------------------------------------------------


def check_item(task: str, item: PaperItem, response: Any) -> bool:
    """Whether one answer is right. Missing or malformed answers are simply wrong."""
    if not isinstance(response, dict):
        return False
    try:
        if task == "single_choice":
            given = validate_response(QuestionType.SINGLE_CHOICE, response)
            return bool(given["option_id"] == item.correct)
        if task == "gap_fill":
            given = validate_response(QuestionType.GAP_FILL, response)
            gaps = given["gaps"]
            accepted = {normalise(a).casefold() for a in item.accepted or []}
            # Forms are filled in by hand: capitals don't count, spacing doesn't either.
            return len(gaps) == 1 and normalise(gaps[0]).casefold() in accepted
    except InvalidResponseError:
        return False
    return False


# --- parts and modules --------------------------------------------------------------------

PartStatus = Literal["scored", "not_answered", "too_short", "no_speech", "unavailable", "pending"]


@dataclass(frozen=True)
class PartScore:
    key: str
    points: float  # raw points, on the blueprint's scale for the part
    max_points: float
    status: PartStatus  # "pending": not done yet; "unavailable": can be scored again
    detail: str | None = None

    def to_json(self) -> dict[str, Any]:
        return {
            "points": round(self.points, 2),
            "max": self.max_points,
            "status": self.status,
            "detail": self.detail,
        }


def item_part_score(part: Part, items: Sequence[PaperItem], answers: dict[str, Any]) -> PartScore:
    right = sum(1 for item in items if check_item(part.task, item, answers.get(item.id)))
    answered = any(item.id in answers for item in items)
    return PartScore(
        part.key,
        right * part.points,
        part.max_points,
        "scored" if answered else "not_answered",
    )


def share_part_score(part: Part, share: float, status: PartStatus, detail: str | None) -> PartScore:
    """A writing or speaking part scored as a share (0 to 1) of its points."""
    share = min(1.0, max(0.0, share))
    return PartScore(part.key, share * part.max_points, part.max_points, status, detail)


@dataclass(frozen=True)
class ModuleScore:
    key: str
    title: str
    points: float  # on the reported scale
    max_points: float
    percent: int
    complete: bool  # every part has a final score (none pending or unavailable)
    parts: list[PartScore]

    def to_json(self) -> dict[str, Any]:
        return {
            "title": self.title,
            "points": round(self.points, 1),
            "max": self.max_points,
            "percent": self.percent,
            "complete": self.complete,
            "parts": {p.key: p.to_json() for p in self.parts},
        }


FINAL: frozenset[str] = frozenset({"scored", "not_answered", "too_short", "no_speech"})


def module_score(module: Module, parts: Sequence[PartScore]) -> ModuleScore:
    """Raw points scaled to the certifier's reported maximum. Criteria scored across the
    whole module (``module_criteria``, such as pronunciation) are not scored by DeutschAI and
    are left out of the scale, which the result says."""
    raw = sum(p.points for p in parts)
    raw_max = sum(p.max_points for p in module.parts)
    points = raw / raw_max * module.reported_max if raw_max else 0.0
    return ModuleScore(
        module.key,
        module.title,
        points,
        module.reported_max,
        round(100 * raw / raw_max) if raw_max else 0,
        all(p.status in FINAL for p in parts) and len(parts) == len(module.parts),
        list(parts),
    )


@dataclass(frozen=True)
class RuleOutcome:
    title: str
    modules: list[str]
    percent: int
    min_percent: int
    passed: bool

    def to_json(self) -> dict[str, Any]:
        return {
            "title": self.title,
            "modules": self.modules,
            "percent": self.percent,
            "min_percent": self.min_percent,
            "passed": self.passed,
        }


def pass_outcomes(blueprint: BlueprintFile, scores: dict[str, ModuleScore]) -> list[RuleOutcome]:
    """Each pass rule whose modules were all taken and fully scored."""
    out = []
    for rule in blueprint.pass_rules:
        taken = [scores.get(k) for k in rule.modules]
        if not all(s is not None and s.complete for s in taken):
            continue
        points = sum(s.points for s in taken if s)
        maximum = sum(s.max_points for s in taken if s)
        percent = math.floor(100 * points / maximum) if maximum else 0
        out.append(
            RuleOutcome(
                rule.title, rule.modules, percent, rule.min_percent, percent >= rule.min_percent
            )
        )
    return out


def target_percent(blueprint: BlueprintFile, module_key: str) -> int:
    """The pass mark that applies to a module: the strictest rule that includes it."""
    marks = [r.min_percent for r in blueprint.pass_rules if module_key in r.modules]
    return max(marks) if marks else 60


# --- readiness (PRD EXM-FR-06) ------------------------------------------------------------

ReadinessStatus = Literal["no_evidence", "not_ready", "getting_close", "practice_ready"]
# Above the pass mark by this much, twice running, counts as practice-ready.
READY_MARGIN = 10
# Within this much below the pass mark counts as getting close.
CLOSE_MARGIN = 10


def readiness_status(percents: Sequence[int], target: int) -> ReadinessStatus:
    """From a module's mock percentages, oldest first."""
    if not percents:
        return "no_evidence"
    latest = percents[-1]
    previous = percents[-2] if len(percents) > 1 else None
    if latest >= target + READY_MARGIN and (previous is None or previous >= target):
        return "practice_ready"
    if latest >= target - CLOSE_MARGIN:
        return "getting_close"
    return "not_ready"


def weakest_parts(
    part_percents: dict[str, list[int]], limit: int = 3, below: int = 80
) -> list[tuple[str, int]]:
    """The parts with the lowest recent average (last five results), weakest first."""
    averages = [
        (key, round(statistics.fmean(values[-5:])))
        for key, values in part_percents.items()
        if values
    ]
    return sorted((a for a in averages if a[1] < below), key=lambda a: (a[1], a[0]))[:limit]


# --- calibration (PRD EXM-FR-11) ----------------------------------------------------------

MIN_MATCHED = 200
CALIBRATE_AT = 0.7
REVERT_BELOW = 0.6


def _ranks(values: Sequence[float]) -> list[float]:
    order = sorted(range(len(values)), key=lambda i: values[i])
    ranks = [0.0] * len(values)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and values[order[j + 1]] == values[order[i]]:
            j += 1
        for k in range(i, j + 1):
            ranks[order[k]] = (i + j) / 2 + 1  # ties share the average rank
        i = j + 1
    return ranks


def spearman(xs: Sequence[float], ys: Sequence[float]) -> float | None:
    """Spearman's rank correlation, with average ranks for ties (None if undefined)."""
    if len(xs) != len(ys) or len(xs) < 3:
        return None
    rx, ry = _ranks(xs), _ranks(ys)
    try:
        return statistics.correlation(rx, ry)
    except statistics.StatisticsError:  # a constant series
        return None


@dataclass(frozen=True)
class CalibrationOutcome:
    matched: int
    rho: float | None
    status: Literal["practice", "calibrated"]
    band_percent: float | None


def calibrate(
    pairs: Iterable[tuple[float, float]], previously_calibrated: bool
) -> CalibrationOutcome:
    """Pairs of (mock percent, real percent). Readiness becomes an estimate only with at
    least 200 matched results and rho >= 0.7, and reverts when rho falls below 0.6."""
    data = list(pairs)
    mocks = [m for m, _ in data]
    reals = [r for _, r in data]
    rho = spearman(mocks, reals)
    if len(data) < MIN_MATCHED or rho is None:
        status: Literal["practice", "calibrated"] = "practice"
    elif previously_calibrated:
        status = "calibrated" if rho >= REVERT_BELOW else "practice"
    else:
        status = "calibrated" if rho >= CALIBRATE_AT else "practice"
    band = None
    if status == "calibrated":
        differences = [r - m for m, r in data]
        band = round(1.96 * statistics.stdev(differences), 1)
    return CalibrationOutcome(len(data), None if rho is None else round(rho, 3), status, band)
