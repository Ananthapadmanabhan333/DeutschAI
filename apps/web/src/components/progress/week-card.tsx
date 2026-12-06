"use client";

import { categoryLabel, doneLine, formatDate, planLine } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";

import { useTrackOnce } from "@/lib/analytics";
import { type WeeklySummary, useWeeklySummary } from "@/lib/api/analytics";

function range(w: WeeklySummary) {
  return `${formatDate(w.week_start)} to ${formatDate(w.week_end)}`;
}

/**
 * Last week in one place (PRD ANL-FR-05) and this week against the plan (ANL-FR-04). The
 * Monday notification links here (#week).
 */
export function WeekCard() {
  const last = useWeeklySummary("last");
  const current = useWeeklySummary("current");
  useTrackOnce(
    "weekly_summary_opened",
    {},
    typeof window !== "undefined" && window.location.hash === "#week",
  );
  return (
    <section id="week" aria-labelledby="week-heading" className="max-w-3xl scroll-mt-24 space-y-3">
      <h2 id="week-heading" className="text-2xl font-semibold">
        Your weeks
      </h2>
      {last.isPending || current.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : last.isError || current.isError ? (
        <ErrorState
          error={last.error ?? current.error}
          onRetry={() => {
            void last.refetch();
            void current.refetch();
          }}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <article
            aria-labelledby="this-week"
            className="space-y-2 rounded-2xl border bg-card p-6 shadow-card"
          >
            <h3 id="this-week" className="font-semibold">
              This week so far
            </h3>
            <p>{planLine(current.data)}</p>
            <p className="text-sm text-muted-foreground">{doneLine(current.data)}</p>
            {current.data.exam_days_left !== null && current.data.exam_days_left !== undefined && (
              <p className="text-sm text-muted-foreground">
                {current.data.exam_days_left} days to your exam.
              </p>
            )}
          </article>
          <article
            aria-labelledby="last-week"
            className="space-y-2 rounded-2xl border bg-card p-6 shadow-card"
          >
            <h3 id="last-week" className="font-semibold">
              Last week
            </h3>
            <p className="text-xs text-muted-foreground">{range(last.data)}</p>
            <p>{planLine(last.data)}</p>
            <p className="text-sm text-muted-foreground">{doneLine(last.data)}</p>
            {last.data.milestones.length > 0 && (
              <p className="text-sm">Milestones: {last.data.milestones.join(", ")}.</p>
            )}
            {last.data.focus && (
              <p className="text-sm">
                Focus this week:{" "}
                <Link
                  href={`/mistakes?category=${last.data.focus}`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {categoryLabel(last.data.focus).toLowerCase()}
                </Link>
              </p>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
