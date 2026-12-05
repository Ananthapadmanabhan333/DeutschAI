"use client";

import { BookOpenIcon, LayersIcon, ListRestartIcon } from "lucide-react";
import Link from "next/link";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { Recommendations } from "@/components/insights/recommendations";
import { GoalPanel } from "@/components/learner/goal-panel";
import { ConsentPrompt } from "@/components/analytics/consent";
import { ExamCountdown } from "@/components/motivation/exam-countdown";
import { TodayPanel } from "@/components/motivation/today-panel";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { Section } from "@/components/learner/section";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Button } from "@deutschai/ui/button";
import {
  useCourses,
  useExamPlan,
  useLessonProgress,
  useMe,
  useMistakeSummary,
  useReviewStats,
} from "@/lib/api/queries";
import { mistakeCategoryLabels } from "@deutschai/domain";

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

export default function DashboardPage() {
  const { data: me } = useMe();
  const profile = me?.profile;
  if (!profile) return <PageSkeleton />; // the shell sends learners without a profile to onboarding
  const name = profile.display_name;
  return (
    <>
      <PageHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        description="Here's where you stand and what to do next."
      />
      <TodayPanel />
      <div className="mt-6">
        <ConsentPrompt />
      </div>
      <NextSteps />
      <ReviewsDue />
      <div className="mt-8">
        <GoalPanel profile={profile} />
      </div>
      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <CoursesForLevel level={profile.target_level ?? undefined} />
        <MistakesToReview />
      </div>
      <LessonActivity />
    </>
  );
}

/** With an exam date ahead, the countdown with today's tasks; otherwise the next steps. */
function NextSteps() {
  const plan = useExamPlan();
  if (plan.isPending) return <Skeleton className="mt-8 h-40 rounded-xl" />;
  const days = plan.data?.days_left;
  if (plan.data?.exam_date && days !== null && days !== undefined && days >= 0)
    return (
      <div className="mt-8">
        <ExamCountdown plan={plan.data} />
      </div>
    );
  return (
    <section aria-labelledby="next-for-you" className="mt-8 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="next-for-you" className="text-xl font-semibold">
          Next for you
        </h2>
        <Link
          href="/progress"
          className="inline-flex min-h-6 items-center text-sm text-primary underline-offset-4 hover:underline"
        >
          Why these, and your progress
        </Link>
      </div>
      <Recommendations limit={3} compact />
    </section>
  );
}

function CoursesForLevel({ level }: { level?: "A1" | "A2" | "B1" | "B2" | "C1" | "C2" }) {
  const courses = useCourses(level, 3);
  return (
    <Section
      title={level ? `Courses for ${level}` : "Courses"}
      href="/courses"
      linkLabel="All courses"
    >
      {courses.isPending ? (
        <ListSkeleton label="Loading courses" />
      ) : courses.isError ? (
        <ErrorState
          error={courses.error}
          onRetry={() => void courses.refetch()}
          retrying={courses.isFetching}
        />
      ) : courses.data.items.length === 0 ? (
        <EmptyState
          icon={BookOpenIcon}
          title={level ? `No ${level} courses yet` : "No courses yet"}
          description="Courses appear here as soon as they're published. Browse every level in the meantime."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/courses">Browse all courses</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {courses.data.items.map((course) => (
            <li key={course.id}>
              <Link
                href={`/courses/${course.id}`}
                className="flex items-center gap-4 px-4 py-3 hover:bg-accent"
              >
                <span className="font-heading text-sm font-semibold text-muted-foreground">
                  {course.cefr_level}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{course.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ReviewsDue() {
  const stats = useReviewStats();
  if (stats.isPending || stats.isError || stats.data.total_cards === 0) return null;
  const due = stats.data.due_now;
  return (
    <div className="mt-8 flex flex-wrap items-center gap-4 rounded-xl border bg-card px-5 py-4">
      <LayersIcon className="size-5 text-primary" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">
          {due === 0
            ? "No words due right now"
            : `${due} ${due === 1 ? "word is" : "words are"} due for review`}
        </span>
        <span className="block text-sm text-muted-foreground">
          {stats.data.reviewed_today} reviewed today · {stats.data.total_cards} cards in total
        </span>
      </p>
      <Button asChild variant={due > 0 ? "default" : "outline"} size="sm">
        <Link href="/review">{due > 0 ? "Start reviewing" : "Open reviews"}</Link>
      </Button>
    </div>
  );
}

function MistakesToReview() {
  const summary = useMistakeSummary();
  const open = (summary.data ?? [])
    .filter((item) => item.unresolved > 0)
    .sort((a, b) => b.unresolved - a.unresolved);
  return (
    <Section title="Mistakes to review" href="/mistakes" linkLabel="All mistakes">
      {summary.isPending ? (
        <ListSkeleton label="Loading mistakes" />
      ) : summary.isError ? (
        <ErrorState
          error={summary.error}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      ) : open.length === 0 ? (
        <EmptyState
          icon={ListRestartIcon}
          title="Nothing to review"
          description="When you get an answer wrong in an exercise, it's saved here by type, so you can see what you repeat."
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {open.slice(0, 4).map((item) => (
            <li key={item.category}>
              <Link
                href={`/mistakes?category=${item.category}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent"
              >
                <span className="font-medium">
                  {mistakeCategoryLabels[item.category] ?? item.category}
                </span>
                <span className="text-sm text-muted-foreground">{item.unresolved} to review</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function LessonActivity() {
  const progress = useLessonProgress();
  if (progress.isPending || progress.isError) return null;
  const items = progress.data.items;
  const completed = items.filter((p) => p.status === "completed").length;
  const inProgress = items.length - completed;
  return (
    <Section title="Your lessons" className="mt-10">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Lessons you start are tracked here.</p>
      ) : (
        <dl className="grid max-w-md grid-cols-2 gap-4">
          <div className="rounded-lg border bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">In progress</dt>
            <dd className="font-heading text-2xl font-semibold">{inProgress}</dd>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">Completed</dt>
            <dd className="font-heading text-2xl font-semibold">{completed}</dd>
          </div>
        </dl>
      )}
    </Section>
  );
}
