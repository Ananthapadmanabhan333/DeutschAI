"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CheckCircle2Icon,
  CircleDashedIcon,
  CircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { LevelStudyKitPanel } from "@/components/learning/level-study-kit";
import { useCourse, useLessonProgress } from "@/lib/api/queries";
import { levelNames, levelPhoto } from "@/lib/levels";
import { cn } from "@/lib/utils";

/** A course: its header with progress, then its chapters as a roadmap of lessons. */
export default function CoursePage() {
  const { id } = useParams<{ id: string }>();
  const course = useCourse(id, true);
  const progress = useLessonProgress();
  if (course.isPending) return <PageSkeleton />;
  if (course.isError)
    return (
      <ErrorState
        title="This course didn't load"
        error={course.error}
        onRetry={() => void course.refetch()}
      />
    );

  const data = course.data;
  const status = new Map((progress.data?.items ?? []).map((p) => [p.lesson_id, p.status]));
  const lessons = data.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => status.get(l.id) === "completed").length;
  const next = lessons.find((l) => status.get(l.id) !== "completed");
  const minutes = lessons.reduce((sum, l) => sum + l.estimated_minutes, 0);
  const currentChapter = data.modules.find((m) => m.lessons.some((l) => l.id === next?.id))?.id;

  return (
    <>
      <Link
        href="/courses"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        All courses
      </Link>

      <header className="grid gap-6 overflow-hidden rounded-3xl bg-sidebar p-6 text-sidebar-foreground shadow-raised sm:p-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="flex flex-col">
          <p className="text-sm text-sidebar-muted-foreground">
            {data.cefr_level} · {levelNames[data.cefr_level]}
          </p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-[2.5rem]">{data.title}</h1>
          {data.description && (
            <p className="mt-3 max-w-prose text-sidebar-muted-foreground">{data.description}</p>
          )}
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            {[
              [data.modules.length, data.modules.length === 1 ? "chapter" : "chapters"],
              [lessons.length, lessons.length === 1 ? "lesson" : "lessons"],
              [Math.max(1, Math.round(minutes / 60)), "hours of study"],
            ].map(([value, label]) => (
              <div key={String(label)} className="flex flex-col-reverse">
                <dt className="text-sm text-sidebar-muted-foreground">{label}</dt>
                <dd className="font-heading text-2xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto flex flex-wrap items-center gap-5 pt-8">
            <ProgressRing
              value={done}
              max={Math.max(lessons.length, 1)}
              size={72}
              thickness={6}
              tone="stamp"
              label="Course progress"
              valueText={`${done} of ${lessons.length} lessons completed`}
              className="[&_circle:first-child]:stroke-sidebar-accent"
            >
              <span className="font-heading text-lg font-semibold tabular-nums">
                {done}/{lessons.length}
              </span>
            </ProgressRing>
            {next ? (
              <Button asChild variant="stamp" size="lg" className="rounded-full px-6">
                <Link href={`/lessons/${next.id}`}>
                  {done === 0 ? "Start the course" : "Continue"}
                  <ArrowRightIcon aria-hidden />
                </Link>
              </Button>
            ) : (
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2Icon className="size-5 text-stamp" aria-hidden />
                Course complete
              </p>
            )}
          </div>
        </div>
        <PhotoPanel
          photo={levelPhoto(data.cefr_level)}
          decorative
          sizes="(min-width: 1024px) 360px, 100vw"
          className="hidden min-h-72 rounded-2xl lg:block"
        />
      </header>

      <h2 className="mt-12 mb-6 text-2xl font-semibold">Your roadmap</h2>
      <ol className="relative space-y-6 before:absolute before:top-5 before:bottom-5 before:left-5 before:w-px before:bg-border">
        {data.modules.map((chapter) => {
          const chapterDone = chapter.lessons.filter(
            (l) => status.get(l.id) === "completed",
          ).length;
          const complete = chapterDone === chapter.lessons.length && chapter.lessons.length > 0;
          const current = chapter.id === currentChapter;
          return (
            <li key={chapter.id} className="relative flex gap-4 sm:gap-6">
              <span
                className={cn(
                  "relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 bg-background font-heading font-semibold",
                  complete && "border-primary bg-primary text-primary-foreground",
                  current && "border-stamp",
                )}
                aria-hidden
              >
                {complete ? <CheckIcon className="size-5" /> : chapter.position}
              </span>
              <section
                aria-labelledby={`chapter-${chapter.id}`}
                className={cn(
                  "min-w-0 flex-1 rounded-2xl border bg-card p-5 shadow-card",
                  current && "ring-1 ring-stamp",
                )}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 id={`chapter-${chapter.id}`} className="text-lg font-semibold">
                    <span className="sr-only">Chapter {chapter.position}: </span>
                    <span lang="de">{chapter.title}</span>
                  </h3>
                  <span className="text-sm text-muted-foreground">
                    {chapterDone} of {chapter.lessons.length} done
                  </span>
                </div>
                {chapter.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{chapter.description}</p>
                )}
                <ol className="mt-4 divide-y rounded-xl border">
                  {chapter.lessons.map((lesson) => {
                    const state = status.get(lesson.id);
                    const Icon =
                      state === "completed"
                        ? CheckCircle2Icon
                        : state === "in_progress"
                          ? CircleDashedIcon
                          : CircleIcon;
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={`/lessons/${lesson.id}`}
                          className={cn(
                            "flex items-center gap-3 px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-accent",
                            lesson.id === next?.id && "bg-secondary/50",
                          )}
                        >
                          <Icon
                            className={
                              state === "completed"
                                ? "size-5 shrink-0 text-success"
                                : "size-5 shrink-0 text-muted-foreground"
                            }
                            aria-label={
                              state === "completed"
                                ? "Completed"
                                : state === "in_progress"
                                  ? "In progress"
                                  : "Not started"
                            }
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{lesson.title}</span>
                            {lesson.objective && (
                              <span className="block text-sm text-muted-foreground">
                                {lesson.objective}
                              </span>
                            )}
                          </span>
                          {lesson.id === next?.id && (
                            <span className="hidden shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground sm:inline">
                              Up next
                            </span>
                          )}
                          <span className="shrink-0 text-sm text-muted-foreground">
                            {lesson.estimated_minutes} min
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </li>
          );
        })}
      </ol>

      <LevelStudyKitPanel level={data.cefr_level} />
    </>
  );
}
