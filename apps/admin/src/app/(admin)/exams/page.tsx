"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { GraduationCapIcon } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { useExamBlueprints, useList, type ExamPaper } from "@/lib/admin-api";

export default function ExamPapersPage() {
  const papers = useList<ExamPaper>("exam-papers");
  const blueprints = useExamBlueprints();
  const items = [...(papers.data?.items ?? [])].sort((a, b) => a.title.localeCompare(b.title));
  return (
    <>
      <PageHeader
        title="Exam papers"
        description="Original practice papers in each exam's format. A paper can be published only when it matches its blueprint and its listening recordings are published."
      />
      {papers.isPending ? (
        <Skeleton className="h-40" />
      ) : papers.isError ? (
        <ErrorState error={papers.error} onRetry={() => void papers.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={GraduationCapIcon}
          title="No exam papers yet"
          description="Import them from backend/content/exams with the content import."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <span className="font-heading text-sm font-semibold text-muted-foreground">
                {p.blueprint_name ?? p.blueprint}
              </span>
              <Link
                href={`/exams/${p.id}`}
                className="min-w-0 flex-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {p.title}
              </Link>
              {p.status === "draft" && p.publish_blockers.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {p.publish_blockers.length} to fix
                </span>
              )}
              <StatusBadge status={p.status} submittedAt={p.submitted_at} />
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="formats-title" className="mt-10 space-y-3">
        <h2 id="formats-title" className="text-xl font-semibold">
          Exam formats (blueprints)
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          Blueprints are versioned files in the backend (content/exam_blueprints). A change of
          format is a new version, reviewed like code. Each one lists what still has to be checked
          against the certifier&apos;s official model test.
        </p>
        {blueprints.data && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {blueprints.data.map((b) => (
              <li
                key={b.id}
                className="space-y-1 rounded-2xl border bg-card p-5 shadow-card text-sm"
              >
                <p className="font-semibold">
                  {b.short_name} <span className="text-muted-foreground">({b.key})</span>
                </p>
                <p className="text-muted-foreground">
                  {b.total_minutes} minutes · {b.modules.length} modules · {b.papers} published
                  {b.papers === 1 ? " paper" : " papers"}
                </p>
                <p>
                  {b.verification.signed_off
                    ? "Signed off by the curriculum lead."
                    : `Not signed off: ${b.verification.to_confirm.length} facts to confirm.`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
