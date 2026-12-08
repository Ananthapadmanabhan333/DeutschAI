"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  BoxIcon,
  CompassIcon,
  LayersIcon,
  ListRestartIcon,
  MapIcon,
  NetworkIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { DashboardHero } from "@/components/aaa/dashboard-hero";
import { ConsentPrompt } from "@/components/analytics/consent";

const LearningProgressPanel = dynamic(
  () => import("@/components/aaa/learning-progress-panel").then((m) => m.LearningProgressPanel),
  { loading: () => <Skeleton className="h-64 rounded-3xl" /> },
);
const DailyMissionsBoard = dynamic(
  () => import("@/components/aaa/daily-missions-board").then((m) => m.DailyMissionsBoard),
  { loading: () => <Skeleton className="h-72 rounded-3xl" /> },
);
const StatisticsPanel = dynamic(
  () => import("@/components/aaa/statistics-panel").then((m) => m.StatisticsPanel),
  { loading: () => <Skeleton className="h-56 rounded-3xl" /> },
);
import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Recommendations } from "@/components/insights/recommendations";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { Section } from "@/components/learner/section";
import { ExamCountdown } from "@/components/motivation/exam-countdown";
import { DashboardWorldHero } from "@/components/world/dashboard-world-hero";
import {
  useCourses,
  useExamPlan,
  useMe,
  useMistakeSummary,
  useReviewStats,
} from "@/lib/api/queries";
import { enterClass, enterDelay } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { mistakeCategoryLabels } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";

export default function DashboardPage() {
  const { data: me } = useMe();
  const [cityOpen, setCityOpen] = useState(false);
  const profile = me?.profile;
  if (!profile) return <PageSkeleton />;
  const level = profile.current_level ?? profile.target_level ?? "A1";

  return (
    <div className="space-y-7 sm:space-y-8">
      <div className={enterClass} style={enterDelay(0)}>
        <DashboardHero
          profile={profile}
          cityOpen={cityOpen}
          onToggle3DCity={() => setCityOpen((open) => !open)}
        />
      </div>

      {cityOpen && (
        <section
          aria-label="Playable 3D Open-World German City"
          className={cn("scroll-mt-20", enterClass)}
          style={enterDelay(0)}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-primary uppercase">
                Open-World 3D Simulator · Free Access
              </p>
              <h2 className="font-heading text-xl font-semibold sm:text-2xl">
                Explore &amp; Drive Across DeutschAI City
              </h2>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href="/world/city">
                <CompassIcon aria-hidden />
                Fullscreen 3D City
              </Link>
            </Button>
          </div>
          <DashboardWorldHero />
        </section>
      )}

      <div className={enterClass} style={enterDelay(1)}>
        <LearningProgressPanel level={level} />
      </div>

      <div className={enterClass} style={enterDelay(2)}>
        <DailyMissionsBoard level={level} />
      </div>

      <div className={enterClass} style={enterDelay(3)}>
        <StatisticsPanel />
      </div>

      <div className={enterClass} style={enterDelay(4)}>
        <WorldsLauncher onOpenCity={() => setCityOpen(true)} />
      </div>

      <ConsentPrompt />

      <div className={enterClass} style={enterDelay(5)}>
        <NextSteps />
      </div>

      <div className={enterClass} style={enterDelay(5)}>
        <ReviewsDue />
      </div>

      <div className={cn("grid gap-8 md:grid-cols-2", enterClass)} style={enterDelay(6)}>
        <CoursesForLevel level={profile.target_level ?? undefined} />
        <MistakesToReview />
      </div>
    </div>
  );
}

/** Direct portals into DeutschAI's interactive 3D worlds. */
function WorldsLauncher({ onOpenCity }: { onOpenCity: () => void }) {
  const worlds = [
    {
      href: "/world/city",
      icon: CompassIcon,
      title: "3D Open-World City",
      body: "Walk or drive across 8 German districts with 10 AI NPCs & 6 enterable buildings.",
    },
    {
      href: "/courses/map",
      icon: MapIcon,
      title: "3D Learning Map",
      body: "Fly across A1 Village to C1 University Hill with live course progress.",
    },
    {
      href: "/vocabulary/rooms",
      icon: BoxIcon,
      title: "3D Word Rooms",
      body: "Inspect kitchen, restaurant and city square nouns in 3D.",
    },
    {
      href: "/tutor",
      icon: NetworkIcon,
      title: "3D Knowledge Graph",
      body: "Explore the orbiting A1–C1 German grammar constellation.",
    },
  ];
  return (
    <section aria-labelledby="worlds-launcher-title" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Immersive German Environments
          </p>
          <h2 id="worlds-launcher-title" className="font-heading text-2xl font-semibold">
            Explore in 3D
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenCity}
          className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
        >
          Open embedded 3D city here →
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {worlds.map(({ href, icon: Icon, title, body }) => (
          <li key={href}>
            <Link
              href={href}
              className="aaa-card group flex h-full items-start gap-3 rounded-2xl p-4 hover:border-primary/40 hover:shadow-raised motion-safe:hover:-translate-y-0.5"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sidebar text-stamp shadow-sm">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 font-heading text-base font-semibold">
                  {title}
                  <ArrowRightIcon
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden
                  />
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {body}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** With an exam date ahead, the countdown with today's tasks; otherwise the next steps. */
function NextSteps() {
  const plan = useExamPlan();
  if (plan.isPending) return <Skeleton className="h-40 rounded-2xl" />;
  const days = plan.data?.days_left;
  if (plan.data?.exam_date && days !== null && days !== undefined && days >= 0)
    return <ExamCountdown plan={plan.data} />;
  return (
    <section aria-labelledby="next-for-you" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="next-for-you" className="font-heading text-2xl font-semibold">
          Recommended Next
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
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {courses.data.items.map((course) => (
            <li key={course.id}>
              <Link
                href={`/courses/${course.id}`}
                className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-accent/60"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar font-heading text-sm font-semibold text-stamp">
                  {course.cefr_level}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{course.title}</span>
                <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden />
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
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card px-5 py-4 shadow-card">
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
      <Button asChild variant={due > 0 ? "default" : "outline"} size="sm" className="rounded-full">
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
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {open.slice(0, 4).map((item) => (
            <li key={item.category}>
              <Link
                href={`/mistakes?category=${item.category}`}
                className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-accent/60"
              >
                <span className="font-medium">
                  {mistakeCategoryLabels[item.category] ?? item.category}
                </span>
                <span className="rounded-full bg-terracotta/15 px-2.5 py-0.5 text-xs font-semibold text-terracotta">
                  {item.unresolved} to review
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
