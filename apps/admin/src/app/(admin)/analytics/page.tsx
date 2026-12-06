"use client";

import { formatDate } from "@deutschai/domain";
import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { CircleCheckIcon, CircleMinusIcon, StarIcon } from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import {
  type Dashboard,
  type MetricDefinition,
  type MetricValue,
  formatTarget,
  formatValue,
  useDashboard,
  useMetricDefinitions,
} from "@/lib/analytics-api";

const PERIODS = [7, 30, 90] as const;
const GROUPS: { key: MetricDefinition["group"]; title: string; note: string }[] = [
  { key: "leading", title: "Leading indicators", note: "Review weekly from launch." },
  { key: "lagging", title: "Lagging indicators", note: "Review monthly." },
  { key: "health", title: "Activity", note: "Context for the indicators above." },
];

/**
 * The launch KPIs against the PRD's section 18 targets, the activation funnel, retention
 * cohorts, feature use and opt-in product events (PRD ANL-FR-07; docs/ANALYTICS.md).
 * Aggregates only; figures from too few learners are hidden. Each load is audited.
 */
export default function AnalyticsPage() {
  const [days, setDays] = useState<number>(30);
  const board = useDashboard(days);
  const definitions = useMetricDefinitions();
  return (
    <>
      <PageHeader
        title="Analytics"
        description="Learners only, India time. Targets are the PRD's hypotheses until Phase 0 re-bases them. Opening this page is recorded in the audit log."
      />
      <div role="group" aria-label="Period" className="mb-6 flex flex-wrap gap-2">
        {PERIODS.map((d) => (
          <Button
            key={d}
            size="sm"
            variant={days === d ? "default" : "outline"}
            aria-pressed={days === d}
            onClick={() => setDays(d)}
          >
            Last {d} days
          </Button>
        ))}
      </div>
      {board.isPending || definitions.isPending ? (
        <Skeleton className="h-96" />
      ) : board.isError || definitions.isError ? (
        <ErrorState
          error={board.error ?? definitions.error}
          onRetry={() => {
            void board.refetch();
            void definitions.refetch();
          }}
        />
      ) : (
        <Boards board={board.data} definitions={definitions.data} />
      )}
    </>
  );
}

function Boards({ board, definitions }: { board: Dashboard; definitions: MetricDefinition[] }) {
  const values = new Map(board.metrics.map((m) => [m.key, m]));
  return (
    <div className="space-y-10">
      <p className="text-sm text-muted-foreground">
        {formatDate(board.period_start)} to {formatDate(board.period_end)}. Figures resting on fewer
        than {board.min_group} learners are hidden.
      </p>
      {GROUPS.map((group) => (
        <section key={group.key} aria-labelledby={`group-${group.key}`} className="space-y-3">
          <div>
            <h2 id={`group-${group.key}`} className="text-lg font-semibold">
              {group.title}
            </h2>
            <p className="text-sm text-muted-foreground">{group.note}</p>
          </div>
          <MetricTable
            rows={definitions
              .filter((d) => d.group === group.key)
              .map((d) => ({ d, v: values.get(d.key) }))}
          />
        </section>
      ))}
      <div className="grid gap-8 xl:grid-cols-2">
        <Bars
          id="funnel"
          title="Funnel: learners who signed up in the period"
          rows={board.funnel.map((s) => ({ label: s.label, value: s.learners ?? null }))}
        />
        <Bars
          id="features"
          title="Learners using each area"
          rows={board.features.map((f) => ({ label: f.feature, value: f.learners ?? null }))}
        />
      </div>
      <Cohorts board={board} />
      <BetaCohorts board={board} />
      <Events board={board} />
    </div>
  );
}

function Meets({ value }: { value: MetricValue }) {
  if (value.meets === "stretch")
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <StarIcon className="size-4 text-success" aria-hidden /> Stretch met
      </span>
    );
  if (value.meets === "success")
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <CircleCheckIcon className="size-4 text-success" aria-hidden /> Target met
      </span>
    );
  if (value.meets === "below")
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <CircleMinusIcon className="size-4 text-warning" aria-hidden /> Below target
      </span>
    );
  return null;
}

const STATUS_TEXT: Record<MetricValue["status"], string> = {
  ok: "",
  no_data: "No data yet",
  too_few: "Hidden: too few learners",
  outside: "Not from product data",
};

