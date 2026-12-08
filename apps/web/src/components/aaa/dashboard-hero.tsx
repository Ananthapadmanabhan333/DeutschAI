"use client";

import { Button } from "@deutschai/ui/button";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowRightIcon,
  ClockIcon,
  CompassIcon,
  FlameIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";

import { PhotoPanel } from "@/components/brand/photo-panel";
import { flameState } from "@/components/learner/dashboard-cards";
import {
  useCourse,
  useCourses,
  useLesson,
  useLessonProgress,
  useMe,
  useMotivation,
  type CefrLevel,
  type Profile,
} from "@/lib/api/queries";
import { levelNames, levelPhoto } from "@/lib/levels";
import { useSeenCount } from "@/lib/use-seen-count";
import { cn } from "@/lib/utils";
import { daysUntil, examLabel, findRoute, formatDate } from "@deutschai/domain";

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

function goalSummary(profile: Profile): string {
  const exam = examLabel(profile.target_exam);
  if (!profile.exam_date) return exam ?? findRoute(profile.route)?.label ?? "Fluency track";
  const days = daysUntil(profile.exam_date);
  const when =
    days > 1
      ? `in ${days} days`
      : days === 1
        ? "tomorrow"
        : days === 0
          ? "today"
          : `on ${formatDate(profile.exam_date)}`;
  return `${exam ?? "Exam"} · ${when}`;
}

/**
 * Cinematic AAA Dashboard Hero:
 * Deep Emerald editorial stage with German architectural diorama backdrop, live CEFR & XP
 * telemetry, and an integrated Continue Learning Mission Panel backed 100% by real user data.
 */
