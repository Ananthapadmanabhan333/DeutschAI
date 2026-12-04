"""Runs the tutor's correction task against the learner-error benchmark and scores it.

    uv run --env-file .env python -m deutschai.evals.corrections [--route N|--model P:M] [--json F]

Each item is sent through the AI gateway exactly as the tutor sends it (task tutor.correct,
the item's CEFR level, English explanations). It costs a few cents per run. Without --route,
the task's first usable route answers; with --route N, only route N; with --model
provider:model, a priced model that is not routed yet (to compare candidates).

What is measured, per docs/TUTOR.md:

- valid output: the answer matched the Correction schema (after at most one repair);
- error detection: wrong sentences reported as wrong (recall);
- false alarms: correct sentences reported as wrong;
- exact corrections: for wrong sentences, the corrected text equals an accepted version
  (ignoring spacing only, so capitalisation and punctuation count);
- error category: at least one reported error has one of the item's categories;
- answers that needed a retry or a repair attempt;
- latency and estimated cost per item.

The items are not yet reviewed by a qualified teacher, so results describe these items only.
"""

import argparse
import asyncio
import json
import statistics
import sys
from dataclasses import asdict, dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

from deutschai.modules.ai.outputs import Correction
from deutschai.platform.types import CefrLevel

DATA = Path(__file__).parent / "data" / "tutor_corrections_v1.yaml"
Category = Literal[
    "gender",
    "case",
    "adjective_ending",
    "verb_position",
    "conjugation",
    "preposition",
    "spelling",
    "vocabulary",
    "other",
]


