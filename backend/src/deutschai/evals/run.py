"""Runs the AI benchmark suites against one or more models (docs/AI_BENCHMARK.md).

    uv run --env-file .env python -m deutschai.evals.run [--suite NAME ...]
        [--model provider:model ...] [--out DIR] [--baseline RUN.json]

Without --model, each task uses its configured first route. With several --model options,
every task is run on each model in turn and the report compares them. Costs some cents per
model. Writes, into --out (default: evals-output/):

- run-<model>.json: the run record (prompt versions, suite versions, every answer and check);
- report.md: the comparison table and every failed check;
- review-<model>.csv: answers for teachers to rate (explanation quality is judged by people,
  never by another AI).

With --baseline, exits with status 1 if any measure dropped by more than 5 points or a case
that passed in the baseline fails now (the regression gate).
"""

import argparse
import asyncio
import csv
import json
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from deutschai.evals import framework as fw
from deutschai.evals.corrections import load as load_corrections

DEFAULT_OUT = Path("evals-output")


def correction_suite() -> fw.Suite:
    """The learner-error benchmark (tutor_corrections_v1.yaml) as a suite."""
    data = load_corrections()
    return fw.Suite(
        suite="corrections",
        version=data.version,
        task="tutor.correct",
        reviewed_by=data.reviewed_by,
        description="Common learner errors A1-B1 and correct sentences that must stay unchanged.",
        cases=[
            fw.Case(
                id=f"corr_{item.id}",
                level=item.level.value,
                variables={"text": item.text},
                tags=["correct_sentence" if item.correct else "learner_error"],
                checks=[
                    fw.Check(
                        type="correction",
                        measure="grammar_correctness",
                        correct=item.correct,
                        accepted=item.accepted,
                        categories=list(item.categories),
                        note=item.note,
                    )
                ],
            )
            for item in data.items
        ],
    )


def all_suites(names: list[str] | None) -> list[fw.Suite]:
    suites = [correction_suite(), *fw.load_suites()]
    if names:
        unknown = set(names) - {s.suite for s in suites}
        if unknown:
            raise SystemExit(f"unknown suites: {sorted(unknown)}")
        suites = [s for s in suites if s.suite in names]
    return suites


def variables_for(suite: fw.Suite, case: fw.Case) -> dict[str, str]:
    from deutschai.modules.tutor.scenarios import scenarios

    values = {"level": case.level or suite.defaults.get("level", "A1"), "language": "English"}
    values.update(suite.defaults)
    if case.level:
        values["level"] = case.level
    if case.scenario:
        s = scenarios()[case.scenario]
        values.update(
            scenario=s.summary.strip(),
            tutor_role=s.tutor_role,
            learner_role=s.learner_role,
            goals="; ".join(s.goals),
            opening=s.opening,
        )
        values.pop("language", None)
    values.update(case.variables)
    return values


def gateway_for(model: str | None, tasks: set[str]) -> Any:
    """A gateway whose tasks use only ``model`` (provider:model), or their routes as configured."""
    from deutschai.modules.ai import build_providers
    from deutschai.modules.ai.catalog import Catalog
    from deutschai.modules.ai.gateway import AIGateway
    from deutschai.modules.ai.ledger import MemoryLedger
    from deutschai.modules.ai.limits import MemoryLimits
    from deutschai.modules.ai.prompts import PromptRegistry
    from deutschai.modules.ai.types import Provider
    from deutschai.platform.config import get_settings

    settings = get_settings()
    catalog = Catalog.load()
    if model:
        provider, name = model.split(":", 1)
        info = catalog.model(Provider(provider), name)
        replaced = []
        for task in catalog.tasks.values():
            if task.name in tasks:
                first = task.routes[0]
                levels = info.reasoning_levels
                reasoning = first.reasoning
                if levels is not None and reasoning not in levels:
                    reasoning = levels[0]
                route = first.model_copy(
                    update={"provider": info.provider, "model": name, "reasoning": reasoning}
                )
                task = task.model_copy(update={"routes": (route,)})
            replaced.append(task)
        catalog = Catalog(list(catalog.models.values()), replaced)
    return AIGateway(
        settings=settings,
        catalog=catalog,
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )


async def run_case(gateway: Any, suite: fw.Suite, case: fw.Case, model: str) -> fw.CaseResult:
    from deutschai.modules.ai.gateway import CallContext, TaskResult
    from deutschai.modules.ai.types import Message
    from deutschai.platform.errors import AppError

    ctx = CallContext(feature=f"eval.{suite.suite}")
    variables = variables_for(suite, case)
    started = time.perf_counter()
    answer: Any = None
    try:
        task = gateway.catalog.task(suite.task)
        if task.stream:
            history = [Message(role, text) for role, text in case.history]
            parts: list[str] = []
            final: TaskResult | None = None
            async for item in gateway.stream(suite.task, variables, ctx, history=history):
                if isinstance(item, str):
                    parts.append(item)
                else:
                    final = item
            answer = {"text": "".join(parts)}
            result = final
            valid = bool(answer["text"].strip())
        else:
            result = await gateway.run(suite.task, variables, ctx)
            answer = result.output.model_dump(mode="json") if result.output else None
            valid = answer is not None
    except AppError as exc:
        return fw.CaseResult(
            case.id, suite.suite, suite.task, model, case.tags, False, exc.code, 0,
            int((time.perf_counter() - started) * 1000), 0.0,
        )  # fmt: skip
    if result is None:  # the gateway always ends a run or a stream with a result
        raise RuntimeError(f"{case.id}: no result")
    checks = [fw.apply(c, answer) for c in case.checks] if valid else []
    return fw.CaseResult(
        case_id=case.id,
        suite=suite.suite,
        task=suite.task,
        model=result.model,
        tags=case.tags,
        valid=valid,
        error=None,
        attempts=result.attempts,
        latency_ms=result.latency_ms,
        cost_usd=float(result.estimated_cost_usd),
        checks=checks,
        answer=answer,
    )