function MetricTable({ rows }: { rows: { d: MetricDefinition; v: MetricValue | undefined }[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-left text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="px-4 py-2 font-medium">
              Metric
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Value
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Target (stretch)
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Against target
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ d, v }) => (
            <tr key={d.key} className="border-b last:border-0 align-top">
              <th scope="row" className="max-w-md px-4 py-3 text-left font-normal">
                <details>
                  <summary className="cursor-pointer font-medium">{d.name}</summary>
                  <p className="mt-1 text-muted-foreground">{d.definition}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Source: {d.source}</p>
                </details>
              </th>
              <td className="px-4 py-3 tabular-nums">
                {v && v.value !== null && v.value !== undefined ? (
                  <>
                    <span className="font-semibold">{formatValue(d.unit, v.value)}</span>
                    {v.denominator !== null &&
                      v.denominator !== undefined &&
                      v.numerator !== null &&
                      v.numerator !== undefined &&
                      d.unit === "percent" && (
                        <span className="block text-xs text-muted-foreground">
                          {v.numerator} of {v.denominator}
                        </span>
                      )}
                  </>
                ) : (
                  <span className="text-muted-foreground">{v ? STATUS_TEXT[v.status] : "–"}</span>
                )}
                {v?.note && <span className="block text-xs text-muted-foreground">{v.note}</span>}
              </td>
              <td className="px-4 py-3 tabular-nums text-muted-foreground">
                {formatTarget(d, d.success)}
                {d.stretch !== null &&
                  d.stretch !== undefined &&
                  ` (${formatTarget(d, d.stretch)})`}
              </td>
              <td className="px-4 py-3">{v && <Meets value={v} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One series of counts: horizontal bars in one hue, each labelled with its number. */
function Bars({
  id,
  title,
  rows,
}: {
  id: string;
  title: string;
  rows: { label: string; value: number | null }[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <ul className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
        {rows.map((r) => (
          <li
            key={r.label}
            className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm"
            title={`${r.label}: ${r.value ?? "hidden"}`}
          >
            <span className="truncate">{r.label}</span>
            <span className="h-5 rounded-r bg-muted/40" aria-hidden>
              {r.value !== null && (
                <span
                  className="block h-5 rounded-r bg-primary"
                  style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }}
                />
              )}
            </span>
            <span className="text-right tabular-nums">
              {r.value === null ? <span className="text-muted-foreground">hidden</span> : r.value}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A retention cell: the number printed, its background a tint of one hue by size. */
function Cell({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined)
    return <td className="px-4 py-2 text-center text-muted-foreground">–</td>;
  const tint = Math.round(Math.min(100, value) * 0.35);
  return (
    <td
      className="px-4 py-2 text-center tabular-nums"
      style={{ backgroundColor: `color-mix(in oklab, var(--primary) ${tint}%, transparent)` }}
    >
      {value}%
    </td>
  );
}

function BetaCohorts({ board }: { board: Dashboard }) {
  if (board.beta.length === 0) return null;
  const columns = [
    "Joined",
    "Onboarded",
    "Active, last 7 days",
    "Speaking or writing, last 7 days",
  ];
  return (
    <section aria-labelledby="beta" className="space-y-3">
      <div>
        <h2 id="beta" className="text-lg font-semibold">
          Closed beta by invite cohort
        </h2>
        <p className="text-sm text-muted-foreground">
          Learners who joined with each cohort&apos;s invite codes, all time. Cohorts smaller than{" "}
          {board.min_group} learners are hidden.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Cohort
              </th>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-4 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.beta.map((row) => (
              <tr key={row.cohort} className="border-b last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-mono text-xs font-normal">
                  {row.cohort}
                </th>
                {[row.joined, row.onboarded, row.active_7d, row.producing_7d].map((n, i) => (
                  <td key={columns[i]} className="px-4 py-2 text-center tabular-nums">
                    {n ?? "hidden"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Cohorts({ board }: { board: Dashboard }) {
  return (
    <section aria-labelledby="cohorts" className="space-y-3">
      <div>
        <h2 id="cohorts" className="text-lg font-semibold">
          Retention by sign-up week
        </h2>
        <p className="text-sm text-muted-foreground">
          Share of each week&apos;s new learners active exactly 1, 7 and 30 days after signing up. A
          dash: not reached yet, or too few learners.
        </p>
      </div>
      {board.cohorts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sign-ups in the last 8 weeks.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="px-4 py-2 text-left font-medium">
                  Week of
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Learners
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Day 1
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Day 7
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Day 30
                </th>
              </tr>
            </thead>
            <tbody>
              {board.cohorts.map((c) => (
                <tr key={c.week_start} className="border-b last:border-0">
                  <th scope="row" className="px-4 py-2 text-left font-normal">
                    {formatDate(c.week_start)}
                  </th>
                  <td className="px-4 py-2 text-center tabular-nums">{c.learners ?? "hidden"}</td>
                  <Cell value={c.d1} />
                  <Cell value={c.d7} />
                  <Cell value={c.d30} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Events({ board }: { board: Dashboard }) {
  return (
    <section aria-labelledby="events" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="events" className="text-lg font-semibold">
          Product events
        </h2>
        <Badge variant="outline">Opted-in learners only</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        Allowed: {board.consent.granted ?? "hidden"} learners. Declined:{" "}
        {board.consent.declined ?? "hidden"}. Funnels from these events cover only learners who
        allowed them.
      </p>
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Event
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Events
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Learners
              </th>
            </tr>
          </thead>
          <tbody>
            {board.events.map((e) => (
              <tr key={e.name} className="border-b last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-mono text-xs font-normal">
                  {e.name}
                </th>
                <td className="px-4 py-2 text-right tabular-nums">{e.events ?? "hidden"}</td>
                <td className="px-4 py-2 text-right tabular-nums">{e.learners ?? "hidden"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
