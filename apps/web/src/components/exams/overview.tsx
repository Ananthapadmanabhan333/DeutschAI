"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Spinner } from "@deutschai/ui/spinner";
import { ArrowDownRightIcon, ArrowUpRightIcon, ExternalLinkIcon, MinusIcon } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  type ExamBlueprint,
  type ExamPaper,
  type ExamPlan,
  type ExamReadiness,
  useSetExamPlan,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import {
  LABEL_NAMES,
  SKILL_NAMES,
  STATUS_LABELS,
  STATUS_STYLES,
  TASK_NAMES,
  phaseText,
  points,
} from "./labels";

/** The exam the learner prepares for: format, date and (for a re-sit) the modules to focus on. */
export function PlanCard({ plan, blueprints }: { plan: ExamPlan; blueprints: ExamBlueprint[] }) {
  const save = useSetExamPlan();
  const [format, setFormat] = useState(plan.blueprint_id ?? plan.suggested_blueprint_id ?? "");
  const [date, setDate] = useState(plan.exam_date ?? "");
  const [focus, setFocus] = useState<string[]>(plan.focus_modules);
  const chosen = blueprints.find((b) => b.id === format);
  const phase = phaseText(plan);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!format) return;
    save.mutate(
      { blueprint_id: format, exam_date: date || null, focus_modules: focus },
      {
        onSuccess: () => toast.success("Exam plan saved"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      aria-labelledby="plan-heading"
      className="space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="plan-heading" className="text-lg font-semibold">
          {plan.blueprint_id
            ? `Preparing for ${plan.short_name}`
            : "Which exam are you preparing for?"}
        </h2>
        {phase && <p className="text-sm">{phase}</p>}
        {!plan.blueprint_id && plan.suggested_blueprint_id && (
          <p className="text-sm text-muted-foreground">Suggested from your profile.</p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="exam-format">Exam format</Label>
          <Select
            value={format}
            onValueChange={(v) => {
              setFormat(v);
              setFocus([]);
            }}
          >
            <SelectTrigger id="exam-format" className="w-full min-w-0 [&>span]:truncate">
              <SelectValue placeholder="Choose an exam" />
            </SelectTrigger>
            <SelectContent>
              {blueprints.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.short_name}: {b.exam_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="exam-date">Exam date (optional)</Label>
          <Input
            id="exam-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>
      {chosen && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Modules to focus on</legend>
          <p className="text-sm text-muted-foreground">
            Leave all unticked to prepare for the whole exam. After a re-sit result, tick only the
            modules you still need.
            {!chosen.modular && ` ${chosen.short_name} is taken as a whole, not module by module.`}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {chosen.modules.map((m) => (
              <div key={m.key} className="flex items-center gap-2">
                <Checkbox
                  id={`focus-${m.key}`}
                  checked={focus.includes(m.key)}
                  onCheckedChange={(v) =>
                    setFocus((f) => (v === true ? [...f, m.key] : f.filter((k) => k !== m.key)))
                  }
                />
                <Label htmlFor={`focus-${m.key}`} className="font-normal">
                  {m.title}
                </Label>
              </div>
            ))}
          </div>
        </fieldset>
      )}
      <Button type="submit" disabled={!format || save.isPending}>
        {save.isPending && <Spinner label="Saving" />}
        Save my exam plan
      </Button>
    </form>
  );
}

function Trend({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return null;
  const Icon = value > 0 ? ArrowUpRightIcon : value < 0 ? ArrowDownRightIcon : MinusIcon;
  return (
    <span className="inline-flex items-center gap-0.5 text-sm text-muted-foreground">
      <Icon className="size-3.5" aria-hidden />
      {value > 0 ? `+${value}` : value} since the mock before
    </span>
  );
}

/** Readiness per exam module (PRD EXM-FR-06), every status labelled as a practice estimate. */
export function ReadinessPanel({ readiness }: { readiness: ExamReadiness }) {
  if (readiness.modules.length === 0) return null;
  return (
    <section aria-labelledby="readiness-heading" className="space-y-3">
      <div className="space-y-1">
        <h2 id="readiness-heading" className="text-2xl font-semibold">
          Readiness
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          From your timed mocks (a paper counts the first time you take it). Practice-ready means
          your last mock was at least 10 points above the pass mark, and the one before passed.
        </p>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {readiness.modules.map((m) => (
          <li key={m.key} className="space-y-3 rounded-2xl border bg-card p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{m.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {LABEL_NAMES[m.label]}
                  {m.band_percent ? `, ±${m.band_percent} points` : ""} · pass mark{" "}
                  {m.target_percent}%
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  STATUS_STYLES[m.status],
                )}
              >
                {STATUS_LABELS[m.status]}
              </span>
            </div>
            {m.latest_percent !== null && m.latest_percent !== undefined ? (
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-2xl font-semibold tabular-nums">{m.latest_percent}%</span>
                <span className="text-sm text-muted-foreground">
                  last mock, {m.mocks.length} counted
                </span>
                <Trend value={m.trend} />
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Take a timed mock to see where you stand.
              </p>
            )}
            {m.gaps.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-medium">What holds you back</p>
                <ul className="space-y-1 text-sm">
                  {m.gaps.map((g) => (
                    <li
                      key={g.part_key}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        {g.title}: {g.percent}%
                      </span>
                      {g.practice && (
                        <Link
                          href={`/exams/papers/${g.practice.paper_id}#practice-${g.module_key}-${g.part_key}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          Practise {g.title}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PapersList({
  papers,
  blueprint,
}: {
  papers: ExamPaper[];
  blueprint: ExamBlueprint;
}) {
  return (
    <section aria-labelledby="papers-heading" className="space-y-3">
      <h2 id="papers-heading" className="text-2xl font-semibold">
        {blueprint.short_name} practice papers
      </h2>
      {papers.length === 0 ? (
        <div className="max-w-prose space-y-2 rounded-lg border border-dashed p-4 text-sm">
          <p>
            There is no {blueprint.short_name} practice paper yet. Until there is, practise its
            parts with exam-style tasks:
          </p>
          <p className="flex flex-wrap gap-4">
            <Link href="/writing" className="text-primary underline-offset-4 hover:underline">
              {blueprint.level} writing tasks
            </Link>
            <Link href="/speaking" className="text-primary underline-offset-4 hover:underline">
              Speaking tasks
            </Link>
            <Link href="/listening" className="text-primary underline-offset-4 hover:underline">
              Listening lessons
            </Link>
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {papers.map((p) => (
            <li key={p.id}>
              <Link
                href={`/exams/papers/${p.id}`}
                className="flex h-full flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card hover:border-primary/50"
              >
                <span className="font-semibold">{p.title}</span>
                <span className="text-sm text-muted-foreground">
                  {blueprint.total_minutes} minutes in {blueprint.blocks.length} timed parts
                  {p.synthetic_voices ? " · listening read by computer voices" : ""}
                </span>
                <span className="text-sm">
                  {p.mocks_taken === 0
                    ? "Not taken as a mock yet"
                    : `Taken as a mock ${p.mocks_taken} time${p.mocks_taken === 1 ? "" : "s"}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The format: timed parts, modules, parts and pass rules, and what is still unverified. */
export function FormatDetails({ blueprint }: { blueprint: ExamBlueprint }) {
  return (
    <details className="group rounded-2xl border bg-card p-5 shadow-card">
      <summary className="cursor-pointer font-semibold">
        The {blueprint.short_name} format ({blueprint.total_minutes} minutes)
      </summary>
      <div className="mt-4 space-y-5 text-sm">
        {blueprint.blocks.map((block) => (
          <div key={block.key} className="space-y-2">
            <h3 className="font-semibold">
              {block.title} · {block.minutes} minutes
            </h3>
            {blueprint.modules
              .filter((m) => block.modules.includes(m.key))
              .map((m) => (
                <div key={m.key} className="space-y-1">
                  {block.modules.length > 1 && (
                    <p className="font-medium">
                      {m.title} ({SKILL_NAMES[m.skill] ?? m.skill})
                    </p>
                  )}
                  <ul className="space-y-1 pl-4">
                    {m.parts.map((p) => (
                      <li key={p.key} className="list-disc">
                        <span className="font-medium">{p.title}:</span> {p.description}{" "}
                        <span className="text-muted-foreground">
                          (
                          {p.task === "writing" || p.task === "speaking"
                            ? TASK_NAMES[p.task]
                            : `${p.items} items`}
                          , {points(p.max_points)} points
                          {p.plays ? `, played ${p.plays === 1 ? "once" : `${p.plays} times`}` : ""}
                          )
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        ))}
        <div className="space-y-1">
          <h3 className="font-semibold">Pass rules</h3>
          <ul className="space-y-1 pl-4">
            {blueprint.pass_rules.map((r) => (
              <li key={r.title} className="list-disc">
                {r.title}: at least {r.min_percent}%
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-1 rounded-md bg-muted/40 p-3">
          <h3 className="font-semibold">How sure we are of this format</h3>
          <p>
            Checked on {blueprint.verification.checked_on} against the certifier&apos;s public page.
            {blueprint.verification.signed_off
              ? ""
              : " Not yet signed off by a curriculum lead against the official model test."}
          </p>
          <p className="text-muted-foreground">Still to confirm:</p>
          <ul className="space-y-1 pl-4 text-muted-foreground">
            {blueprint.verification.to_confirm.map((t) => (
              <li key={t} className="list-disc">
                {t}
              </li>
            ))}
          </ul>
          <a
            href={blueprint.official_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
          >
            The official exam page
            <ExternalLinkIcon className="size-3.5" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </details>
  );
}
