"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronRightIcon,
  FlameIcon,
  TargetIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";

import { LevelSceneCard } from "@/components/brand/level-scene-card";
import { playCue } from "@/lib/feedback";
import { daysUntil, examLabel, findRoute, formatDate } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { IconTile } from "@deutschai/ui/icon-tile";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  useCourse,
  useCourses,
  useLesson,
  useLessonProgress,
  useMe,
  useMotivation,
  useReviewStats,
  type CefrLevel,
  type Motivation,
  type Profile,
  type Progress,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { useSeenCount } from "@/lib/use-seen-count";
import { cn } from "@/lib/utils";

/**
 * How the streak flame looks: lit and flickering once today's goal is met, an unlit outline
 * while a streak waits for today, grey with no streak.
 */
export function flameState(streak: Motivation["streak"]): "lit" | "waiting" | "out" {
  if (streak.status === "done_today") return "lit";
  return streak.current > 0 ? "waiting" : "out";
}

const flameStyles = {
  lit: "fill-terracotta/25 text-terracotta motion-safe:animate-flicker",
  waiting: "text-terracotta",
  out: "text-muted-foreground",
} as const;

/** The streak, XP and level, beside the greeting. Each opens the achievements page. */
export function StreakBadges() {
  const motivation = useMotivation();
  const { data: me } = useMe();
  const levelNum = motivation.data?.level?.level ?? null;
  const accountId = me?.user_id ?? "device";

  // Server-verified level-up celebration: only fires when the backend level rises above the
  // last level seen on this device. Never fires on first visit or from client-side numbers.
  useEffect(() => {
    if (levelNum === null || typeof window === "undefined") return;
    const key = `deutschai.seen.level.${accountId}`;
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      const previous = Number.parseInt(raw, 10);
      if (Number.isFinite(previous) && levelNum > previous) {
        playCue("levelUp");
        toast.success(`Level ${levelNum} reached! Explore your 3D Learning Map.`);
      }
    }
    window.localStorage.setItem(key, String(levelNum));
  }, [levelNum, accountId]);

  if (motivation.isPending)
    return (
      <div className="flex gap-2" aria-hidden>
        <Skeleton className="h-10 w-32 rounded-full" />
        <Skeleton className="h-10 w-24 rounded-full" />
      </div>
    );
  if (motivation.isError) return null; // the Today card shows the error
  const { streak, xp_total } = motivation.data;
  const flame = flameState(streak);
  const pill =
    "hover-lift inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium shadow-card hover:border-input sm:h-10 sm:gap-2 sm:px-4 sm:text-sm";
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Your streak, XP and level">
      <li>
        <Link href="/achievements" className={pill}>
          <FlameIcon
            data-flame={flame}
            className={cn("size-4 origin-bottom", flameStyles[flame])}
            aria-hidden
          />
          {streak.current}-day streak
        </Link>
      </li>
      <li>
        <Link href="/achievements" className={pill}>
          <ZapIcon className="size-4 text-stamp-foreground dark:text-stamp" aria-hidden />
          <SeenXp total={xp_total} account={me?.user_id ?? "device"} />
        </Link>
      </li>
      {motivation.data.level && (
        <li>
          <Link href="/achievements" className={pill}>
            <span
              aria-hidden
              className="grid size-6 place-items-center rounded-full bg-sidebar font-heading text-xs font-semibold text-sidebar-foreground"
            >
              {motivation.data.level.level}
            </span>
            Level {motivation.data.level.level}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** Total XP, counting up from what this device last showed, so the gain is visible. */
function SeenXp({ total, account }: { total: number; account: string }) {
  const shown = useSeenCount(`xp.${account}`, total);
  return (
    <>
      <span aria-hidden className="tabular-nums">
        {shown.toLocaleString("en")} XP
      </span>
      <span className="sr-only">{total.toLocaleString("en")} XP</span>
    </>
  );
}

function goalLine(profile: Profile): string {
  const exam = examLabel(profile.target_exam);
  if (!profile.exam_date) return exam ?? findRoute(profile.route)?.label ?? "No exam chosen yet";
  const days = daysUntil(profile.exam_date);
  const when =
    days > 1
      ? `in ${days} days`
      : days === 1
        ? "tomorrow"
        : days === 0
          ? "today"
          : `was on ${formatDate(profile.exam_date)}`;
  return `${exam ?? "Exam"} ${when}`;
}

/** Where the learner is and where they are going: current level, then the goal. */
export function LevelStrip({ profile }: { profile: Profile }) {
  const current = profile.current_level ?? null;
  const target = profile.target_level ?? null;
  return (
    <section
      aria-label="Your level and goal"
      className="grid items-center gap-4 rounded-2xl border bg-card p-4 shadow-card sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:p-5"
    >
      <div className="flex items-center gap-4">
        <span
          className="grid size-14 shrink-0 place-items-center rounded-full bg-stamp/30 font-heading text-xl font-semibold"
          aria-hidden
        >
          {current ?? "–"}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Current level</p>
          <p className="font-medium">
            {current ? `${current}: ${levelNames[current]}` : "Just starting"}
          </p>
        </div>
      </div>
      <ChevronRightIcon className="hidden size-5 text-muted-foreground sm:block" aria-hidden />
      <div className="flex items-center gap-4 border-t pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
        <IconTile icon={TargetIcon} tone="terracotta" size="lg" className="rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Your goal</p>
          <p className="font-medium">
            {target ? `${target}: ${goalLine(profile)}` : goalLine(profile)}
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex min-h-6 shrink-0 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Change
        </Link>
      </div>
    </section>
  );
}

/** The lesson to open next: the one worked on last, the one after it, or the first one. */
function useNextLesson(level: CefrLevel) {
  const progress = useLessonProgress();
  const last: Progress | undefined = [...(progress.data?.items ?? [])].sort((a, b) =>
    b.last_activity_at.localeCompare(a.last_activity_at),
  )[0];
  const lastLesson = useLesson(last?.lesson_id ?? "", last?.status === "completed");
  const starter = useCourses(level, 1);
  const starterId = starter.data?.items[0]?.id ?? "";
  const starterCourse = useCourse(starterId, !last && Boolean(starterId));

  if (progress.isPending) return { state: "loading" as const };
  if (progress.isError)
    return { state: "error" as const, error: progress.error, retry: progress.refetch };
  if (last) {
    if (last.status !== "completed")
      return { state: "ready" as const, lessonId: last.lesson_id, started: true };
    if (lastLesson.isPending) return { state: "loading" as const };
    // After the last lesson of a course, reopen that lesson (it links back to the course).
    return {
      state: "ready" as const,
      lessonId: lastLesson.data?.next_lesson_id ?? last.lesson_id,
      started: true,
    };
  }
  if (starter.isPending || (starterId && starterCourse.isPending))
    return { state: "loading" as const };
  if (starter.isError)
    return { state: "error" as const, error: starter.error, retry: starter.refetch };
  const first = starterCourse.data?.modules[0]?.lessons[0];
  if (!first) return { state: "empty" as const };
  return { state: "ready" as const, lessonId: first.id, started: false };
}

/** The emerald feature card: the lesson to continue, its course and progress through it. */
export function ContinueLearning({ level }: { level: CefrLevel }) {
  const next = useNextLesson(level);
  const lessonId = next.state === "ready" ? next.lessonId : "";
  const lesson = useLesson(lessonId, Boolean(lessonId));
  const course = useCourse(lesson.data?.course_id ?? "", Boolean(lesson.data));
  const progress = useLessonProgress();

  const shell =
    "flex h-full flex-col rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-raised sm:p-6";
  const heading = (
    <h2 id="continue-title" className="text-2xl font-semibold">
      {next.state === "ready" && !next.started ? "Start learning" : "Continue learning"}
    </h2>
  );

  if (next.state === "error" || lesson.isError) {
    return (
      <section aria-labelledby="continue-title" className="rounded-2xl border bg-card p-5 sm:p-6">
        {heading}
        <ErrorState
          className="mt-4"
          title="Your next lesson didn't load"
          error={next.state === "error" ? next.error : lesson.error}
          onRetry={() => void (next.state === "error" ? next.retry() : lesson.refetch())}
        />
      </section>
    );
  }
  if (next.state === "empty") {
    return (
      <section aria-labelledby="continue-title" className="rounded-2xl border bg-card p-5 sm:p-6">
        {heading}
        <EmptyState
          className="mt-4"
          icon={BookOpenIcon}
          title={`No ${level} course yet`}
          description="Courses for your level appear here once they're published. Browse every level in the meantime."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/courses">Browse courses</Link>
            </Button>
          }
        />
      </section>
    );
  }
  if (next.state === "loading" || lesson.isPending || !lesson.data) {
    return (
      <section aria-labelledby="continue-title" aria-busy="true" className={shell}>
        {heading}
        <Skeleton className="mt-5 h-40 rounded-xl bg-sidebar-accent" />
      </section>
    );
  }

  const data = lesson.data;
  const lessons = course.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completed = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const share = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const started = next.state === "ready" && next.started;

  return (
    <section aria-labelledby="continue-title" className={shell}>
      {heading}
      <div className="mt-5 grid flex-1 gap-5 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <LevelSceneCard
          level={data.cefr_level}
          className="aspect-[16/10] rounded-xl border border-sidebar-border/80 bg-sidebar shadow-raised sm:aspect-auto sm:min-h-48"
        />
        <div className="flex min-w-0 flex-col">
          <p className="text-sm text-sidebar-muted-foreground">{data.course_title}</p>
          <p className="mt-1 font-heading text-xl leading-snug font-semibold">{data.title}</p>
          {lessons.length > 0 && (
            <div className="mt-4 space-y-1.5">
              <div
                role="progressbar"
                aria-label="Course progress"
                aria-valuemin={0}
                aria-valuemax={lessons.length}
                aria-valuenow={done}
                aria-valuetext={`${done} of ${lessons.length} lessons`}
                className="h-2 overflow-hidden rounded-full bg-sidebar-accent"
              >
                <div
                  className="h-full origin-left rounded-full bg-stamp transition-[width] duration-500 motion-safe:animate-fill-bar"
                  style={{ width: `${share}%` }}
                />
              </div>
              <p className="flex justify-between text-xs text-sidebar-muted-foreground">
                <span>
                  {done} of {lessons.length} lessons
                </span>
                <span>{share}%</span>
              </p>
            </div>
          )}
          <div className="mt-auto pt-5">
            <Button asChild variant="stamp" className="w-full rounded-full sm:w-fit">
              <Link href={`/lessons/${data.id}`}>
                {started ? "Continue lesson" : "Start the lesson"}
                <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function isToday(iso: string | null | undefined) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** Today's tasks, each worked out from the learner's own records and linking to the work. */
export function TodayChecklist() {
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const motivation = useMotivation();
  const tasks: { label: string; done: boolean; href: string }[] = [];
  if (progress.data) {
    tasks.push({
      label: "Complete a lesson",
      done: progress.data.items.some((p) => isToday(p.completed_at)),
      href: "/courses",
    });
  }
  if (reviews.data && reviews.data.total_cards > 0) {
    const due = reviews.data.due_now;
    tasks.push({
      label: due > 0 ? `Review ${due} ${due === 1 ? "word" : "words"}` : "Review your words",
      done: due === 0,
      href: "/review",
    });
  }
  if (motivation.data) {
    tasks.push({
      label: `Practise ${motivation.data.today.goal_minutes} minutes`,
      done: motivation.data.today.goal_met,
      href: "/practice",
    });
  }
  if (tasks.length === 0) return null;
  return (
    <ul className="space-y-2.5" aria-label="Today's tasks">
      {tasks.map((task) => (
        <li key={task.label}>
          <Link
            href={task.href}
            className="group flex items-center gap-2.5 rounded-sm text-sm hover:text-foreground"
          >
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full border",
                task.done ? "border-primary bg-primary text-primary-foreground" : "border-input",
              )}
              aria-hidden
            >
              {task.done && <CheckIcon className="size-3" />}
            </span>
            <span className={cn(task.done && "text-muted-foreground")}>{task.label}</span>
            <span className="sr-only">{task.done ? "(done)" : "(to do)"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
