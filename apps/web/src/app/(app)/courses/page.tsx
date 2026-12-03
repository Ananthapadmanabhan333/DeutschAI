"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader } from "@/components/app-shell/page-header";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { useCourses, useMe, type CefrLevel } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

/** The CEFR ladder this app covers. C2 is beyond the exams learners here prepare for. */
const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1"];

export default function CoursesPage() {
  const { data: me } = useMe();
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const chosen = level ?? me?.profile?.target_level ?? "A1";
  const courses = useCourses(chosen, 50);
  return (
    <>
      <PageHeader
        title="Courses"
        description="Structured courses for each CEFR level, from your first words to C1."
      />
      <div
        role="tablist"
        aria-label="Level"
        className="mb-6 inline-flex rounded-md border bg-card p-1"
      >
        {LEVELS.map((l) => (
          <button
            key={l}
            role="tab"
            type="button"
            aria-selected={chosen === l}
            onClick={() => setLevel(l)}
            className={cn(
              "h-9 min-w-12 rounded-sm px-3 font-heading text-sm font-semibold text-muted-foreground hover:text-foreground",
              chosen === l && "bg-secondary text-secondary-foreground",
            )}
          >
            {l}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={`${chosen} courses`}>
        {courses.isPending ? (
          <ListSkeleton rows={2} label="Loading courses" />
        ) : courses.isError ? (
          <ErrorState
            error={courses.error}
            onRetry={() => void courses.refetch()}
            retrying={courses.isFetching}
          />
        ) : courses.data.items.length === 0 ? (
          <EmptyState
            icon={BookOpenIcon}
            title={`No ${chosen} course yet`}
            description={
              chosen === "A1" || chosen === "A2"
                ? "Courses appear here once they're reviewed and published."
                : `${chosen} courses are being written. Start with A1 or A2 in the meantime.`
            }
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {courses.data.items.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/courses/${course.id}`}
                  className="flex h-full flex-col gap-2 rounded-xl border bg-card p-5 hover:border-input"
                >
                  <span className="font-heading text-sm font-semibold text-muted-foreground">
                    {course.cefr_level}
                  </span>
                  <span className="text-xl font-semibold">{course.title}</span>
                  {course.description && (
                    <span className="text-sm text-muted-foreground">{course.description}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
