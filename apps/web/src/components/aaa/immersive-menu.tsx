"use client";

import { Button } from "@deutschai/ui/button";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import {
  ArrowRightIcon,
  AwardIcon,
  BookOpenIcon,
  BotIcon,
  BoxIcon,
  ChartColumnIcon,
  CompassIcon,
  FlagIcon,
  FlameIcon,
  FlaskConicalIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  HistoryIcon,
  LanguagesIcon,
  LayersIcon,
  ListRestartIcon,
  MapIcon,
  MicIcon,
  PenLineIcon,
  ScrollTextIcon,
  SettingsIcon,
  TargetIcon,
  UserRoundIcon,
  XIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  useInsights,
  useLessonProgress,
  useMistakeSummary,
  useMotivation,
  useRecommendations,
  useReviewStats,
  type CefrLevel,
  type Me,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { cn } from "@/lib/utils";
import { examLabel } from "@deutschai/domain";

type MenuTab = "journey" | "tasks" | "analytics" | "profile" | "activities" | "settings";

const TABS: { id: MenuTab; label: string; sub: string; icon: LucideIcon }[] = [
  { id: "journey", label: "Learning Journey", sub: "World & Map", icon: MapIcon },
  { id: "tasks", label: "Learning Tasks", sub: "Missions", icon: FlagIcon },
  { id: "analytics", label: "Learning Analytics", sub: "Statistics", icon: ChartColumnIcon },
  { id: "profile", label: "Learner Profile", sub: "Identity & Rank", icon: UserRoundIcon },
  { id: "activities", label: "Practice Missions", sub: "Studios", icon: CompassIcon },
  { id: "settings", label: "Settings", sub: "System", icon: SettingsIcon },
];

const CEFR_TRACK: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/**
 * GTA-V-Inspired Full-Screen Command & Pause Menu (`Esc`):
 * Reimagines AAA pause-menu horizontal navigation in DeutschAI's Dark Emerald & Champagne Gold
 * European editorial aesthetic, coexisting smoothly alongside standard web navigation.
 */
export function ImmersiveMenu({
  account,
  onClose,
}: {
  account: Me | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<MenuTab>("journey");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        setTab((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + 1) % TABS.length]!.id);
      } else if (e.key === "ArrowLeft") {
        setTab((cur) => TABS[(TABS.findIndex((t) => t.id === cur) - 1 + TABS.length) % TABS.length]!.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const level: CefrLevel = account?.profile?.current_level ?? "A1";
  const target: CefrLevel = account?.profile?.target_level ?? "B1";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DeutschAI Command Menu"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#080B12]/96 text-[#F4F7FB] backdrop-blur-xl motion-safe:animate-enter"
    >
      {/* Top Bar: Identity + Close */}
      <div className="border-b border-sky-400/20 bg-[#0E121B]/95 px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="aaa-gold-pill rounded-full px-3 py-1 font-heading text-xs font-semibold tracking-[0.18em] uppercase">
              DeutschAI · Command
            </span>
            <span className="hidden text-xs text-[#DCE7DB]/70 sm:inline">
              Use ← / → arrows to switch tabs · Esc to return
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/6 px-3.5 text-xs font-semibold text-[#F7F2E9] transition-colors hover:border-stamp hover:bg-white/14"
          >
            <XIcon className="size-4" aria-hidden />
            Resume
          </button>
        </div>

        {/* AAA Horizontal Pause-Menu Tab Strip */}
        <div
          role="tablist"
          aria-label="Command menu sections"
          className="no-scrollbar mx-auto mt-3.5 flex max-w-6xl gap-1.5 overflow-x-auto pb-0.5"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all",
                  active
                    ? "border-stamp bg-stamp text-[#102B23] shadow-raised"
                    : "border-white/10 bg-white/5 text-[#DCE7DB] hover:border-stamp/40 hover:bg-white/10",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <div>
                  <span className="block text-xs leading-tight font-semibold whitespace-nowrap">
                    {t.label}
                  </span>
                  <span
                    className={cn(
                      "block text-[10px] leading-tight whitespace-nowrap",
                      active ? "text-[#102B23]/75" : "text-[#DCE7DB]/60",
                    )}
                  >
                    {t.sub}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Stage */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">
          {tab === "journey" && <JourneyTab level={level} target={target} onClose={onClose} />}
          {tab === "tasks" && <TasksTab onClose={onClose} />}
          {tab === "analytics" && <AnalyticsTab level={level} onClose={onClose} />}
          {tab === "profile" && <ProfileTab account={account} onClose={onClose} />}
          {tab === "activities" && <ActivitiesTab onClose={onClose} />}
          {tab === "settings" && <SettingsTab onClose={onClose} />}
        </div>
      </div>
    </div>
  );
}

function JourneyTab({
  level,
  target,
  onClose,
}: {
  level: CefrLevel;
  target: CefrLevel;
  onClose: () => void;
}) {
  const curIdx = CEFR_TRACK.indexOf(level);
  const tgtIdx = CEFR_TRACK.indexOf(target);

  const worlds = [
    {
      href: "/world/city",
      title: "3D Open-World German City",
      desc: "Walk or drive an Elektro-Auto across 8 German districts & talk to 10 AI residents.",
      badge: "Playable 3D",
      icon: CompassIcon,
    },
    {
      href: "/courses/map",
      title: "3D CEFR World Map",
      desc: "Fly across A1 Alpine Village to C1 University Hill with live course beacons.",
      badge: "World Map",
      icon: MapIcon,
    },
    {
      href: "/vocabulary/rooms",
      title: "3D Vocabulary Rooms",
      desc: "Inspect Kitchen, Restaurant & City Square objects in interactive 3D.",
      badge: "3D Rooms",
      icon: BoxIcon,
    },
    {
      href: "/academy",
      title: "DeutschAI Academy (A1–C2)",
      desc: "71-course syllabus, 12-field Grammar KB, and Goethe/telc/TestDaF exam matrix.",
      badge: "A1–C2",
      icon: GraduationCapIcon,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
          CEFR Progression Roadmap
        </p>
        <h2 className="mt-1 font-heading text-3xl font-semibold">Your German Learning Journey</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CEFR_TRACK.map((lvl, idx) => {
            const isCurrent = lvl === level;
            const isTarget = lvl === target;
            const passed = idx < curIdx;
            return (
              <Link
                key={lvl}
                href="/courses"
                onClick={onClose}
                className={cn(
                  "rounded-2xl border p-4 transition-all hover:-translate-y-0.5",
                  isCurrent
                    ? "border-stamp bg-stamp/18 shadow-raised"
                    : passed
                      ? "border-success/40 bg-success/10"
                      : isTarget
                        ? "border-terracotta/50 bg-terracotta/12"
                        : "border-white/12 bg-white/5 hover:border-white/30",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-heading text-2xl font-semibold">{lvl}</span>
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-stamp">
                    {isCurrent
                      ? "Active"
                      : isTarget
                        ? "Goal"
                        : passed
                          ? "Passed"
                          : idx <= tgtIdx
                            ? "Track"
                            : "Mastery"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#DCE7DB]/80">{levelNames[lvl]}</p>
              </Link>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
          Immersive 3D &amp; Academy Portals
        </p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {worlds.map((w) => {
            const Icon = w.icon;
            return (
              <Link
                key={w.href}
                href={w.href}
                onClick={onClose}
                className="group flex items-start gap-4 rounded-2xl border border-white/14 bg-white/5 p-5 transition-all hover:border-stamp hover:bg-white/10"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-stamp/15 text-stamp">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-xl font-semibold">{w.title}</h3>
                    <span className="rounded-full border border-stamp/40 px-2 py-0.5 text-[10px] font-semibold text-stamp">
                      {w.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#DCE7DB]/75">{w.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TasksTab({ onClose }: { onClose: () => void }) {
  const recs = useRecommendations();
  const reviews = useReviewStats();
  const motivation = useMotivation();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
            Priority Learning Tasks
          </p>
          <h2 className="mt-1 font-heading text-3xl font-semibold">Active Missions &amp; Next Steps</h2>
        </div>
        <Button asChild variant="stamp" size="sm" className="rounded-full">
          <Link href="/practice" onClick={onClose}>
            Launch Focused Practice
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <p className="text-xs text-[#DCE7DB]/70">Today&apos;s Study Goal</p>
          <p className="mt-1 font-heading text-3xl font-semibold tabular-nums">
            {motivation.data?.today.minutes ?? 0}/{motivation.data?.today.goal_minutes ?? 10} min
          </p>
          <p className="mt-1 text-xs text-stamp">
            {motivation.data?.today.goal_met ? "Daily goal achieved" : "Keep going to light your streak"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <p className="text-xs text-[#DCE7DB]/70">Spaced Repetition Due</p>
          <p className="mt-1 font-heading text-3xl font-semibold tabular-nums">
            {reviews.data?.due_now ?? 0} words
          </p>
          <Link
            href="/review"
            onClick={onClose}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-stamp hover:underline"
          >
            Open Flashcard Deck →
          </Link>
        </div>
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <p className="text-xs text-[#DCE7DB]/70">AI Recommendations</p>
          <p className="mt-1 font-heading text-3xl font-semibold tabular-nums">
            {recs.data?.length ?? 0} queued
          </p>
          <Link
            href="/dashboard"
            onClick={onClose}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-stamp hover:underline"
          >
            View on Command Deck →
          </Link>
        </div>
      </div>

      {recs.data && recs.data.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {recs.data.slice(0, 6).map((r) => (
            <li key={`${r.kind}-${r.title}`}>
              <Link
                href={r.href || "/practice"}
                onClick={onClose}
                className="flex items-start justify-between gap-3 rounded-2xl border border-white/12 bg-white/5 p-4 transition-colors hover:border-stamp hover:bg-white/10"
              >
                <div>
                  <p className="font-heading text-lg font-semibold">{r.title}</p>
                  <p className="mt-1 text-xs text-[#DCE7DB]/75">{r.reason}</p>
                </div>
                <ArrowRightIcon className="mt-1 size-4 shrink-0 text-stamp" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AnalyticsTab({ level, onClose }: { level: CefrLevel; onClose: () => void }) {
  const insights = useInsights();
  const progress = useLessonProgress();
  const mistakes = useMistakeSummary();
  const done =
    insights.data?.activity.lessons_completed ??
    (progress.data?.items.filter((p) => p.status === "completed").length ?? 0);
  const total = Math.max(done + (insights.data?.forecast.remaining_lessons ?? 0), 1);
  const share = Math.round((done / total) * 100);
  const unresolved = (mistakes.data ?? []).reduce((s, m) => s + m.unresolved, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
            Verified Telemetry
          </p>
          <h2 className="mt-1 font-heading text-3xl font-semibold">Learning Analytics</h2>
        </div>
        <Button asChild variant="stamp" size="sm" className="rounded-full">
          <Link href="/progress" onClick={onClose}>
            Open Full Analytics Page
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-stamp/25 bg-white/5 p-6 text-center">
          <ProgressRing value={done} max={total} size={136} thickness={10} label="CEFR Progress">
            <span className="leading-none">
              <span className="block font-heading text-4xl font-semibold">{level}</span>
              <span className="mt-1 block text-xs text-stamp tabular-nums">{share}%</span>
            </span>
          </ProgressRing>
          <p className="mt-3 text-xs text-[#DCE7DB]/80">
            {done} lessons · {unresolved} open mistake{unresolved === 1 ? "" : "s"}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(insights.data?.skills ?? []).map((s) => (
            <div key={s.key} className="rounded-2xl border border-white/12 bg-white/5 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">{s.title}</span>
                <span className="font-heading text-stamp tabular-nums">
                  {s.estimate_percent === null ? "—" : `${s.estimate_percent}%`}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-stamp"
                  style={{ width: `${s.estimate_percent ?? 6}%` }}
                />
              </div>
            </div>
          ))}
          {(insights.data?.skills ?? []).length === 0 && (
            <div className="col-span-full rounded-2xl border border-white/12 bg-white/5 p-6 text-sm text-[#DCE7DB]/80">
              Complete exercises in Reading, Listening, Speaking and Writing to unlock your live
              CEFR skill radar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({ account, onClose }: { account: Me | null; onClose: () => void }) {
  const motivation = useMotivation();
  const profile = account?.profile;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
          Learner Dossier
        </p>
        <h2 className="mt-1 font-heading text-3xl font-semibold">
          {profile?.display_name || "DeutschAI Learner"}
        </h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <ZapIcon className="size-5 text-stamp" aria-hidden />
          <p className="mt-3 text-xs text-[#DCE7DB]/70">Total Experience</p>
          <p className="font-heading text-3xl font-semibold tabular-nums">
            {(motivation.data?.xp_total ?? 0).toLocaleString("en")} XP
          </p>
        </div>
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <AwardIcon className="size-5 text-stamp" aria-hidden />
          <p className="mt-3 text-xs text-[#DCE7DB]/70">Academy Rank</p>
          <p className="font-heading text-3xl font-semibold">
            Level {motivation.data?.level?.level ?? 1}
          </p>
        </div>
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <FlameIcon className="size-5 text-terracotta" aria-hidden />
          <p className="mt-3 text-xs text-[#DCE7DB]/70">Current Streak</p>
          <p className="font-heading text-3xl font-semibold tabular-nums">
            {motivation.data?.streak.current ?? 0} days
          </p>
        </div>
        <div className="rounded-2xl border border-white/14 bg-white/5 p-5">
          <TargetIcon className="size-5 text-stamp" aria-hidden />
          <p className="mt-3 text-xs text-[#DCE7DB]/70">Target Certification</p>
          <p className="font-heading text-xl font-semibold">
            {profile?.target_level ?? "B1"} · {examLabel(profile?.target_exam ?? null) ?? "Fluency"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="stamp" className="rounded-full">
          <Link href="/achievements" onClick={onClose}>
            Achievements &amp; Quests
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="rounded-full border-white/20 bg-white/6 text-[#F7F2E9] hover:bg-white/14"
        >
          <Link href="/settings" onClick={onClose}>
            Edit Profile &amp; Goal
          </Link>
        </Button>
      </div>
    </div>
  );
}

function ActivitiesTab({ onClose }: { onClose: () => void }) {
  const studios = [
    { href: "/courses", label: "Courses (A1–C2)", desc: "Structured CEFR chapters & modules", icon: BookOpenIcon },
    { href: "/grammar", label: "Grammar Academy", desc: "11 categories, rules & interactive drills", icon: ScrollTextIcon },
    { href: "/vocabulary", label: "Vocabulary Studio", desc: "3D flashcards, articles & collections", icon: LanguagesIcon },
    { href: "/tutor", label: "AI Tutor", desc: "Learning & Immersion Mode German dialogue", icon: BotIcon },
    { href: "/speaking", label: "Speaking Studio", desc: "Pronunciation & spoken role-play", icon: MicIcon },
    { href: "/listening", label: "Listening Lab", desc: "Authentic German audio dialogues", icon: HeadphonesIcon },
    { href: "/writing", label: "Writing Studio", desc: "Letters, emails & rubric evaluation", icon: PenLineIcon },
    { href: "/exams", label: "Mock Exams", desc: "Goethe & telc timed simulations", icon: GraduationCapIcon },
    { href: "/review", label: "SRS Flashcards", desc: "Spaced repetition recall deck", icon: LayersIcon },
    { href: "/lab", label: "Reference Lab", desc: "Der/Die/Das & verb conjugator", icon: FlaskConicalIcon },
    { href: "/mistakes", label: "Mistake Log", desc: "Review & resolve recurring errors", icon: ListRestartIcon },
    { href: "/history", label: "Practice History", desc: "Recent sessions & completions", icon: HistoryIcon },
  ];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
          All Learning Studios
        </p>
        <h2 className="mt-1 font-heading text-3xl font-semibold">Practice Missions</h2>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {studios.map((s) => {
          const Icon = s.icon;
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                onClick={onClose}
                className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/5 p-4 transition-all hover:border-stamp hover:bg-white/10"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-stamp/15 text-stamp">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="font-heading text-base font-semibold">{s.label}</p>
                  <p className="truncate text-xs text-[#DCE7DB]/70">{s.desc}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SettingsTab({ onClose }: { onClose: () => void }) {
  const links = [
    { href: "/settings", label: "Profile, CEFR Goal & Motion/3D Settings", desc: "Adjust target level, exam date, reminders, and WebGL quality." },
    { href: "/notifications", label: "Notifications Center", desc: "Review streak updates, milestones and reminders." },
    { href: "/history", label: "Activity & Session Log", desc: "Inspect your complete DeutschAI learning history." },
    { href: "/plans", label: "Free Open Access Details", desc: "Every DeutschAI course, 3D world and AI tutor feature is 100% free." },
  ];
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
          System &amp; Preferences
        </p>
        <h2 className="mt-1 font-heading text-3xl font-semibold">Settings</h2>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onClose}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/12 bg-white/5 p-5 transition-all hover:border-stamp hover:bg-white/10"
            >
              <div>
                <p className="font-heading text-lg font-semibold">{item.label}</p>
                <p className="mt-1 text-xs text-[#DCE7DB]/75">{item.desc}</p>
              </div>
              <ArrowRightIcon className="size-4 shrink-0 text-stamp" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
