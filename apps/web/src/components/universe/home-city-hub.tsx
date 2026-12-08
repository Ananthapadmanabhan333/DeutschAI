"use client";

import { Button } from "@deutschai/ui/button";
import {
  ArrowRightIcon,
  BotIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  FlameIcon,
  GlobeIcon,
  GraduationCapIcon,
  HomeIcon,
  ScrollTextIcon,
  SparklesIcon,
  TargetIcon,
  ZapIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";

import { DashboardWorldHero } from "@/components/world/dashboard-world-hero";
import {
  useCourse,
  useCourses,
  useLesson,
  useLessonProgress,
  useMe,
  useMotivation,
  useReviewStats,
  type CefrLevel,
  type Profile,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { useSeenCount } from "@/lib/use-seen-count";

const LearningProgressPanel = dynamic(
  () => import("@/components/aaa/learning-progress-panel").then((m) => m.LearningProgressPanel),
  { ssr: false },
);
const DailyMissionsBoard = dynamic(
  () => import("@/components/aaa/daily-missions-board").then((m) => m.DailyMissionsBoard),
  { ssr: false },
);

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

/**
 * 3D Home World Hub (`/dashboard`):
 * Opens directly into the full-viewport explorable 3D German City with floating holographic
 * spatial pods for Learner Profile, Active Course Beacon, Daily Goals, and 1-click portals
 * into the 3D Academy Campus, 3D Grammar Room, 3D Vocab Apartment, 3D AI Tutor & 3D Progress Globe.
 */
export function HomeCityHub({ profile }: { profile: Profile }) {
  const me = useMe();
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const [drawer, setDrawer] = useState<"none" | "missions" | "progress">("none");

  const currentLevel: CefrLevel = profile.current_level ?? profile.target_level ?? "A1";
  const targetLevel: CefrLevel = profile.target_level ?? "B1";
  const name = profile.display_name;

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

  const activeLessonId = lastActivity
    ? lastActivity.status === "completed"
      ? (lastLesson.data?.next_lesson_id ?? lastActivity.lesson_id)
      : lastActivity.lesson_id
    : (starterCourse.data?.modules[0]?.lessons[0]?.id ?? "");

  const activeLesson = useLesson(activeLessonId, Boolean(activeLessonId));
  const activeCourse = useCourse(
    activeLesson.data?.course_id ?? "",
    Boolean(activeLesson.data?.course_id),
  );
  const courseLessons = activeCourse.data?.modules.flatMap((m) => m.lessons) ?? [];
  const completedIds = new Set(
    (progress.data?.items ?? []).filter((p) => p.status === "completed").map((p) => p.lesson_id),
  );
  const completedCount = courseLessons.filter((l) => completedIds.has(l.id)).length;
  const coursePct = courseLessons.length
    ? Math.round((completedCount / courseLessons.length) * 100)
    : 0;

  const xpTotal = motivation.data?.xp_total ?? 0;
  const seenXp = useSeenCount(`xp.${me.data?.user_id ?? "device"}`, xpTotal);
  const streak = motivation.data?.streak.current ?? 0;
  const dueWords = reviews.data?.due_now ?? 0;

  const spatialPortals = [
    {
      href: "/courses",
      label: "3D Academy Campus",
      sub: "A1–C2 Buildings",
      icon: GraduationCapIcon,
      color: "#D7B56D",
    },
    {
      href: "/grammar",
      label: "3D Grammar Room",
      sub: "Sentence Structures",
      icon: ScrollTextIcon,
      color: "#8B5CF6",
    },
    {
      href: "/vocabulary",
      label: "3D Vocab Apartment",
      sub: dueWords > 0 ? `${dueWords} words due` : "Interactive Objects",
      icon: HomeIcon,
      color: "#38BDF8",
    },
    {
      href: "/tutor",
      label: "3D AI Tutor",
      sub: "Holographic Coach",
      icon: BotIcon,
      color: "#A78BFA",
    },
    {
      href: "/progress",
      label: "3D Progress Globe",
      sub: `${completedIds.size} lessons done`,
      icon: GlobeIcon,
      color: "#D7B56D",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Floating Spatial Telemetry Strip over the 3D Home City */}
      <section aria-label="3D Home World spatial telemetry" className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Holographic Learner Profile Pod */}
        <div className="holo-pod flex flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.16em] text-sky-300 uppercase">
                <SparklesIcon className="size-3" aria-hidden />
                {currentLevel} · {levelNames[currentLevel]}
              </span>
              <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
                Target {targetLevel}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
              <Link
                href="/achievements"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[#F4F7FB] hover:border-amber-400/50"
              >
                <FlameIcon className="size-3.5 text-[#D7B56D]" aria-hidden />
                {streak}d
              </Link>
              <Link
                href="/achievements"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[#D7B56D] hover:border-amber-400/50"
              >
                <ZapIcon className="size-3.5" aria-hidden />
                {seenXp.toLocaleString("en")} XP
              </Link>
            </div>
          </div>

          <div>
            <h1 className="font-heading text-2xl font-semibold text-[#F4F7FB] sm:text-3xl">
              {name ? `${greeting()}, ${name}` : greeting()} ·{" "}
              <span className="text-[#38BDF8]">DeutschAI 3D City</span>
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#9AA7BD]">
              Walk or drive across 8 German districts, speak with 10 AI residents, or step directly
              into any 3D learning campus building below.
            </p>
          </div>
        </div>

        {/* Floating Active Course & Daily Goal Beacon */}
        <div className="holo-pod flex flex-col justify-between gap-3 rounded-2xl border-violet-400/35 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#D7B56D] uppercase">
              <TargetIcon className="size-3.5" aria-hidden />
              Active Lesson Beacon
            </span>
            {activeLesson.data && (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA7BD]">
                <ClockIcon className="size-3 text-[#38BDF8]" aria-hidden />~
                {activeLesson.data.estimated_minutes} min · {coursePct}%
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-lg font-semibold text-[#F4F7FB]">
                {activeLesson.data ? activeLesson.data.title : "Enter the 3D Academy Campus"}
              </p>
              <p className="truncate text-xs text-[#9AA7BD]">
                {activeLesson.data
                  ? `${activeLesson.data.course_title} · ${activeLesson.data.module_title}`
                  : "Select your A1–C2 pavilion to begin a 3D lesson"}
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-4 text-xs font-semibold text-white hover:opacity-95"
            >
              <Link href={activeLesson.data ? `/lessons/${activeLesson.data.id}` : "/courses"}>
                {activeLesson.data ? "Resume Lesson" : "Open 3D Academy"}
                <ArrowRightIcon className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Centerpiece: Live Playable Full-Stage 3D Home German City */}
      <section aria-label="Interactive 3D German Home City" className="relative">
        <DashboardWorldHero />
      </section>

      {/* Floating Spatial Portal Beacons into Every 3D Realm */}
      <section aria-label="3D Universe Spatial Portals">
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {spatialPortals.map((p) => {
            const Icon = p.icon;
            return (
              <li key={p.href}>
                <Link
                  href={p.href}
                  className="holo-pod group flex h-full items-center gap-3 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-sky-400/60"
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 transition-transform group-hover:scale-105"
                    style={{ color: p.color }}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-heading text-sm font-semibold text-[#F4F7FB]">
                      {p.label}
                    </span>
                    <span className="block truncate text-[11px] text-[#9AA7BD]">{p.sub}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Collapsible Spatial Telemetry Drawers (Missions & 6-Skill Mastery) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDrawer((d) => (d === "missions" ? "none" : "missions"))}
          className="holo-dock inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#F4F7FB] transition-colors hover:border-sky-400/60"
        >
          <TargetIcon className="size-3.5 text-[#D7B56D]" aria-hidden />
          Daily Missions HUD
          {drawer === "missions" ? (
            <ChevronUpIcon className="size-3.5" aria-hidden />
          ) : (
            <ChevronDownIcon className="size-3.5" aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={() => setDrawer((d) => (d === "progress" ? "none" : "progress"))}
          className="holo-dock inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#F4F7FB] transition-colors hover:border-violet-400/60"
        >
          <GlobeIcon className="size-3.5 text-[#38BDF8]" aria-hidden />
          6-Skill Mastery HUD
          {drawer === "progress" ? (
            <ChevronUpIcon className="size-3.5" aria-hidden />
          ) : (
            <ChevronDownIcon className="size-3.5" aria-hidden />
          )}
        </button>
      </div>

      {drawer === "missions" && <DailyMissionsBoard level={currentLevel} />}
      {drawer === "progress" && <LearningProgressPanel level={currentLevel} />}
    </div>
  );
}
