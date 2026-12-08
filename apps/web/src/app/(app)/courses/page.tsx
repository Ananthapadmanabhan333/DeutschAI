"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  GraduationCapIcon,
  LockOpenIcon,
  MapIcon,
  PenLineIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { LevelSceneCard } from "@/components/brand/level-scene-card";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { LevelStudyKitPanel } from "@/components/learning/level-study-kit";
import {
  useCourse,
  useCourses,
  useLessonProgress,
  useMe,
  type CefrLevel,
  type CourseSummary,
} from "@/lib/api/queries";
import { levelNames, levelPhoto } from "@/lib/levels";
import { cn } from "@/lib/utils";

const ALL_CEFR: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

const LEVEL_META: Record<
  CefrLevel,
  { tagline: string; objective: string; modulesHint: string; exam: string }
> = {
  A1: {
    tagline: "Alpine Village & Daily Foundations",
    objective: "Introduce yourself, order food, shop, read timetables and build core verb-second sentences.",
    modulesHint: "14 Academy units",
    exam: "Goethe A1 / Start Deutsch 1",
  },
  A2: {
    tagline: "Regional Station & Everyday Life",
    objective: "Handle travel, appointments, housing, work routines and past-tense Perfekt conversations.",
    modulesHint: "12 Academy units",
    exam: "Goethe A2 / telc A2",
  },
  B1: {
    tagline: "Cultural Quarter & Independent Fluency",
    objective: "Debate opinions, master subordinate clauses (weil/obwohl/dass), Präteritum and formal letters.",
    modulesHint: "12 Academy units",
    exam: "Goethe B1 / telc B1 / DTZ",
  },
  B2: {
    tagline: "Business Skyline & Professional German",
    objective: "Lead workplace meetings, synthesize complex articles, and use Konjunktiv II & passive voice naturally.",
    modulesHint: "12 Academy units",
    exam: "Goethe B2 / telc B2 / TestDaF",
  },
  C1: {
    tagline: "University Hill & Academic Mastery",
    objective: "Write structured academic arguments, master Nominalstil, Partizipialattribute and nuanced nuance.",
    modulesHint: "11 Academy units",
    exam: "Goethe C1 / TestDaF / DSH",
  },
  C2: {
    tagline: "Grand Academy & Near-Native Precision",
    objective: "Command idiomatic discourse, rhetoric, legal/literary registers and effortless spontaneous speech.",
    modulesHint: "10 Academy units",
    exam: "Goethe-Zertifikat C2 (GDS)",
  },
};

