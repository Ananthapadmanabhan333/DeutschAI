"use client";

import { formatDate } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";

import { useExamAttempts } from "@/lib/api/queries";

/**
 * Mock exam results over time (ANL-FR-02), labelled as practice estimates: DeutschAI's mocks
 * are not calibrated against official results yet (EXM-FR-11, ANL-NFR-04).
 */
export function ExamTrend() {
  const attempts = useExamAttempts();
  if (attempts.isPending) return <Skeleton className="h-32 max-w-3xl rounded-xl" />;
  if (attempts.isError)
    return <ErrorState error={attempts.error} onRetry={() => void attempts.refetch()} />;
  const scored = attempts.data
    .filter((a) => a.mode === "mock" && a.percent !== null && a.completed_at)
    .sort((a, b) => (a.completed_at! < b.completed_at! ? -1 : 1));
  if (scored.length === 0) return null;
  const byExam = new Map<string, typeof scored>();
  for (const a of scored) byExam.set(a.short_name, [...(byExam.get(a.short_name) ?? []), a]);
  return (
    <section aria-labelledby="exam-trend-heading" className="max-w-3xl space-y-3">
      <div className="space-y-1">
        <h2 id="exam-trend-heading" className="text-2xl font-semibold">
          Mock exams over time
        </h2>
        <p className="text-sm text-muted-foreground">
          Practice estimates from DeutschAI&apos;s mock exams, not official results.
        </p>
      </div>
      {[...byExam.entries()].map(([exam, rows]) => {
        const first = rows[0]!.percent!;
        const latest = rows[rows.length - 1]!.percent!;
        return (
          <article key={exam} className="space-y-2 rounded-2xl border bg-card p-6 shadow-card">
            <h3 className="font-semibold">{exam}</h3>
            <p className="text-sm">
              {rows.length === 1
                ? `One mock so far: ${latest}%.`
                : `From ${first}% to ${latest}% over ${rows.length} mocks.`}
            </p>
            <ol className="flex flex-wrap items-end gap-2" aria-label={`${exam} mock results`}>
              {rows.map((a) => (
                <li key={a.id} className="flex flex-col items-center gap-1">
                  <div
                    className="w-8 rounded-t bg-primary/70"
                    style={{ height: `${Math.max(4, a.percent! * 0.8)}px` }}
                    aria-hidden
                  />
                  <Link
                    href={`/exams/attempts/${a.id}`}
                    className="text-xs tabular-nums underline-offset-4 hover:underline"
                    aria-label={`${formatDate(a.completed_at!)}: ${a.percent}%`}
                  >
                    {a.percent}%
                  </Link>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </section>
  );
}
