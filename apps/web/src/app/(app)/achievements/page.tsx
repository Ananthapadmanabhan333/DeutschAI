"use client";

import { formatDate } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { AwardIcon } from "lucide-react";

import { PageHeader } from "@/components/app-shell/page-header";
import { useAchievementCatalogue, useEarnedAchievements } from "@/lib/api/queries";

/** Milestones (PRD GAM-FR-05): the ones earned, with when, and the ones still ahead. */
export default function AchievementsPage() {
  const catalogue = useAchievementCatalogue();
  const earned = useEarnedAchievements();
  const failed = catalogue.error ?? earned.error;
  return (
    <>
      <PageHeader
        title="Milestones"
        description="Marks of real progress: lessons, unit tests, texts and spoken answers, mocks, words you know well, and days you met your goal."
      />
      {catalogue.isPending || earned.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : failed ? (
        <ErrorState
          error={failed}
          onRetry={() => {
            void catalogue.refetch();
            void earned.refetch();
          }}
        />
      ) : (
        <Milestones
          all={catalogue.data?.items ?? []}
          earned={new Map((earned.data ?? []).map((e) => [e.achievement.code, e.awarded_at]))}
        />
      )}
    </>
  );
}

function Milestones({
  all,
  earned,
}: {
  all: { code: string; title: string; description: string }[];
  earned: Map<string, string>;
}) {
  const reached = all.filter((a) => earned.has(a.code));
  const ahead = all.filter((a) => !earned.has(a.code));
  return (
    <div className="space-y-10">
      <section aria-labelledby="earned-title" className="space-y-3">
        <h2 id="earned-title" className="text-xl font-semibold">
          Earned ({reached.length})
        </h2>
        {reached.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            None yet. Finishing your first lesson earns the first one.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {reached.map((a) => (
              <li key={a.code} className="flex gap-3 rounded-lg border bg-card p-4">
                <AwardIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div className="space-y-1">
                  <p className="font-medium">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{a.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(earned.get(a.code) ?? "")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {ahead.length > 0 && (
        <section aria-labelledby="ahead-title" className="space-y-3">
          <h2 id="ahead-title" className="text-xl font-semibold">
            Still ahead
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {ahead.map((a) => (
              <li key={a.code} className="space-y-1 rounded-lg border border-dashed p-4">
                <p className="font-medium text-muted-foreground">{a.title}</p>
                <p className="text-sm text-muted-foreground">{a.description}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
