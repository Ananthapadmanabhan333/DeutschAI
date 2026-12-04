"""Checks and totals for an AI evaluation, done in code: the rubric decides what a valid
evaluation is, and the totals are arithmetic, not the model's opinion."""

import re
from dataclasses import dataclass

from deutschai.modules.ai.outputs import WritingEvaluation
from deutschai.modules.writing.catalog import ASSESSMENT_CATEGORIES, Rubric

_WORD = re.compile(r"[^\W_]+(?:[-'\u2019][^\W_]+)*", re.UNICODE)


def word_count(text: str) -> int:
    """Words as a reader counts them: "E-Mail" and "geht's" are one word, numbers count."""
    return len(_WORD.findall(text))


class InvalidEvaluationError(ValueError):
    pass


@dataclass(frozen=True)
class ScoredCriterion:
    id: str
    name: str
    score: int
    max: int
    justification: str
    band: str


def check(rubric: Rubric, evaluation: WritingEvaluation) -> list[ScoredCriterion]:
    """Every rubric criterion scored exactly once, within its range, in rubric order."""
    given: dict[str, list[int]] = {}
    for c in evaluation.criteria:
        given.setdefault(c.criterion, []).append(c.score)
    expected = [c.id for c in rubric.spec.criteria]
    unknown = sorted(set(given) - set(expected))
    missing = [i for i in expected if i not in given]
    repeated = sorted(i for i, scores in given.items() if len(scores) > 1)
    problems = []
    if unknown:
        problems.append(f"unknown criteria {unknown}")
    if missing:
        problems.append(f"missing criteria {missing}")
    if repeated:
        problems.append(f"criteria scored twice {repeated}")
    by_id = {c.criterion: c for c in evaluation.criteria}
    for criterion in rubric.spec.criteria:
        scored = by_id.get(criterion.id)
        if scored and scored.score > criterion.max:
            problems.append(f"{criterion.id} scored {scored.score} of at most {criterion.max}")
    if problems:
        raise InvalidEvaluationError("; ".join(problems))
    return [
        ScoredCriterion(
            id=c.id,
            name=c.name,
            score=by_id[c.id].score,
            max=c.max,
            justification=by_id[c.id].justification,
            band=c.bands[by_id[c.id].score],
        )
        for c in rubric.spec.criteria
    ]


def category_percentages(rubric: Rubric, scored: list[ScoredCriterion]) -> dict[str, int]:
    """Each assessment category's share of the points of the criteria that assess it."""
    by_id = {s.id: s for s in scored}
    result = {}
    for category in ASSESSMENT_CATEGORIES:
        relevant = [by_id[c.id] for c in rubric.spec.criteria if category in c.assesses]
        points = sum(s.score for s in relevant)
        maximum = sum(s.max for s in relevant)
        result[category] = round(100 * points / maximum)
    return result


@dataclass(frozen=True)
class Total:
    points: int
    raw_points: int  # before the task gate
    gated: bool  # the text did not address the task, so it scores 0


def total(rubric: Rubric, scored: list[ScoredCriterion]) -> Total:
    raw = sum(s.score for s in scored)
    gate = rubric.spec.task_gate
    gated = gate is not None and any(s.id == gate and s.score == 0 for s in scored)
    return Total(points=0 if gated else raw, raw_points=raw, gated=gated)
