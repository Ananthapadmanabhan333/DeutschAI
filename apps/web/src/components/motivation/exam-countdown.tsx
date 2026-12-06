"use client";

import { whenText } from "@deutschai/domain";
import Link from "next/link";

import { Recommendations } from "@/components/insights/recommendations";
import { STATUS_LABELS, STATUS_STYLES, phaseText } from "@/components/exams/labels";
import { cn } from "@/lib/utils";
import { type ExamPlan, useExamReadiness } from "@/lib/api/queries";
import { useCountUp } from "@/lib/use-count-up";
import { useFirstView } from "@/lib/use-seen-count";

/** The plan's phases in order (the server decides which one applies: the sprint is the last
 * 28 days, the final days the last 2). */
const PHASES = [
  { key: "preparing", label: "Preparing" },
  { key: "sprint", label: "Exam sprint" },
  { key: "final_days", label: "Final days" },
] as const;

/**
 * The exam countdown (PRD GAM-FR-03): days to the exam, what the phase means, the practice
 * readiness of each module and today's tasks.
 *
 * The first time this device shows a countdown for an exam date, the days figure counts up
 * from zero and the phase track fills; after that both are shown still. The heading carries
 * the days for screen readers, so the moving figure is hidden from them.
 */
export function ExamCountdown({ plan }: { plan: ExamPlan }) {
  const readiness = useExamReadiness();
  const days = Math.max(0, plan.days_left ?? 0);
  const when = whenText(days);
  const first = useFirstView(`countdown.${plan.exam_date ?? "none"}`);
  const shown = useCountUp(days, { from: first ? 0 : days });
  const phase = PHASES.findIndex((p) => p.key === plan.phase);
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
      {(days > 0 || phase >= 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          {days > 0 && (
            <p className="flex items-baseline gap-1.5" aria-hidden data-days={shown}>
              <span className="font-heading text-4xl font-semibold text-primary tabular-nums">
                {shown}
              </span>
              <span className="text-sm text-muted-foreground">
                {days === 1 ? "day" : "days"} to go
              </span>
            </p>
          )}
          {phase >= 0 && (
            <div className="min-w-56 flex-1 space-y-1.5">
              <p className="sr-only">
                Phase {phase + 1} of {PHASES.length}: {PHASES[phase]!.label.toLowerCase()}.
              </p>
              <div className="flex gap-1" aria-hidden>
                {PHASES.map((p, i) => (
                  <span
                    key={p.key}
                    className="h-2 flex-1 overflow-hidden rounded-full bg-secondary"
                  >
                    {i <= phase && (
                      <span
                        className={cn(
                          "block h-full origin-left rounded-full",
                          i === phase ? "bg-primary" : "bg-primary/45",
                          first && "motion-safe:animate-fill-bar",
                        )}
                        style={first ? { animationDelay: `${i * 200}ms` } : undefined}
                        data-phase-fill={p.key}
                      />
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-1 text-xs text-muted-foreground" aria-hidden>
                {PHASES.map((p, i) => (
                  <span
                    key={p.key}
                    className={cn("flex-1", i === phase && "font-medium text-foreground")}
                  >
                    {p.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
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
