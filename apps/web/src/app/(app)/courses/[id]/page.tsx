"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { ArrowLeftIcon, CheckCircle2Icon, CircleDashedIcon, CircleIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { useCourse, useLessonProgress } from "@/lib/api/queries";

/** A course's chapters and lessons, with the learner's progress through them. */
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

  const status = new Map((progress.data?.items ?? []).map((p) => [p.lesson_id, p.status]));
  const lessons = course.data.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => status.get(l.id) === "completed").length;
  const next = lessons.find((l) => status.get(l.id) !== "completed");

  return (
    <>
      <Link
        href="/courses"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        All {course.data.cefr_level} courses
      </Link>
      <PageHeader
        title={course.data.title}
        description={course.data.description}
        actions={
          next && (
            <Button asChild size="lg">
              <Link href={`/lessons/${next.id}`}>
                {done === 0 ? "Start the course" : "Continue"}
              </Link>
            </Button>
          )
        }
      />
      <div className="mb-10 max-w-md space-y-2">
        <p className="text-sm text-muted-foreground">
          {done} of {lessons.length} lessons completed
        </p>
        <Progress
          value={lessons.length ? (done / lessons.length) * 100 : 0}
          aria-label="Course progress"
        />
      </div>
      <ol className="space-y-8">
        {course.data.modules.map((chapter) => (
          <li key={chapter.id}>
            <h2 className="text-xl font-semibold">
              Chapter {chapter.position}: {chapter.title}
            </h2>
            {chapter.description && (
              <p className="mt-1 text-sm text-muted-foreground">{chapter.description}</p>
            )}
            <ol className="mt-3 divide-y rounded-lg border bg-card">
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
                      className="flex items-center gap-3 px-4 py-3 hover:bg-accent"
                    >
                      <Icon
                        className={
                          state === "completed"
                            ? "size-5 text-success"
                            : "size-5 text-muted-foreground"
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
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {lesson.estimated_minutes} min
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </>
  );
}
