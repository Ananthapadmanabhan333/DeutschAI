"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { useUsage } from "@/lib/ops-api";

const GROUPS = [
  ["task", "Task"],
  ["feature", "Feature"],
  ["model", "Model"],
  ["day", "Day"],
  ["status", "Result"],
] as const;

/** AI calls, tokens and estimated cost (PRD M14 operations; costs are estimates). */
export default function AiUsagePage() {
  const [days, setDays] = useState(30);
  const [groupBy, setGroupBy] = useState<(typeof GROUPS)[number][0]>("task");
  const usage = useUsage(days, groupBy);
  return (
    <>
      <PageHeader
        title="AI usage"
        description="Calls, tokens and estimated cost by task, feature, model, day or result. Spending limits are under Settings."
      />
      <div className="mb-6 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          Period
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 rounded-md border bg-card px-2"
          >
            {[1, 7, 30, 90].map((d) => (
              <option key={d} value={d}>
                Last {d} {d === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Group by
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as typeof groupBy)}
            className="h-9 rounded-md border bg-card px-2"
          >
            {GROUPS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {usage.isPending ? (
        <Skeleton className="h-64" />
      ) : usage.isError ? (
        <ErrorState error={usage.error} onRetry={() => void usage.refetch()} />
      ) : (
        <>
          <p className="mb-3 font-heading text-2xl font-semibold">
            ${Number(usage.data.total_estimated_cost_usd).toFixed(2)}{" "}
            <span className="text-base font-normal text-muted-foreground">estimated</span>
          </p>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <caption className="sr-only">AI usage by {groupBy}</caption>
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    {GROUPS.find(([v]) => v === groupBy)?.[1]}
                  </th>
                  {[
                    "Calls",
                    "Failed",
                    "Input tokens",
                    "Output tokens",
                    "Avg. ms",
                    "Cost (USD)",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 text-right font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {usage.data.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                      No AI calls in this period.
                    </td>
                  </tr>
                ) : (
                  usage.data.rows.map((r) => (
                    <tr key={r.key}>
                      <th scope="row" className="px-4 py-2 text-left font-mono font-normal">
                        {r.key}
                      </th>
                      <td className="px-4 py-2 text-right tabular-nums">{r.calls}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{r.failed}</td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {r.input_tokens.toLocaleString("en")}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {r.output_tokens.toLocaleString("en")}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {Math.round(r.avg_latency_ms)}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">
                        {Number(r.estimated_cost_usd).toFixed(4)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{usage.data.note}</p>
        </>
      )}
    </>
  );
}
