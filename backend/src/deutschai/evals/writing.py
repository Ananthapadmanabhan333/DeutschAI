"""Checks of the writing evaluation (docs/WRITING.md).

    uv run --env-file .env python -m deutschai.evals.writing sanity [--repeats 2]
    uv run --env-file .env python -m deutschai.evals.writing agreement

sanity: scripts written by DeutschAI at clearly different quality for one task. The AI's
totals must follow the expected order, and the same text scored twice must get nearly the
same total. Passing shows the scores are plausible and stable; it does NOT show they are
accurate. Costs a few cents.

agreement: compares AI criterion scores with scores from certified examiners
(data/writing_ratings_v1.yaml): exact and adjacent agreement, mean absolute error and
quadratic weighted kappa per criterion. There are no examiner ratings yet, so it says so and
measures nothing. Until it has run on enough rated scripts, no claim about scoring accuracy
may be made.
"""

import argparse
import asyncio
import statistics
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict, Field

DATA = Path(__file__).parent / "data"


# --- agreement metrics -------------------------------------------------------------------------


def exact_agreement(a: Sequence[int], b: Sequence[int]) -> float:
    return sum(x == y for x, y in zip(a, b, strict=True)) / len(a)


def adjacent_agreement(a: Sequence[int], b: Sequence[int]) -> float:
    return sum(abs(x - y) <= 1 for x, y in zip(a, b, strict=True)) / len(a)


def mean_absolute_error(a: Sequence[int], b: Sequence[int]) -> float:
    return sum(abs(x - y) for x, y in zip(a, b, strict=True)) / len(a)


def quadratic_weighted_kappa(a: Sequence[int], b: Sequence[int], max_score: int) -> float:
    """Agreement beyond chance, penalising large disagreements more (1 perfect, 0 chance)."""
    k = max_score + 1
    observed = [[0.0] * k for _ in range(k)]
    for x, y in zip(a, b, strict=True):
        observed[x][y] += 1
    n = len(a)
    hist_a = [sum(row) for row in observed]
    hist_b = [sum(observed[i][j] for i in range(k)) for j in range(k)]
    numerator = denominator = 0.0
    for i in range(k):
        for j in range(k):
            weight = (i - j) ** 2 / (k - 1) ** 2
            expected = hist_a[i] * hist_b[j] / n
            numerator += weight * observed[i][j]
            denominator += weight * expected
    return 1.0 if denominator == 0 else 1 - numerator / denominator


# --- sanity: order and stability ---------------------------------------------------------------