async def run_model(
    model: str | None, suites: list[fw.Suite], concurrency: int = 4
) -> list[fw.CaseResult]:
    gateway = gateway_for(model, {s.task for s in suites})
    gate = asyncio.Semaphore(concurrency)

    async def one(suite: fw.Suite, case: fw.Case) -> fw.CaseResult:
        async with gate:
            return await run_case(gateway, suite, case, model or "configured routes")

    try:
        return list(await asyncio.gather(*(one(s, c) for s in suites for c in s.cases)))
    finally:
        await gateway.aclose()


def run_record(model: str, suites: list[fw.Suite], results: list[fw.CaseResult]) -> dict[str, Any]:
    from deutschai.modules.ai.catalog import Catalog
    from deutschai.modules.ai.prompts import PromptRegistry

    catalog, prompts = Catalog.load(), PromptRegistry.load()
    used = {s.task for s in suites}
    return {
        "run_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "model": model,
        "suites": {
            s.suite: {"version": s.version, "reviewed": s.reviewed_by is not None} for s in suites
        },
        "prompts": {
            t: f"{catalog.task(t).prompt}#{prompt_hash(prompts, catalog.task(t))}"
            for t in sorted(used)
        },
        "summary": fw.summarise(results),
        "cases": [fw.case_dict(r) for r in results],
    }


def baseline_of(record: dict[str, Any]) -> dict[str, Any]:
    """What the regression gate compares: the summary and which cases passed."""
    return {
        "run_at": record["run_at"],
        "model": record["model"],
        "suites": record["suites"],
        "prompts": record["prompts"],
        "summary": record["summary"],
        "cases": [{"case_id": c["case_id"], "passed": c["passed"]} for c in record["cases"]],
    }


def prompt_hash(prompts: Any, task: Any) -> str:
    return str(prompts.get(task.prompt_id, task.prompt_version).hash)


def write_review_sheet(path: Path, results: list[fw.CaseResult]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(
            ["case", "task", "model", "answer", "accurate (1-5)", "clear (1-5)",
             "fits the level (1-5)", "comment"]
        )  # fmt: skip
        for r in results:
            if r.valid and r.task in {
                "tutor.explain_grammar",
                "tutor.explain_word",
                "tutor.converse",
            }:
                writer.writerow(
                    [
                        r.case_id,
                        r.task,
                        r.model,
                        json.dumps(r.answer, ensure_ascii=False)[:3000],
                        "",
                        "",
                        "",
                        "",
                    ]
                )


def failures(results: list[fw.CaseResult]) -> list[str]:
    lines = []
    for r in results:
        if not r.valid:
            lines.append(f"- `{r.case_id}` ({r.model}): no valid answer ({r.error})")
        for c in r.checks:
            if not c.passed:
                lines.append(f"- `{r.case_id}` ({r.model}), {c.measure}: {c.detail}")
    return lines


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--suite", action="append", help="run only these suites")
    parser.add_argument("--model", action="append", help="provider:model; repeat to compare")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--baseline", type=Path, help="a run record to check for regressions")
    parser.add_argument(
        "--save-baseline", type=Path, help="also save this run as a baseline (one model only)"
    )
    args = parser.parse_args()
    suites = all_suites(args.suite)
    args.out.mkdir(parents=True, exist_ok=True)
    summaries: dict[str, dict[str, Any]] = {}
    all_failures: list[str] = []
    exit_code = 0
    for model in args.model or [None]:
        results = asyncio.run(run_model(model, suites))
        name = model or "configured-routes"
        record = run_record(name, suites, results)
        slug = name.replace(":", "_").replace("/", "_")
        (args.out / f"run-{slug}.json").write_text(
            json.dumps(record, indent=2, ensure_ascii=False, default=str), encoding="utf-8"
        )
        write_review_sheet(args.out / f"review-{slug}.csv", results)
        summaries[name] = record["summary"]
        if args.save_baseline:
            args.save_baseline.write_text(
                json.dumps(baseline_of(record), indent=2, ensure_ascii=False), encoding="utf-8"
            )
        all_failures += failures(results)
        if args.baseline:
            baseline = json.loads(args.baseline.read_text(encoding="utf-8"))
            problems = fw.regressions(baseline, record)
            if problems:
                exit_code = 1
                print(f"REGRESSIONS for {name}:\n  " + "\n  ".join(problems))
    report = [
        "# AI benchmark run",
        "",
        f"Suites: {', '.join(f'{s.suite} v{s.version}' for s in suites)}. "
        f"{sum(len(s.cases) for s in suites)} cases per model.",
        "",
        fw.comparison_table(summaries),
        "",
        "## Failed checks",
        "",
        *(all_failures or ["None."]),
    ]
    (args.out / "report.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    print(fw.comparison_table(summaries))
    print(f"\n{len(all_failures)} failed checks; details in {args.out / 'report.md'}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
