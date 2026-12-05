"use client";

import { whenText } from "@deutschai/domain";
import Link from "next/link";

import { Recommendations } from "@/components/insights/recommendations";
import { STATUS_LABELS, STATUS_STYLES, phaseText } from "@/components/exams/labels";
import { cn } from "@/lib/utils";
import { type ExamPlan, useExamReadiness } from "@/lib/api/queries";

/**
 * The exam countdown (PRD GAM-FR-03): days to the exam, what the phase means, the practice
 * readiness of each module and today's tasks.
 */
export function ExamCountdown({ plan }: { plan: ExamPlan }) {
  const readiness = useExamReadiness();
  const when = whenText(plan.days_left ?? 0);
  return (
    <section aria-labelledby="countdown-title" className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="countdown-title" className="text-xl font-semibold">
          {plan.short_name ?? "Your exam"} {when}
        </h2>
        <Link
          href="/exams"
          className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Exam preparation
        </Link>
      </div>
      {phaseText(plan) && (
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">{phaseText(plan)}</p>
      )}
      {readiness.data && readiness.data.modules.length > 0 && (
        <ul aria-label="Practice readiness by module" className="mt-4 flex flex-wrap gap-2">
          {readiness.data.modules.map((m) => (
            <li
              key={m.key}
              className={cn("rounded-full border px-3 py-1 text-sm", STATUS_STYLES[m.status])}
            >
              {m.title}: {STATUS_LABELS[m.status]}
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-6 mb-3 font-semibold">Today&apos;s tasks</h3>
      <Recommendations limit={3} compact />
    </section>
  );
}