class Script(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    quality: str
    text: str


class SanitySet(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    version: int
    task_id: str
    note: str
    scripts: list[Script] = Field(min_length=2)
    # Pairs (higher, lower): the first script must score more than the second.
    expected_order: list[tuple[str, str]] = Field(min_length=1)


@dataclass(frozen=True)
class SanityResult:
    totals: dict[str, list[int]]  # script -> totals of each repeat
    max_points: int
    order_ok: list[tuple[str, str, bool]]
    largest_spread: int  # the largest difference between repeats of one script

    @property
    def passed(self) -> bool:
        return all(ok for _, _, ok in self.order_ok) and self.largest_spread <= max(
            1, round(0.1 * self.max_points)
        )


def judge(data: SanitySet, totals: dict[str, list[int]], max_points: int) -> SanityResult:
    means = {k: statistics.fmean(v) for k, v in totals.items()}
    order = [(hi, lo, means[hi] > means[lo]) for hi, lo in data.expected_order]
    spread = max(max(v) - min(v) for v in totals.values())
    return SanityResult(totals, max_points, order, spread)


def load_sanity(path: Path = DATA / "writing_sanity_v1.yaml") -> SanitySet:
    data = SanitySet.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
    ids = {s.id for s in data.scripts}
    for hi, lo in data.expected_order:
        if hi not in ids or lo not in ids:
            raise ValueError(f"expected_order names an unknown script: {hi}, {lo}")
    return data


async def _scores(
    scripts: list[tuple[str, str, str]], repeats: int
) -> dict[str, list[dict[str, int]]]:
    """Criterion scores for (script id, task id, text), each evaluated ``repeats`` times
    exactly as learners' texts are (English explanations, no known weak points)."""
    from deutschai.modules.ai import build_providers
    from deutschai.modules.ai.catalog import Catalog
    from deutschai.modules.ai.gateway import AIGateway
    from deutschai.modules.ai.ledger import MemoryLedger
    from deutschai.modules.ai.limits import MemoryLimits
    from deutschai.modules.ai.prompts import PromptRegistry
    from deutschai.modules.writing import assess
    from deutschai.modules.writing.catalog import catalog
    from deutschai.modules.writing.service import WritingService, variables_for
    from deutschai.platform.config import get_settings

    settings = get_settings()
    gateway = AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    cat = catalog()
    service = WritingService(None, gateway, None, cat=cat)  # type: ignore[arg-type]
    results: dict[str, list[dict[str, int]]] = {}
    try:
        for script_id, task_id, text in scripts:
            task = cat.tasks[task_id]
            rubric = cat.rubric(task.rubric)
            variables = variables_for(task, rubric, text, "en", [])
            for _ in range(repeats):
                evaluation, _ = await service.evaluate_checked(rubric, variables)
                scored = assess.check(rubric, evaluation)
                results.setdefault(script_id, []).append({c.id: c.score for c in scored})
    finally:
        await gateway.aclose()
    return results


async def run_sanity(repeats: int) -> SanityResult:
    from deutschai.modules.writing.catalog import catalog

    data = load_sanity()
    rubric = catalog().rubric(catalog().tasks[data.task_id].rubric)
    gate = rubric.spec.task_gate
    scores = await _scores([(s.id, data.task_id, s.text) for s in data.scripts], repeats)
    # Totals as learners see them, with the rubric's task gate applied.
    totals = {
        k: [0 if gate and r.get(gate) == 0 else sum(r.values()) for r in runs]
        for k, runs in scores.items()
    }
    return judge(data, totals, rubric.max_points)


async def run_agreement(ratings: "RatingSet") -> dict[str, Any]:
    from deutschai.modules.writing.catalog import catalog

    cat = catalog()
    scored = await _scores([(r.script_id, r.task_id, r.text) for r in ratings.ratings], 1)
    pairs: dict[str, tuple[list[int], list[int], int]] = {}
    for rating in ratings.ratings:
        rubric = cat.rubric(cat.tasks[rating.task_id].rubric)
        ai = scored[rating.script_id][0]
        for criterion in rubric.spec.criteria:
            key = f"{rubric.key}:{criterion.id}"
            human_scores, ai_scores, _ = pairs.setdefault(key, ([], [], criterion.max))
            human_scores.append(rating.scores[criterion.id])
            ai_scores.append(ai[criterion.id])
    return agreement_report(pairs)


def render_sanity(result: SanityResult) -> str:
    lines = ["Writing evaluation sanity check (plausibility and stability, not accuracy)", ""]
    for script, totals in result.totals.items():
        lines.append(f"  {script:<10} {', '.join(str(t) for t in totals)} of {result.max_points}")
    lines.append("")
    for hi, lo, ok in result.order_ok:
        lines.append(f"  {hi} above {lo}: {'yes' if ok else 'NO'}")
    lines.append(f"  Largest difference between repeats: {result.largest_spread} points")
    lines.append(f"\n{'PASSED' if result.passed else 'FAILED'}")
    return "\n".join(lines)


# --- agreement with examiners ------------------------------------------------------------------


class Rating(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    script_id: str
    task_id: str
    text: str
    rater: str  # a pseudonym of the certified examiner
    scores: dict[str, int]  # criterion id -> score


class RatingSet(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    version: int
    note: str
    ratings: list[Rating]


def load_ratings(path: Path = DATA / "writing_ratings_v1.yaml") -> RatingSet:
    return RatingSet.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))


def agreement_report(pairs: dict[str, tuple[list[int], list[int], int]]) -> dict[str, Any]:
    """Per criterion: (examiner scores, AI scores, the criterion's maximum)."""
    return {
        criterion: {
            "scripts": len(human),
            "exact": round(exact_agreement(human, ai), 3),
            "adjacent": round(adjacent_agreement(human, ai), 3),
            "mean_absolute_error": round(mean_absolute_error(human, ai), 3),
            "quadratic_weighted_kappa": round(quadratic_weighted_kappa(human, ai, top), 3),
        }
        for criterion, (human, ai, top) in pairs.items()
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("check", choices=["sanity", "agreement"])
    parser.add_argument("--repeats", type=int, default=2)
    args = parser.parse_args()
    if args.check == "agreement":
        ratings = load_ratings()
        if not ratings.ratings:
            print(
                "No examiner ratings yet (data/writing_ratings_v1.yaml is empty), so agreement "
                "with examiners cannot be measured. No claim about scoring accuracy can be made."
            )
            return 0
        report = asyncio.run(run_agreement(ratings))
        print(yaml.safe_dump(report, sort_keys=False, allow_unicode=True))
        return 0
    result = asyncio.run(run_sanity(args.repeats))
    print(render_sanity(result))
    return 0 if result.passed else 1


if __name__ == "__main__":
    sys.exit(main())