class Item(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    id: str
    level: CefrLevel
    text: str
    correct: bool
    accepted: list[str]
    categories: list[Category]
    note: str


class Benchmark(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    version: int
    reviewed_by: str | None
    items: list[Item] = Field(min_length=1)


def load(path: Path = DATA) -> Benchmark:
    benchmark = Benchmark.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
    ids = [i.id for i in benchmark.items]
    if len(set(ids)) != len(ids):
        raise ValueError("item ids must be unique")
    for item in benchmark.items:
        if item.correct and (item.accepted or item.categories):
            raise ValueError(f"{item.id}: a correct item has no corrections or categories")
        if not item.correct and not (item.accepted and item.categories):
            raise ValueError(f"{item.id}: a wrong item needs accepted versions and categories")
    return benchmark


def normalise(text: str) -> str:
    return " ".join(text.replace("\N{RIGHT SINGLE QUOTATION MARK}", "'").split())


@dataclass
class Outcome:
    """What happened for one item. ``output`` is None if no valid answer came back."""

    item_id: str
    output: Correction | None
    latency_ms: int = 0
    cost_usd: Decimal = Decimal(0)
    model: str | None = None
    error: str | None = None
    attempts: int = 1  # provider calls, including retries and repairs


@dataclass
class ItemScore:
    item_id: str
    valid: bool
    flagged_wrong: bool | None
    exact: bool | None  # wrong items only
    category_hit: bool | None  # wrong items that were flagged
    corrected: str | None
    categories: list[str]
    error: str | None


@dataclass
class Report:
    benchmark_version: int
    reviewed: bool
    items: int
    wrong_items: int
    correct_items: int
    valid_output_rate: float
    detection_recall: float  # wrong items reported as wrong
    false_alarm_rate: float  # correct items reported as wrong
    exact_correction_rate: float  # wrong items corrected exactly as accepted
    category_hit_rate: float  # flagged wrong items with a matching category
    extra_attempts: int  # answers that needed more than one provider call
    latency_p50_ms: int
    latency_p95_ms: int
    total_cost_usd: str
    mean_cost_usd: str
    models: list[str]
    scores: list[ItemScore] = field(default_factory=list)


def _rate(hits: int, total: int) -> float:
    return round(hits / total, 3) if total else 0.0


def score(benchmark: Benchmark, outcomes: list[Outcome]) -> Report:
    by_id = {o.item_id: o for o in outcomes}
    scores: list[ItemScore] = []
    for item in benchmark.items:
        outcome = by_id.get(item.id, Outcome(item.id, None, error="not run"))
        output = outcome.output
        if output is None:
            scores.append(ItemScore(item.id, False, None, None, None, None, [], outcome.error))
            continue
        flagged = not output.is_correct
        found: list[str] = sorted({e.category for e in output.errors})
        exact = (
            None
            if item.correct
            else normalise(output.corrected) in {normalise(a) for a in item.accepted}
        )
        category_hit = (
            bool(set(found) & set(item.categories)) if not item.correct and flagged else None
        )
        scores.append(
            ItemScore(item.id, True, flagged, exact, category_hit, output.corrected, found, None)
        )

    wrong = [s for s, i in zip(scores, benchmark.items, strict=True) if not i.correct]
    right = [s for s, i in zip(scores, benchmark.items, strict=True) if i.correct]
    flagged_wrong = [s for s in wrong if s.flagged_wrong]
    latencies = sorted(o.latency_ms for o in outcomes if o.output is not None) or [0]
    total_cost = sum((o.cost_usd for o in outcomes), Decimal(0))
    return Report(
        benchmark_version=benchmark.version,
        reviewed=benchmark.reviewed_by is not None,
        items=len(scores),
        wrong_items=len(wrong),
        correct_items=len(right),
        valid_output_rate=_rate(sum(s.valid for s in scores), len(scores)),
        detection_recall=_rate(len(flagged_wrong), len(wrong)),
        false_alarm_rate=_rate(sum(bool(s.flagged_wrong) for s in right), len(right)),
        exact_correction_rate=_rate(sum(bool(s.exact) for s in wrong), len(wrong)),
        category_hit_rate=_rate(
            sum(bool(s.category_hit) for s in flagged_wrong), len(flagged_wrong)
        ),
        extra_attempts=sum(o.attempts > 1 for o in outcomes if o.output is not None),
        latency_p50_ms=int(statistics.median(latencies)),
        latency_p95_ms=latencies[min(len(latencies) - 1, int(0.95 * len(latencies)))],
        total_cost_usd=f"{total_cost:.6f}",
        mean_cost_usd=f"{total_cost / max(len(outcomes), 1):.6f}",
        models=sorted({o.model for o in outcomes if o.model}),
        scores=scores,
    )


def render(report: Report) -> str:
    lines = [
        f"Tutor correction benchmark v{report.benchmark_version} "
        f"({'reviewed' if report.reviewed else 'NOT yet reviewed by a teacher'})",
        f"Model(s): {', '.join(report.models) or 'none answered'}",
        f"Items: {report.items} ({report.wrong_items} with errors, {report.correct_items} correct)",
        "",
        f"Valid structured output   {report.valid_output_rate:.1%}",
        f"Errors detected           {report.detection_recall:.1%}",
        f"False alarms              {report.false_alarm_rate:.1%}",
        f"Exact corrections         {report.exact_correction_rate:.1%}",
        f"Matching error category   {report.category_hit_rate:.1%}",
        f"Needed a retry or repair  {report.extra_attempts} of {report.items}",
        f"Latency p50 / p95         {report.latency_p50_ms} / {report.latency_p95_ms} ms",
        f"Estimated cost            ${report.total_cost_usd} (${report.mean_cost_usd} per item)",
        "",
    ]
    misses = [
        s
        for s in report.scores
        if not s.valid or s.exact is False or (s.flagged_wrong and s.exact is None)
    ]
    if misses:
        lines.append("Items to look at:")
        for s in misses:
            what = s.error or (
                "false alarm" if s.exact is None else f"corrected to {s.corrected!r}"
            )
            lines.append(f"  {s.item_id}: {what} {s.categories or ''}".rstrip())
    return "\n".join(lines)


async def run(
    route: int | None, model: str | None = None, concurrency: int = 4
) -> tuple[Benchmark, list[Outcome]]:
    # Imported here so scoring and its tests need no settings or provider SDKs.
    from deutschai.modules.ai import build_providers
    from deutschai.modules.ai.catalog import Catalog
    from deutschai.modules.ai.gateway import AIGateway, CallContext
    from deutschai.modules.ai.ledger import MemoryLedger
    from deutschai.modules.ai.limits import MemoryLimits
    from deutschai.modules.ai.prompts import PromptRegistry
    from deutschai.modules.ai.types import Provider
    from deutschai.platform.config import get_settings
    from deutschai.platform.errors import AppError

    benchmark = load()
    settings = get_settings()
    catalog = Catalog.load()
    if model:
        # One route to a priced candidate, with the task's thinking level if it accepts it.
        provider, name = model.split(":", 1)
        info = catalog.model(Provider(provider), name)
        task = catalog.task("tutor.correct")
        first = task.routes[0]
        reasoning = first.reasoning
        if info.reasoning_levels is not None and reasoning not in info.reasoning_levels:
            reasoning = None
        candidate = first.model_copy(
            update={"provider": info.provider, "model": name, "reasoning": reasoning}
        )
        tasks = [
            t.model_copy(update={"routes": (candidate,)}) if t.name == task.name else t
            for t in catalog.tasks.values()
        ]
        catalog = Catalog(list(catalog.models.values()), tasks)
        route = 0
    gateway = AIGateway(
        settings=settings,
        catalog=catalog,
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    gate = asyncio.Semaphore(concurrency)

    async def one(item: Item) -> Outcome:
        async with gate:
            try:
                result = await gateway.run(
                    "tutor.correct",
                    {"level": item.level.value, "language": "English", "text": item.text},
                    CallContext(feature="eval.tutor_corrections"),
                    only_route=route,
                )
            except AppError as exc:
                return Outcome(item.id, None, error=exc.code)
            output = result.output if isinstance(result.output, Correction) else None
            return Outcome(
                item.id,
                output,
                result.latency_ms,
                result.estimated_cost_usd,
                result.model,
                attempts=result.attempts,
            )

    try:
        outcomes = await asyncio.gather(*(one(i) for i in benchmark.items))
    finally:
        await gateway.aclose()
    return benchmark, list(outcomes)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    choice = parser.add_mutually_exclusive_group()
    choice.add_argument("--route", type=int, help="use only this route of tutor.correct")
    choice.add_argument("--model", help="measure a priced model, as provider:model")
    parser.add_argument("--json", type=Path, help="also write the full report as JSON")
    args = parser.parse_args()
    benchmark, outcomes = asyncio.run(run(args.route, args.model))
    report = score(benchmark, outcomes)
    print(render(report))
    if args.json:
        args.json.write_text(json.dumps(asdict(report), indent=2, default=str), encoding="utf-8")
    return 0 if report.valid_output_rate > 0 else 1


if __name__ == "__main__":
    sys.exit(main())