export default function CoursesPage() {
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const me = useMe();
  const currentLevel: CefrLevel = me.data?.profile?.current_level ?? "A1";
  const allCourses = useCourses(undefined, 50);
  const filteredCourses = useCourses(level ?? undefined, 50);

  const coursesByLevel = new Map<CefrLevel, CourseSummary[]>();
  for (const c of allCourses.data?.items ?? []) {
    const arr = coursesByLevel.get(c.cefr_level) ?? [];
    arr.push(c);
    coursesByLevel.set(c.cefr_level, arr);
  }

  return (
    <div className="space-y-8">
      {/* AAA Cinematic Course Stage */}
      <section className="aaa-surface relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="aaa-gold-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.16em] uppercase">
                <SparklesIcon className="size-3.5" aria-hidden />
                CEFR Curriculum · A1 to C2
              </span>
              <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs text-[#DCE7DB]">
                100% Free Open Access
              </span>
            </div>
            <div>
              <h1 className="font-heading text-3xl font-semibold text-[#F7F2E9] sm:text-4xl">
                {level
                  ? `${level} · ${levelNames[level]}`
                  : "Explore German from A1 Village to C2 Mastery"}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#DCE7DB]/85">
                {level
                  ? LEVEL_META[level].objective
                  : "Select any CEFR chapter below to inspect its structured courses, interactive modules, 3D German district, and exam-ready study kits."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild variant="stamp" size="sm" className="rounded-full px-5 font-semibold">
                <Link href="/courses/map">
                  <MapIcon aria-hidden />
                  Open 3D World Map
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-full border-white/20 bg-white/6 text-[#F7F2E9] hover:bg-white/14 hover:text-white"
              >
                <Link href="/academy">
                  <GraduationCapIcon aria-hidden />
                  Full A1–C2 Academy Syllabus
                </Link>
              </Button>
            </div>
          </div>

          <LevelSceneCard
            level={level ?? currentLevel}
            className="aspect-[16/9] w-full rounded-2xl border border-stamp/25 bg-[#0A1A15] shadow-raised lg:aspect-[16/10]"
          />
        </div>
      </section>

      {/* A1–C2 Visually Distinct Chapter Selector */}
      <section aria-labelledby="cefr-chapters-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              Six European Mastery Stages
            </p>
            <h2 id="cefr-chapters-heading" className="font-heading text-2xl font-semibold">
              Choose a CEFR Chapter
            </h2>
          </div>
          {level && (
            <button
              type="button"
              onClick={() => setLevel(null)}
              className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Show all A1–C2 levels
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter by level"
          className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {ALL_CEFR.map((lvl) => {
            const meta = LEVEL_META[lvl];
            const selected = level === lvl;
            const liveCount = coursesByLevel.get(lvl)?.length ?? 0;
            const isCurrent = lvl === currentLevel;
            return (
              <button
                key={lvl}
                type="button"
                aria-pressed={selected}
                onClick={() => setLevel((cur) => (cur === lvl ? null : lvl))}
                className={cn(
                  "group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-raised",
                  selected
                    ? "border-stamp bg-[#102B23] text-[#F7F2E9] shadow-raised ring-2 ring-stamp/50"
                    : "bg-card text-foreground shadow-card hover:border-primary/45",
                )}
              >
                <PhotoPanel
                  photo={levelPhoto(lvl)}
                  decorative
                  className={cn(
                    "pointer-events-none absolute inset-y-0 right-0 w-[52%] [mask-image:linear-gradient(to_left,black_35%,transparent)] transition-opacity",
                    selected ? "opacity-45" : "opacity-25 group-hover:opacity-40",
                  )}
                />
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div>
                    <span className="font-heading text-3xl leading-none font-semibold">{lvl}</span>
                    <span
                      className={cn(
                        "ml-2 text-sm font-medium",
                        selected ? "text-stamp" : "text-muted-foreground",
                      )}
                    >
                      {levelNames[lvl]}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
                      isCurrent
                        ? "bg-stamp text-[#102B23]"
                        : selected
                          ? "border border-white/20 bg-white/10 text-[#DCE7DB]"
                          : "bg-secondary text-secondary-foreground",
                    )}
                  >
                    <LockOpenIcon className="size-3" aria-hidden />
                    {isCurrent ? "Current" : "Unlocked"}
                  </span>
                </div>

                <div className="relative z-10 mt-3 max-w-[78%] space-y-1">
                  <p className="text-xs font-semibold">{meta.tagline}</p>
                  <p
                    className={cn(
                      "line-clamp-2 text-xs leading-relaxed",
                      selected ? "text-[#DCE7DB]/80" : "text-muted-foreground",
                    )}
                  >
                    {meta.objective}
                  </p>
                </div>

                <div
                  className={cn(
                    "relative z-10 mt-4 flex items-center justify-between border-t pt-2.5 text-[11px] font-medium",
                    selected ? "border-white/15 text-[#DCE7DB]" : "border-border text-muted-foreground",
                  )}
                >
                  <span>
                    {liveCount > 0
                      ? `${liveCount} interactive course${liveCount === 1 ? "" : "s"}`
                      : meta.modulesHint}
                  </span>
                  <span className={cn("font-semibold", selected ? "text-stamp" : "text-primary")}>
                    {selected ? "Selected" : "Inspect →"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Courses Catalogue */}
      <section aria-labelledby="courses-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="courses-list-heading" className="font-heading text-2xl font-semibold">
            {level ? `${level} Courses & Modules` : "Interactive Courses"}
          </h2>
          <span className="text-xs text-muted-foreground">
            Real progress synced with your account
          </span>
        </div>

        <div aria-live="polite">
          {filteredCourses.isPending ? (
            <div className="grid gap-5 md:grid-cols-2" aria-busy="true">
              <span className="sr-only">Loading courses</span>
              <Skeleton className="h-52 rounded-2xl" />
              <Skeleton className="h-52 rounded-2xl" />
            </div>
          ) : filteredCourses.isError ? (
            <ErrorState
              error={filteredCourses.error}
              onRetry={() => void filteredCourses.refetch()}
              retrying={filteredCourses.isFetching}
            />
          ) : filteredCourses.data.items.length === 0 && level ? (
            <EmptyState
              icon={BookOpenIcon}
              title={`${level} Academy Syllabus Ready`}
              description={`Interactive study kit and Academy modules for ${level} are available below and in DeutschAI Academy.`}
              action={
                <Button asChild size="sm" className="rounded-full">
                  <Link href="/academy">Open {level} Academy Curriculum</Link>
                </Button>
              }
            />
          ) : (
            <ul className="grid gap-5 md:grid-cols-2">
              {filteredCourses.data.items.map((course) => (
                <li key={course.id}>
                  <CourseCard course={course} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <LevelStudyKitPanel
        key={level ?? "all"}
        level={level ?? "A1"}
        allowLevelSwitch={level === null}
      />
    </div>
  );
}

/** A rich AAA course card with architectural depth, real module count, completion %, and CTA. */
function CourseCard({ course }: { course: CourseSummary }) {
  const detail = useCourse(course.id, true);
  const progress = useLessonProgress();
  const modulesCount = detail.data?.modules.length ?? 0;
  const lessons = detail.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completed = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const share = lessons.length > 0 ? Math.round((done / lessons.length) * 100) : 0;
  const finished = lessons.length > 0 && done === lessons.length;

  return (
    <Link
      href={`/courses/${course.id}`}
      className="aaa-card group relative flex h-full min-h-56 flex-col justify-between overflow-hidden rounded-2xl p-6 hover:border-primary/45 hover:shadow-raised motion-safe:hover:-translate-y-0.5"
    >
      <PhotoPanel
        photo={levelPhoto(course.cefr_level)}
        decorative
        sizes="320px"
        className="absolute inset-y-0 right-0 w-[48%] bg-transparent opacity-80 [mask-image:linear-gradient(to_left,black_45%,transparent)]"
      />
      <div className="relative flex max-w-[66%] flex-col">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-sidebar px-2.5 py-1 font-heading text-lg leading-none font-semibold text-stamp">
            {course.cefr_level}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {levelNames[course.cefr_level]}
            {modulesCount > 0 ? ` · ${modulesCount} modules` : ""}
          </span>
        </div>
        <h3 className="mt-3 font-heading text-2xl leading-snug font-semibold">{course.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{LEVEL_META[course.cefr_level].exam}</p>
      </div>

      <div className="relative mt-6 rounded-xl border bg-card/92 p-3.5 backdrop-blur-sm">
        {detail.isPending ? (
          <Skeleton className="h-6" />
        ) : detail.isError ? (
          <p className="text-sm text-muted-foreground">Lessons didn&apos;t load</p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                {finished ? (
                  <CheckCircle2Icon className="size-4 text-success" aria-hidden />
                ) : (
                  <PenLineIcon className="size-3.5 text-primary" aria-hidden />
                )}
                {done} of {lessons.length} lessons · {share}%
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                {finished ? "Review" : done > 0 ? "Continue" : "Start Learning"}
                <ArrowRightIcon
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
            </div>
            <Progress value={share} aria-label={`${course.title} progress`} className="h-1.5" />
          </div>
        )}
      </div>
    </Link>
  );
}
