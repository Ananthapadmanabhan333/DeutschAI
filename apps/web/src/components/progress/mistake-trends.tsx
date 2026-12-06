"use client";

import { categoryLabel, topMistakes, trendOf, trendText } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import Link from "next/link";

import { useMistakeSummary } from "@/lib/api/queries";

/** The five most frequent mistake types, with their trend and a way to practise (ANL-FR-03). */
export function MistakeTrends() {
  const summary = useMistakeSummary();
  if (summary.isPending) return <Skeleton className="h-40 max-w-3xl rounded-xl" />;
  if (summary.isError)
    return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;
  const top = topMistakes(summary.data);
  if (top.length === 0) return null;
  return (
    <section aria-labelledby="trends-heading" className="max-w-3xl space-y-3">
      <div className="space-y-1">
        <h2 id="trends-heading" className="text-2xl font-semibold">
          Your most frequent mistakes
        </h2>
        <p className="text-sm text-muted-foreground">
          From exercises, texts, spoken answers and the tutor. Fewer recent ones means it&apos;s
          working.
        </p>
      </div>
      <ul className="divide-y rounded-2xl border bg-card shadow-card">
        {top.map((item) => {
          const trend = trendOf(item.last_14_days ?? 0, item.previous_14_days ?? 0);
          const Icon =
            trend === "rising" || trend === "new"
              ? TrendingUpIcon
              : trend === "falling"
                ? TrendingDownIcon
                : MinusIcon;
          return (
            <li key={item.category} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Icon
                className={
                  trend === "falling"
                    ? "size-4 text-success"
                    : trend === "rising" || trend === "new"
                      ? "size-4 text-warning"
                      : "size-4 text-muted-foreground"
                }
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{categoryLabel(item.category)}</p>
                <p className="text-sm text-muted-foreground">
                  {trendText(item)}
                  {item.unresolved > 0 && ` · ${item.unresolved} open`}
                </p>
              </div>
              <Link
                href={`/mistakes?category=${item.category}`}
                className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Practise this
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
