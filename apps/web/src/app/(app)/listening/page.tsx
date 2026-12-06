"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { CheckCircle2Icon, HeadphonesIcon } from "lucide-react";
import Link from "next/link";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { type ListeningLesson, useInsights, useListeningLessons } from "@/lib/api/queries";

function minutes(ms: number) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}`.trim();
}

export default function ListeningPage() {
  const lessons = useListeningLessons();
  const insights = useInsights();
  const skill = insights.data?.skills?.find((s) => s.key === "listening");
  const byLevel = new Map<string, ListeningLesson[]>();
  for (const lesson of lessons.data ?? []) {
    byLevel.set(lesson.cefr_level, [...(byLevel.get(lesson.cefr_level) ?? []), lesson]);
  }
  return (
    <>
      <StudioHeader
        icon={HeadphonesIcon}
        title="Listening Lab"
        description="Improve your listening with recordings by native speakers: listen at your own speed, write what you hear, answer questions, and shadow the sentences."
      />
      {skill && (
        <p className="mb-8 max-w-prose rounded-2xl border bg-secondary/50 px-5 py-4 text-sm">
          {skill.estimate_percent !== null
            ? `Your listening: an estimated ${skill.estimate_percent}% from ${skill.answers} answers. `
            : `${skill.answers} listening answers so far; a few more are needed for an estimate. `}
          <span className="text-muted-foreground">{skill.explanation}</span>
        </p>
      )}
      {lessons.isPending ? (
        <Skeleton className="h-48" />
      ) : lessons.isError ? (
        <ErrorState error={lessons.error} onRetry={() => void lessons.refetch()} />
      ) : byLevel.size === 0 ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <HeadphonesIcon className="size-4" aria-hidden /> No listening lessons are published yet.
        </p>
      ) : (
        <div className="space-y-10">
          {[...byLevel.entries()].map(([level, items]) => (
            <section key={level} aria-labelledby={`level-${level}`} className="space-y-3">
              <h2 id={`level-${level}`} className="text-2xl font-semibold">
                {level}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {items.map((lesson) => (
                  <li key={lesson.lesson_id}>
                    <Link
                      href={`/lessons/${lesson.lesson_id}`}
                      className="flex h-full flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
                    >
                      <span className="text-xs font-medium text-muted-foreground">
                        {lesson.course_title} · {lesson.recordings}{" "}
                        {lesson.recordings === 1 ? "recording" : "recordings"},{" "}
                        {minutes(lesson.duration_ms)}
                      </span>
                      <span className="font-heading text-lg font-semibold">{lesson.title}</span>
                      {lesson.objective && (
                        <span className="text-sm text-muted-foreground">{lesson.objective}</span>
                      )}
                      <span className="mt-1 flex items-center gap-1.5 text-sm">
                        {lesson.lesson_status === "completed" ? (
                          <>
                            <CheckCircle2Icon className="size-4 text-success" aria-hidden />
                            Completed
                          </>
                        ) : (
                          <span className="text-muted-foreground">
                            Listened to {lesson.listened} of {lesson.recordings}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