export function DashboardHero({
  profile,
  onToggle3DCity,
  cityOpen,
}: {
  profile: Profile;
  onToggle3DCity: () => void;
  cityOpen: boolean;
}) {
  const me = useMe();
  const motivation = useMotivation();
  const progress = useLessonProgress();

  const currentLevel: CefrLevel = profile.current_level ?? profile.target_level ?? "A1";
  const targetLevel: CefrLevel = profile.target_level ?? "B1";
  const name = profile.display_name;

  // Determine the next or active lesson from live learner progress.
  const sortedProgress = [...(progress.data?.items ?? [])].sort((a, b) =>
    b.last_activity_at.localeCompare(a.last_activity_at),
  );
  const lastActivity = sortedProgress[0];
  const lastLesson = useLesson(
    lastActivity?.lesson_id ?? "",
    lastActivity?.status === "completed",
  );
  const starterCourses = useCourses(currentLevel, 1);
  const starterCourseId = starterCourses.data?.items[0]?.id ?? "";
  const starterCourse = useCourse(starterCourseId, !lastActivity && Boolean(starterCourseId));

  let activeLessonId = "";
  let started = false;
  if (lastActivity) {
    started = true;
    activeLessonId =
      lastActivity.status === "completed"
        ? (lastLesson.data?.next_lesson_id ?? lastActivity.lesson_id)
        : lastActivity.lesson_id;
  } else {
    activeLessonId = starterCourse.data?.modules[0]?.lessons[0]?.id ?? "";
  }

  const activeLesson = useLesson(activeLessonId, Boolean(activeLessonId));
  const activeCourse = useCourse(
    activeLesson.data?.course_id ?? "",
    Boolean(activeLesson.data?.course_id),
  );

  const courseLessons = activeCourse.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completedIds = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const completedInCourse = courseLessons.filter((l) => completedIds.has(l.id)).length;
  const coursePercent = courseLessons.length
    ? Math.round((completedInCourse / courseLessons.length) * 100)
    : 0;

  const xpTotal = motivation.data?.xp_total ?? 0;
  const seenXp = useSeenCount(`xp.${me.data?.user_id ?? "device"}`, xpTotal);
  const streak = motivation.data?.streak;
  const flame = streak ? flameState(streak) : "out";
  const rankLevel = motivation.data?.level?.level ?? 1;
  const rankProgress = Math.round((motivation.data?.level?.progress ?? 0) * 100);

  return (
    <section
      aria-label="Learner command center"
      className="aaa-surface relative overflow-hidden rounded-3xl p-5 sm:p-7 lg:p-8"
    >
      {/* Atmospheric architectural diorama backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <PhotoPanel
          photo={levelPhoto(currentLevel)}
          decorative
          className="absolute inset-y-0 right-0 w-full opacity-35 sm:w-[62%] sm:opacity-45 [mask-image:linear-gradient(to_left,black_38%,transparent_96%)]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 82% 18%, rgba(215,181,109,0.22) 0%, transparent 48%), linear-gradient(95deg, #0D221B 0%, rgba(16,43,35,0.92) 48%, rgba(16,43,35,0.52) 100%)",
          }}
        />
      </div>

      <div className="relative z-10 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.95fr)] lg:items-stretch">
        {/* Left: Editorial Greeting & AAA Telemetry */}
        <div className="flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="aaa-gold-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.16em] uppercase">
                <SparklesIcon className="size-3.5" aria-hidden />
                {currentLevel} · {levelNames[currentLevel]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-3 py-1 text-xs font-medium text-[#DCE7DB]">
                <TargetIcon className="size-3.5 text-terracotta" aria-hidden />
                Goal: {targetLevel} ({goalSummary(profile)})
              </span>
            </div>

            <div>
              <h1 className="font-heading text-3xl leading-[1.08] font-semibold tracking-tight text-[#F7F2E9] sm:text-4xl lg:text-[2.75rem]">
                {name ? `${greeting()}, ${name}.` : `${greeting()}.`}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#DCE7DB]/85 sm:text-base">
                Your German academy command deck. Resume today&apos;s lesson, complete high-value
                daily missions, or enter the living 3D German city.
              </p>
            </div>
          </div>

          {/* Live Telemetry Row */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <TelemetryTile
              icon={FlameIcon}
              iconClass={cn(
                flame === "lit"
                  ? "fill-terracotta/30 text-terracotta"
                  : flame === "waiting"
                    ? "text-terracotta"
                    : "text-[#DCE7DB]/50",
              )}
              label="Streak"
              value={motivation.isPending ? "…" : `${streak?.current ?? 0}d`}
              sub={streak?.status === "done_today" ? "Goal met" : "Active"}
              href="/achievements"
            />
            <TelemetryTile
              icon={ZapIcon}
              iconClass="text-stamp"
              label="Total XP"
              value={motivation.isPending ? "…" : seenXp.toLocaleString("en")}
              sub={`Rank ${rankLevel}`}
              href="/achievements"
            />
            <TelemetryTile
              icon={TrophyIcon}
              iconClass="text-stamp"
              label="Rank Progress"
              value={motivation.isPending ? "…" : `${rankProgress}%`}
              sub={`To Level ${rankLevel + 1}`}
              href="/progress"
            />
            <TelemetryTile
              icon={CompassIcon}
              iconClass="text-[#DCE7DB]"
              label="Completed"
              value={progress.isPending ? "…" : `${completedIds.size}`}
              sub="Lessons done"
              href="/courses"
            />
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="stamp"
              onClick={onToggle3DCity}
              className="rounded-full px-5 font-semibold shadow-raised"
            >
              <CompassIcon className="size-4" aria-hidden />
              {cityOpen ? "Hide Embedded 3D City" : "Launch 3D German City"}
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/20 bg-white/6 text-[#F7F2E9] hover:bg-white/14 hover:text-white"
            >
              <Link href="/world/city">Fullscreen Open World</Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="rounded-full text-[#DCE7DB] hover:bg-white/10 hover:text-[#F7F2E9]"
            >
              <Link href="/settings">Edit Goal</Link>
            </Button>
          </div>
        </div>

        {/* Right: Prominent Continue Learning Panel */}
        <div className="flex flex-col justify-between rounded-2xl border border-stamp/25 bg-[#0A1A15]/80 p-5 shadow-inner backdrop-blur-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
              {started ? "Active Mission · Continue Learning" : "Recommended Start"}
            </span>
            {activeLesson.data && (
              <span className="rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 font-heading text-xs font-semibold text-[#F7F2E9]">
                {activeLesson.data.cefr_level}
              </span>
            )}
          </div>

          {activeLesson.isPending || progress.isPending ? (
            <div className="my-5 space-y-3" aria-busy="true">
              <Skeleton className="h-4 w-36 bg-white/10" />
              <Skeleton className="h-7 w-64 bg-white/10" />
              <Skeleton className="h-12 w-full bg-white/10" />
            </div>
          ) : activeLesson.data ? (
            <div className="my-4 space-y-3.5">
              <div>
                <p className="text-xs font-medium text-[#DCE7DB]/75">
                  {activeLesson.data.course_title} ·{" "}
                  <span lang="de">{activeLesson.data.module_title}</span>
                </p>
                <h2 className="mt-1 font-heading text-2xl leading-snug font-semibold text-[#F7F2E9]">
                  {activeLesson.data.title}
                </h2>
              </div>

              {activeLesson.data.objective && (
                <p className="line-clamp-2 text-xs leading-relaxed text-[#DCE7DB]/85">
                  <span className="font-semibold text-stamp">Objective:</span>{" "}
                  {activeLesson.data.objective}
                </p>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-[#DCE7DB]/80">
                  <span className="inline-flex items-center gap-1.5">
                    <ClockIcon className="size-3.5 text-stamp" aria-hidden />~
                    {activeLesson.data.estimated_minutes} min
                  </span>
                  <span className="font-medium tabular-nums text-[#F7F2E9]">
                    {completedInCourse}/{Math.max(courseLessons.length, 1)} lessons · {coursePercent}
                    %
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Current course progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={coursePercent}
                  className="h-2 overflow-hidden rounded-full bg-white/12"
                >
                  <div
                    className="h-full origin-left rounded-full bg-stamp transition-[width] duration-500 motion-safe:animate-fill-bar"
                    style={{ width: `${coursePercent}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="my-5 space-y-2">
              <h2 className="font-heading text-xl font-semibold text-[#F7F2E9]">
                Choose your first German chapter
              </h2>
              <p className="text-xs leading-relaxed text-[#DCE7DB]/80">
                Explore structured A1–C2 courses, grammar guides, and interactive dialogues.
              </p>
            </div>
          )}

          <div className="pt-2">
            {activeLesson.data ? (
              <Button
                asChild
                variant="stamp"
                className="w-full justify-between rounded-full px-5 font-semibold"
              >
                <Link href={`/lessons/${activeLesson.data.id}`}>
                  <span>{started ? "Continue Lesson" : "Start Lesson"}</span>
                  <ArrowRightIcon className="size-4" aria-hidden />
                </Link>
              </Button>
            ) : (
              <Button
                asChild
                variant="stamp"
                className="w-full justify-between rounded-full px-5 font-semibold"
              >
                <Link href="/courses">
                  <span>Browse A1–C2 Courses</span>
                  <ArrowRightIcon className="size-4" aria-hidden />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function TelemetryTile({
  icon: Icon,
  iconClass,
  label,
  value,
  sub,
  href,
}: {
  icon: typeof FlameIcon;
  iconClass: string;
  label: string;
  value: string;
  sub: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-white/12 bg-white/6 p-3 transition-all hover:border-stamp/45 hover:bg-white/10"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#DCE7DB]/75">{label}</span>
        <Icon className={cn("size-4 shrink-0", iconClass)} aria-hidden />
      </div>
      <p className="mt-1.5 font-heading text-xl leading-none font-semibold text-[#F7F2E9] tabular-nums">
        {value}
      </p>
      <p className="mt-1 truncate text-[11px] text-[#DCE7DB]/65 group-hover:text-stamp">{sub}</p>
    </Link>
  );
}
