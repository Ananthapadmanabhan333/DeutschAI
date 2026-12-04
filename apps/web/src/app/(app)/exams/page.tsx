"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell/page-header";
import { ExamNotice } from "@/components/exams/exam-notice";
import { CheckpointCard, ReportResult } from "@/components/exams/human";
import { FormatDetails, PapersList, PlanCard, ReadinessPanel } from "@/components/exams/overview";
import {
  useExamAttempts,
  useExamBlueprints,
  useExamCheckpoints,
  useExamPapers,
  useExamPlan,
  useExamReadiness,
  useReportedResults,
} from "@/lib/api/queries";

export default function ExamsPage() {
  const blueprints = useExamBlueprints();
  const plan = useExamPlan();
  const readiness = useExamReadiness();
  const blueprintId = plan.data?.blueprint_id ?? undefined;
  const papers = useExamPapers(blueprintId);
  const attempts = useExamAttempts();
  const checkpoints = useExamCheckpoints();
  const results = useReportedResults();
  const blueprint = blueprints.data?.find((b) => b.id === blueprintId);

  return (
    <>
      <PageHeader
        title="Exams"
        description="Timed mock exams in the format of the exam you are taking, practice for each part, and where you stand."
      />
      <ExamNotice className="mb-8 max-w-prose" />
      {blueprints.isPending || plan.isPending ? (
        <Skeleton className="h-48" />
      ) : blueprints.isError || plan.isError ? (
        <ErrorState
          error={blueprints.error ?? plan.error}
          onRetry={() => {
            void blueprints.refetch();
            void plan.refetch();
          }}
        />
      ) : (
        <div className="space-y-10">
          <PlanCard
            key={`${plan.data.blueprint_id}-${plan.data.exam_date}`}
            plan={plan.data}
            blueprints={blueprints.data}
          />
          {blueprint ? (
            <>
              {readiness.data && <ReadinessPanel readiness={readiness.data} />}
              {papers.isPending ? (
                <Skeleton className="h-24" />
              ) : (
                <PapersList papers={papers.data ?? []} blueprint={blueprint} />
              )}
              <FormatDetails blueprint={blueprint} />
              {attempts.data && attempts.data.length > 0 && (
                <section aria-labelledby="history-heading" className="space-y-3">
                  <h2 id="history-heading" className="text-xl font-semibold">
                    Your mocks and practice
                  </h2>
                  <ul className="divide-y rounded-lg border bg-card">
                    {attempts.data.slice(0, 10).map((a) => (
                      <li key={a.id}>
                        <Link
                          href={`/exams/attempts/${a.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40"
                        >
                          <span>
                            <span className="font-medium">
                              {a.mode === "mock" ? "Mock" : "Practice"}
                            </span>{" "}
                            · {a.paper_title}
                            {a.mode === "practice" && a.part_key
                              ? ` · ${a.modules[0]} ${a.part_key}`
                              : ""}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {a.status === "completed"
                              ? a.percent !== null && a.percent !== undefined
                                ? `${a.percent}% (practice estimate)`
                                : "Completed"
                              : a.status === "abandoned"
                                ? "Ended early"
                                : "In progress"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <CheckpointCard blueprint={blueprint} checkpoints={checkpoints.data ?? []} />
              <ReportResult blueprint={blueprint} results={results.data ?? []} />
            </>
          ) : (
            <section aria-labelledby="formats-heading" className="space-y-3">
              <h2 id="formats-heading" className="text-xl font-semibold">
                Exam formats
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {blueprints.data.map((b) => (
                  <li key={b.id} className="space-y-1 rounded-lg border bg-card p-4">
                    <p className="font-semibold">{b.short_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {b.exam_name} · {b.total_minutes} minutes ·{" "}
                      {b.papers === 1 ? "1 practice paper" : `${b.papers} practice papers`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
