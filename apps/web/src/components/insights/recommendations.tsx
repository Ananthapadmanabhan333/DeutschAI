"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useRecommendations, type Recommendation } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export const BASIS_LABELS: Record<Recommendation["basis"], string> = {
  checked_results: "Based on your checked results",
  your_goals: "Based on your goals",
  ai_observation: "Based on an AI observation that nobody checked",
};

export function recommendationHref(r: Recommendation): string {
  const topic = r.action.practice_topic_id;
  return topic ? `/practice?topic=${topic}` : r.href;
}

/** What to do next, most useful first. Each says why, and "Why?" shows the evidence. */
export function Recommendations({ limit, compact }: { limit?: number; compact?: boolean }) {
  const recs = useRecommendations();
  if (recs.isPending) return <Skeleton className="h-40" />;
  if (recs.isError)
    return (
      <ErrorState
        title="Suggestions didn't load"
        error={recs.error}
        onRetry={() => void recs.refetch()}
      />
    );
  const items = recs.data.slice(0, limit);
  if (items.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Nothing to suggest yet. Take a lesson and its exercises, and suggestions based on your
        results will appear here.
      </p>
    );
  return (
    <ol className="divide-y rounded-lg border bg-card">
      {items.map((r) => (
        <RecommendationRow key={`${r.kind}-${r.href}-${r.title}`} rec={r} compact={compact} />
      ))}
    </ol>
  );
}

function RecommendationRow({ rec, compact }: { rec: Recommendation; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-medium">{rec.title}</p>
          <p className="text-sm text-muted-foreground">{rec.reason}</p>
        </div>
        <Button asChild size="sm" variant={rec.basis === "ai_observation" ? "outline" : "default"}>
          <Link href={recommendationHref(rec)}>
            Start
            <span className="sr-only">: {rec.title}</span>
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>
      {!compact && (
        <>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 h-7 text-xs"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronDownIcon
              className={cn("transition-transform", open && "rotate-180")}
              aria-hidden
            />
            Why?
            <span className="sr-only"> {rec.title}</span>
          </Button>
          {open && (
            <div className="space-y-1 text-sm">
              <p className="font-medium text-muted-foreground">{BASIS_LABELS[rec.basis]}</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {rec.evidence.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </li>
  );
}
