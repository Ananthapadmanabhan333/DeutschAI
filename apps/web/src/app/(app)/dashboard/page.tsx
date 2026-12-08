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
import Link from "next/link";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Recommendations } from "@/components/insights/recommendations";
import { DashboardWorldHero } from "@/components/world/dashboard-world-hero";
import {
  ContinueLearning,
  LevelStrip,
  StreakBadges,
  TodayChecklist,
} from "@/components/learner/dashboard-cards";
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
  useMe,
  useMistakeSummary,
  useReviewStats,
} from "@/lib/api/queries";
import { mistakeCategoryLabels } from "@deutschai/domain";
import { enterClass, enterDelay } from "@/lib/motion";
import { cn } from "@/lib/utils";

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
  const level = profile.current_level ?? profile.target_level ?? "A1";
  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:mb-6 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold sm:text-[2.5rem]">
            {name ? `${greeting()}, ${name}!` : `${greeting()}!`}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:mt-1.5 sm:text-base">
            Continue your German where you left off.
          </p>
        </div>
        <StreakBadges />
      </div>
      <section aria-label="Playable 3D Open-World German City" className="mb-6">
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
      {/* The page's one entrance: the blocks below the greeting arrive in reading order. */}
      <div className={enterClass} style={enterDelay(0)}>
        <LevelStrip profile={profile} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className={cn("min-w-0", enterClass)} style={enterDelay(1)}>
          <ContinueLearning level={level} />
        </div>
        <div className={cn("min-w-0", enterClass)} style={enterDelay(2)}>
          <TodayPanel>
            <TodayChecklist />
          </TodayPanel>
        </div>
      </div>
      <div className={cn("mt-6", enterClass)} style={enterDelay(2)}>
        <WorldsLauncher />
      </div>
      <div className="mt-6">
        <ConsentPrompt />
      </div>
      <div className={enterClass} style={enterDelay(3)}>
        <NextSteps />
      </div>
      <div className={enterClass} style={enterDelay(4)}>
        <ReviewsDue />
      </div>
      <div className={cn("mt-10 grid gap-10 md:grid-cols-2", enterClass)} style={enterDelay(5)}>
        <CoursesForLevel level={profile.target_level ?? undefined} />
        <MistakesToReview />
      </div>
    </>
  );
}
/** Direct portals into DeutschAI's interactive 3D worlds. */
function WorldsLauncher() {
  const worlds = [
    {
      href: "/world/city",
      icon: CompassIcon,
      title: "3D Open-World City",
      body: "Walk 8 German districts in third-person 3D with 10 AI NPCs & 6 interiors.",
    },
    {
      href: "/courses/map",
      icon: MapIcon,
      title: "3D Learning Map",
      body: "Fly across A1 Village to C1 University Hill with live progress.",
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
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="worlds-launcher-title" className="text-lg font-semibold">
          Explore in 3D
        </h2>
        <span className="text-xs font-medium text-muted-foreground">100% Free · Interactive WebGL</span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {worlds.map(({ href, icon: Icon, title, body }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex h-full items-start gap-3 rounded-2xl border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised"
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
