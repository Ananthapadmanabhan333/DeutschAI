"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Button } from "@deutschai/ui/button";
import { BookOpenIcon, CheckCircle2Icon, MapIcon, PenLineIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader } from "@/components/app-shell/page-header";
import { LevelSceneCard } from "@/components/brand/level-scene-card";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { LevelStudyKitPanel } from "@/components/learning/level-study-kit";
import {
  useCourse,
  useCourses,
  useLessonProgress,
  type CefrLevel,
  type CourseSummary,
} from "@/lib/api/queries";
import { courseLevels, levelNames, levelPhoto } from "@/lib/levels";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const courses = useCourses(level ?? undefined, 50);
  const covered = new Set(courses.data?.items.map((c) => c.cefr_level));
  const coming = level === null ? courseLevels.filter((l) => !covered.has(l)) : [];
  return (
    <>
      <PageHeader
        title="Courses"
        description="Structured courses for each CEFR level, each preparing you for that level's exams."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/academy">A1–C2 Academy</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/courses/map">
                <MapIcon aria-hidden />
                Your map
              </Link>
            </Button>
          </div>
        }
      />
      <div className="mb-8 grid gap-4 overflow-hidden rounded-3xl border bg-sidebar p-5 text-sidebar-foreground shadow-raised lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:p-6">
        <LevelSceneCard
          level={level ?? "A1"}
          className="aspect-[16/9] w-full rounded-2xl border border-sidebar-border/80 bg-sidebar shadow-raised lg:aspect-[16/10]"
        />
        <div className="space-y-3 px-1">
          <span className="inline-flex items-center rounded-full border border-stamp/40 bg-stamp/15 px-3 py-0.5 text-xs font-medium text-stamp">
            Interactive 3D German World · 100% Free
          </span>
          <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
            {level ? `${level} · ${levelNames[level]} District` : "A1 to C1 in living 3D"}
          </h2>
          <p className="text-sm leading-relaxed text-sidebar-muted-foreground">
            Drag to rotate this German architectural district, switch levels below to preview every
            stage from village to university hill, or step straight into the full-screen 3D world
            map.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild variant="stamp" size="sm" className="rounded-full px-5">
              <Link href="/courses/map">
                <MapIcon aria-hidden />
                Open full 3D world map
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div role="group" aria-label="Filter by level" className="mb-8 flex flex-wrap gap-2">
        {[null, ...courseLevels].map((l) => (
          <button
            key={l ?? "all"}
            type="button"
            aria-pressed={level === l}
            onClick={() => setLevel(l)}
            className={cn(
              "h-10 min-w-14 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input",
              l && "font-heading font-semibold",
              level === l &&
                "border-primary bg-primary text-primary-foreground hover:border-primary",
            )}
          >
            {l ?? "All levels"}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {courses.isPending ? (
          <div className="grid gap-5 md:grid-cols-2" aria-busy="true">
            <span className="sr-only">Loading courses</span>
            <Skeleton className="h-52 rounded-2xl" />
            <Skeleton className="h-52 rounded-2xl" />
          </div>
        ) : courses.isError ? (
          <ErrorState
            error={courses.error}
            onRetry={() => void courses.refetch()}
            retrying={courses.isFetching}
          />
        ) : courses.data.items.length === 0 && level ? (
          <EmptyState
            icon={BookOpenIcon}
            title={`No ${level} course yet`}
            description={
              level === "A1" || level === "A2"
                ? "Courses appear here once they're reviewed and published."
                : `There's no ${level} course yet. Start with A1 or A2 in the meantime.`
            }
          />
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {courses.data.items.map((course) => (
              <li key={course.id}>
                <CourseCard course={course} />
              </li>
            ))}
            {coming.map((l) => (
              <li key={l}>
                <ComingCard level={l} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <LevelStudyKitPanel
        key={level ?? "all"}
        level={level ?? "A1"}
        allowLevelSwitch={level === null}
      />
    </>
  );
}

/** A course with its level, what it covers, and the learner's progress through its lessons. */
function CourseCard({ course }: { course: CourseSummary }) {
  const detail = useCourse(course.id, true);
  const progress = useLessonProgress();
  const lessons = detail.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completed = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const finished = lessons.length > 0 && done === lessons.length;
  return (
    <Link
      href={`/courses/${course.id}`}
      className="group relative flex h-full min-h-52 flex-col overflow-hidden rounded-2xl border bg-card p-6 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
    >
      <PhotoPanel
        photo={levelPhoto(course.cefr_level)}
        decorative
        sizes="320px"
        className="absolute inset-y-0 right-0 w-[48%] bg-transparent [mask-image:linear-gradient(to_left,black_45%,transparent)]"
      />
      <div className="relative flex max-w-[62%] flex-1 flex-col">
        <span className="font-heading text-4xl leading-none font-semibold">
          {course.cefr_level}
        </span>
        <span className="mt-2 font-medium">{levelNames[course.cefr_level]}</span>
        <span className="mt-1 text-sm text-muted-foreground">{course.title}</span>
      </div>
      <div className="relative mt-6 rounded-xl bg-card/90 p-3 backdrop-blur-sm">
        {detail.isPending ? (
          <Skeleton className="h-6" />
        ) : detail.isError ? (
          <p className="text-sm text-muted-foreground">Lessons didn&apos;t load</p>
        ) : (
          <div className="flex items-center gap-3">
            {finished ? (
              <CheckCircle2Icon className="size-5 shrink-0 text-success" aria-hidden />
            ) : (
              <BookOpenIcon className="size-5 shrink-0 text-primary" aria-hidden />
            )}
            <span className="shrink-0 text-sm font-medium">
              {done > 0 ? `${done} of ${lessons.length} lessons` : `${lessons.length} lessons`}
            </span>
            <Progress
              value={lessons.length ? (done / lessons.length) * 100 : 0}
              aria-label={`${course.title}: ${done} of ${lessons.length} lessons completed`}
              className="h-1.5 flex-1"
            />
          </div>
        )}
      </div>
    </Link>
  );
}

/** A level without a course yet: shown in "All levels" so the ladder is complete. */
function ComingCard({ level }: { level: CefrLevel }) {
  return (
    <div className="flex h-full min-h-52 flex-col rounded-2xl border border-dashed bg-muted/40 p-6">
      <span className="font-heading text-4xl leading-none font-semibold text-muted-foreground">
        {level}
      </span>
      <span className="mt-2 font-medium">{levelNames[level]}</span>
      <p className="mt-auto flex items-center gap-2 pt-6 text-sm text-muted-foreground">
        <PenLineIcon className="size-4" aria-hidden />
        Not published yet. It appears here once teachers have written and reviewed it.
      </p>
    </div>
  );
}
