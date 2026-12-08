"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { LandmarkShowcase } from "@/components/brand/landmark-showcase";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { SKILL_NAMES } from "@/components/exams/labels";
import { IconTile } from "@deutschai/ui/icon-tile";
import {
  BookOpenIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  MicIcon,
  PenLineIcon,
  SpellCheckIcon,
  type LucideIcon,
} from "lucide-react";
import { type ExamBlueprint } from "@/lib/api/queries";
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
      <StudioHeader
        icon={GraduationCapIcon}
        title="Examination Centre"
        description="Prepare for your German exam: timed mocks in its format, practice for each part, and where you stand."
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
          {blueprint && <ExamHero blueprint={blueprint} papers={papers.data?.length} />}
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
                  <h2 id="history-heading" className="text-2xl font-semibold">
                    Your mocks and practice
                  </h2>
                  <ul className="divide-y rounded-2xl border bg-card shadow-card">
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
              <h2 id="formats-heading" className="text-2xl font-semibold">
                Exam formats
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {blueprints.data.map((b) => (
                  <li key={b.id} className="space-y-1 rounded-2xl border bg-card p-5 shadow-card">
                    <p className="font-heading text-lg font-semibold">{b.short_name}</p>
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

const SKILL_ICONS: Record<string, LucideIcon> = {
  reading: BookOpenIcon,
  listening: HeadphonesIcon,
  writing: PenLineIcon,
  speaking: MicIcon,
  language_elements: SpellCheckIcon,
};

/** The exam being prepared for, and its parts by skill (from the exam's blueprint). */
function ExamHero({ blueprint, papers }: { blueprint: ExamBlueprint; papers?: number }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section
        aria-labelledby="exam-hero-title"
        className="relative overflow-hidden rounded-3xl bg-sidebar p-6 text-sidebar-foreground shadow-raised sm:p-8"
      >
        <LandmarkShowcase
          variant="cathedral"
          className="absolute inset-y-0 right-0 hidden w-[54%] bg-transparent [mask-image:linear-gradient(to_left,black_55%,transparent)] sm:block"
        >
          <PhotoPanel photo="auth" decorative className="size-full" />
        </LandmarkShowcase>
        <div className="relative max-w-sm">
          <p className="text-sm text-sidebar-muted-foreground">Your exam</p>
          <h2 id="exam-hero-title" className="mt-1 text-3xl font-semibold">
            {blueprint.short_name}
          </h2>
          <p className="mt-3 text-sidebar-muted-foreground">
            {blueprint.total_minutes} minutes in all
            {papers !== undefined &&
              `, ${papers} ${papers === 1 ? "practice paper" : "practice papers"}`}
            , timed and scored like the real exam.
          </p>
          <a
            href="#papers-heading"
            className="mt-6 inline-flex h-10 items-center rounded-full bg-stamp px-5 text-sm font-medium text-stamp-foreground shadow-card hover:bg-stamp/90"
          >
            See the papers
          </a>
        </div>
      </section>
      <section
        aria-labelledby="skills-title"
        className="rounded-3xl border bg-card p-6 shadow-card"
      >
        <h2 id="skills-title" className="text-xl font-semibold">
          Practice by skill
        </h2>
        <ul className="mt-4 space-y-1">
          {blueprint.modules.map((m) => (
            <li key={m.key} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <IconTile icon={SKILL_ICONS[m.skill] ?? BookOpenIcon} tone="terracotta" size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium" lang="de">
                  {m.title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {SKILL_NAMES[m.skill] ?? m.skill}, {m.parts.length}{" "}
                  {m.parts.length === 1 ? "part" : "parts"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
