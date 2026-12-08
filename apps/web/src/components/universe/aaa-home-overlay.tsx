"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  CheckCircle2Icon,
  CompassIcon,
  FlameIcon,
  GlobeIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  LayersIcon,
  MicIcon,
  PenLineIcon,
  ScrollTextIcon,
  StarIcon,
} from "lucide-react";
import Link from "next/link";

import type { StudioDestination } from "@/components/universe/studio-drawers";
import type { CefrLevel } from "@/lib/api/queries";
import type { EvidenceMasteryState } from "@/lib/learning-studios";
import type { ProgressUniverseSnapshot } from "@/lib/universe";
import { cn } from "@/lib/utils";

const CEFR_LABELS: Record<CefrLevel, string> = {
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper-Int.",
  C1: "Advanced",
  C2: "Proficiency",
};

function getGermanGreeting(): string {
  if (typeof window === "undefined") return "Guten Tag!";
  const h = new Date().getHours();
  if (h < 12) return "Guten Morgen!";
  if (h < 18) return "Guten Tag!";
  return "Guten Abend!";
}

interface DestinationCard {
  id: StudioDestination;
  title: string;
  subtitle: string;
  accent: string;
  glow: string;
  biasX: number;
  icon: typeof GraduationCapIcon;
  visual: "academy" | "grammar" | "vocab" | "tutor" | "globe" | "city";
}

const SIX_DESTINATIONS: readonly DestinationCard[] = [
  {
    id: "academy",
    title: "Academy",
    subtitle: "Structured Courses from A1 to C2",
    accent: "#EAC36F",
    glow: "rgba(234,195,111,0.35)",
    biasX: -0.9,
    icon: GraduationCapIcon,
    visual: "academy",
  },
  {
    id: "grammar",
    title: "Grammar",
    subtitle: "Master the Rules with Examples",
    accent: "#EAC36F",
    glow: "rgba(234,195,111,0.3)",
    biasX: -0.55,
    icon: ScrollTextIcon,
    visual: "grammar",
  },
  {
    id: "vocab",
    title: "Vocabulary",
    subtitle: "Build Your Word Power",
    accent: "#55E5FF",
    glow: "rgba(85,229,255,0.35)",
    biasX: -0.18,
    icon: LayersIcon,
    visual: "vocab",
  },
  {
    id: "tutor",
    title: "AI Tutor",
    subtitle: "Your Personal German Teacher",
    accent: "#947CFF",
    glow: "rgba(148,124,255,0.38)",
    biasX: 0.18,
    icon: BotIcon,
    visual: "tutor",
  },
  {
    id: "globe",
    title: "Learning Globe",
    subtitle: "Track Skills & Explore Progress",
    accent: "#35A8FF",
    glow: "rgba(53,168,255,0.38)",
    biasX: 0.55,
    icon: GlobeIcon,
    visual: "globe",
  },
  {
    id: "city",
    title: "Practice World",
    subtitle: "Real-Life Scenarios & Missions",
    accent: "#EAC36F",
    glow: "rgba(234,195,111,0.34)",
    biasX: 0.9,
    icon: CompassIcon,
    visual: "city",
  },
];

const QUICK_SKILLS: readonly {
  id: "speaking" | "listening" | "reading" | "writing";
  label: string;
  icon: typeof MicIcon;
}[] = [
  { id: "speaking", label: "Speaking", icon: MicIcon },
  { id: "listening", label: "Listening", icon: HeadphonesIcon },
  { id: "reading", label: "Reading", icon: BookOpenIcon },
  { id: "writing", label: "Writing", icon: PenLineIcon },
];

export function AaaHomeOverlay({
  level,
  snapshot,
  evidence,
  completedMissions,
  onNavigate,
  onOpenMission,
  onHoverBias,
}: {
  level: CefrLevel;
  snapshot: ProgressUniverseSnapshot;
  evidence: EvidenceMasteryState;
  completedMissions: readonly string[];
  onNavigate: (dest: StudioDestination, contextTopic?: string, openDrawer?: boolean) => void;
  onOpenMission: (missionId?: string) => void;
  onHoverBias: (biasX: number) => void;
}) {
  const greeting = getGermanGreeting();
  const levelLabel = CEFR_LABELS[level];

  const skillPercent = (key: string): number => {
    const sat = snapshot.satellites.find((s) => s.key === key);
    if (sat) return sat.percent;
    return 0;
  };

  const skills: {
    key: string;
    label: string;
    percent: number;
    dest: StudioDestination;
    icon: typeof BookOpenIcon;
    barClass: string;
  }[] = [
    {
      key: "grammar",
      label: "Grammar",
      percent: skillPercent("grammar"),
      dest: "grammar",
      icon: ScrollTextIcon,
      barClass: "from-[#35A8FF] to-[#55E5FF]",
    },
    {
      key: "listening",
      label: "Listening",
      percent: skillPercent("listening"),
      dest: "listening",
      icon: HeadphonesIcon,
      barClass: "from-[#EAC36F] to-[#F59E0B]",
    },
    {
      key: "vocabulary",
      label: "Vocabulary",
      percent: skillPercent("vocabulary"),
      dest: "vocab",
      icon: LayersIcon,
      barClass: "from-[#35A8FF] to-[#947CFF]",
    },
    {
      key: "reading",
      label: "Reading",
      percent: skillPercent("reading"),
      dest: "reading",
      icon: BookOpenIcon,
      barClass: "from-[#EAC36F] to-[#34D399]",
    },
    {
      key: "speaking",
      label: "Speaking",
      percent: skillPercent("speaking"),
      dest: "speaking",
      icon: MicIcon,
      barClass: "from-[#55E5FF] to-[#EAC36F]",
    },
    {
      key: "writing",
      label: "Writing",
      percent: skillPercent("writing"),
      dest: "writing",
      icon: PenLineIcon,
      barClass: "from-[#34D399] to-[#55E5FF]",
    },
  ];

  // Calculate real overall mastery strictly from verified skills (never fabricated!)
  const realOverall = Math.round(
    skills.reduce((sum, s) => sum + s.percent, 0) / Math.max(1, skills.length),
  );
  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - realOverall / 100);

  // Determine real next lesson based on completed grammar/skill evidence
  const nextLesson = !evidence.completedGrammarIds.includes("gram-a1-articles")
    ? {
        title: "Der Akkusativ & Articles",
        meta: `Grammar · ${level} · 8 min`,
        dest: "grammar" as StudioDestination,
        topicId: "gram-a1-articles",
      }
    : !evidence.completedGrammarIds.includes("gram-a1-cases")
      ? {
          title: "Die vier Fälle (Cases)",
          meta: `Grammar · ${level} · 10 min`,
          dest: "grammar" as StudioDestination,
          topicId: "gram-a1-cases",
        }
      : {
          title: `${level} Core Academy Track`,
          meta: `Academy · ${level} · 12 min`,
          dest: "academy" as StudioDestination,
          topicId: undefined,
        };

  const coffeeDone = completedMissions.includes("mission-order-coffee");

  return (
    <div className="pointer-events-none relative z-10 flex size-full flex-col justify-between overflow-y-auto px-3 pt-18 pb-3 sm:px-6 sm:pt-20">
      {/* UPPER ROW: Left Greeting & Next Lesson + Right Live Progress Ring (Center left open for 3D Berlin Skyline!) */}
      <div className="mx-auto flex w-full max-w-[1380px] flex-col justify-between gap-4 lg:flex-row lg:items-start">
        {/* Left: Welcome Greeting + Next Lesson Card */}
        <div className="pointer-events-auto flex max-w-md flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden
              className="mt-1 inline-flex size-7 shrink-0 flex-col overflow-hidden rounded-full border border-white/25 shadow-md"
            >
              <span className="h-1/3 w-full bg-[#111111]" />
              <span className="h-1/3 w-full bg-[#DD0000]" />
              <span className="h-1/3 w-full bg-[#FFCE00]" />
            </span>
            <div>
              <h1 className="font-heading text-2xl leading-tight font-semibold tracking-tight text-[#F5F7FF] drop-shadow-[0_2px_16px_rgba(8,15,32,0.9)] sm:text-3xl">
                {greeting}
              </h1>
              <p className="text-xs font-medium text-[#DCE7F8]/90 drop-shadow sm:text-sm">
                Ready to master German today?
              </p>
            </div>
          </div>

          {/* Translucent Glowing "Your Next Lesson" Pod */}
          <div className="rounded-2xl border border-[#35A8FF]/45 bg-[#080F20]/76 p-3.5 shadow-[0_12px_40px_rgba(8,15,32,0.65)] backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#55E5FF]/40 bg-gradient-to-br from-[#35A8FF]/30 to-[#947CFF]/30 shadow-inner">
                <BookOpenIcon className="size-6 text-[#55E5FF]" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold tracking-[0.14em] text-[#55E5FF] uppercase">
                  Your Next Lesson
                </p>
                <p lang="de" className="truncate font-heading text-base font-semibold text-[#F5F7FF]">
                  {nextLesson.title}
                </p>
                <p className="text-[11px] text-[#9AA7BD]">{nextLesson.meta}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(nextLesson.dest, nextLesson.topicId, true)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-[#EAC36F] to-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#080F20] shadow-[0_0_20px_rgba(234,195,111,0.45)] transition-transform hover:scale-105"
              >
                Continue
                <ArrowRightIcon className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {/* Right: "Your Progress" Holographic Ring Card */}
        <div className="pointer-events-auto w-full max-w-xs self-start rounded-2xl border border-[#35A8FF]/40 bg-[#080F20]/76 p-3.5 shadow-[0_12px_40px_rgba(8,15,32,0.65)] backdrop-blur-xl lg:self-auto">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#DCE7F8]">Your Progress</p>
            <button
              type="button"
              onClick={() => onNavigate("globe", undefined, true)}
              className="cursor-pointer text-[10px] font-semibold text-[#55E5FF] hover:underline"
            >
              Details →
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-3.5">
            <div className="relative grid size-[72px] shrink-0 place-items-center">
              <svg viewBox="0 0 72 72" className="size-full -rotate-90" aria-hidden>
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="url(#deutschaiRing)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
                <defs>
                  <linearGradient id="deutschaiRing" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#35A8FF" />
                    <stop offset="50%" stopColor="#55E5FF" />
                    <stop offset="100%" stopColor="#34D399" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute font-heading text-base font-bold text-[#F5F7FF]">
                {realOverall}%
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="font-heading text-base font-bold text-[#F5F7FF]">{level}</p>
                <p className="text-[11px] text-[#9AA7BD]">{levelLabel}</p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#EAC36F]">
                <FlameIcon className="size-3.5 text-[#F59E0B]" aria-hidden />
                <span>
                  {snapshot.streakDays} {snapshot.streakDays === 1 ? "Day" : "Days"} Streak
                </span>
              </div>
            </div>

            {/* Mini Real Activity Bars */}
            <div className="flex h-12 items-end gap-1" aria-hidden>
              {skills.slice(0, 4).map((s) => (
                <span
                  key={s.key}
                  className="w-2 rounded-t bg-gradient-to-t from-[#35A8FF] to-[#55E5FF]"
                  style={{ height: `${Math.max(18, s.percent)}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* LOWER STAGE: 6 Floating 3D Destinations + Bottom Row (Quick Access, Skills, Today's Mission, Gateway) */}
      <div className="mx-auto mt-auto flex w-full max-w-[1380px] flex-col gap-3 pt-4">
        {/* 6 FLOATING 3D DESTINATION PORTALS */}
        <section aria-label="6 Interactive 3D Learning Destinations" className="pointer-events-auto">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {SIX_DESTINATIONS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onMouseEnter={() => onHoverBias(card.biasX)}
                  onMouseLeave={() => onHoverBias(0)}
                  onClick={() => onNavigate(card.id, undefined, false)}
                  className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#35A8FF]/35 bg-[#080F20]/82 text-left shadow-[0_12px_34px_rgba(4,8,20,0.72)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-1 hover:border-[#EAC36F]/80"
                >
                  {/* Bespoke 3D Destination Preview Header */}
                  <DestinationPreviewArtwork kind={card.visual} accent={card.accent} />

                  {/* Floating Emblem Badge */}
                  <div className="relative flex flex-1 flex-col justify-between p-3 pt-4">
                    <span
                      className="absolute -top-4 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border bg-[#080F20] shadow-lg"
                      style={{ borderColor: card.accent, boxShadow: `0 0 14px ${card.glow}` }}
                      aria-hidden
                    >
                      <Icon className="size-4" style={{ color: card.accent }} />
                    </span>

                    <div className="text-center">
                      <h2 className="font-heading text-sm font-semibold text-[#F5F7FF] sm:text-base">
                        {card.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#9AA7BD] sm:text-[11px]">
                        {card.subtitle}
                      </p>
                    </div>

                    <span
                      className="mt-2 self-end grid size-6 place-items-center rounded-full border border-[#EAC36F]/70 bg-[#EAC36F]/15 text-[#EAC36F] transition-transform group-hover:translate-x-0.5 group-hover:bg-[#EAC36F] group-hover:text-[#080F20]"
                      aria-hidden
                    >
                      <ArrowRightIcon className="size-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* BOTTOM FUNCTIONAL SPATIAL BAR: Quick Access | Skills Overview | Today's Mission | Gateway */}
        <div className="pointer-events-auto grid gap-2.5 lg:grid-cols-[1.05fr_1.45fr_1.15fr_0.75fr]">
          {/* 1. Quick Access (Speaking / Listening / Reading / Writing) */}
          <div className="rounded-2xl border border-[#35A8FF]/35 bg-[#080F20]/82 p-3 backdrop-blur-xl">
            <p className="text-[11px] font-semibold tracking-wide text-[#DCE7F8]">Quick Access</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {QUICK_SKILLS.map((sk) => {
                const Icon = sk.icon;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => onNavigate(sk.id, undefined, true)}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-white/10 bg-[#151C2B]/80 px-1.5 py-2 text-center transition-all hover:border-[#55E5FF]/70 hover:bg-[#35A8FF]/15"
                  >
                    <span className="grid size-8 place-items-center rounded-full border border-[#35A8FF]/45 bg-[#080F20] text-[#55E5FF]">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="text-[10px] font-medium text-[#DCE7F8]">{sk.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Your Skills Overview (Real Verified Mastery Bars — Never Fabricated) */}
          <div className="rounded-2xl border border-[#35A8FF]/35 bg-[#080F20]/82 p-3 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-[#DCE7F8]">
                Your Skills Overview
              </p>
              <span className="text-[10px] text-[#9AA7BD]">Verified progress</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
              {skills.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => onNavigate(s.dest, undefined, true)}
                    className="group flex cursor-pointer items-center gap-2 text-left"
                  >
                    <Icon className="size-3.5 shrink-0 text-[#55E5FF]" aria-hidden />
                    <span className="w-16 shrink-0 truncate text-[11px] font-medium text-[#DCE7F8] group-hover:text-[#F5F7FF]">
                      {s.label}
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span
                        className={cn("block h-full rounded-full bg-gradient-to-r", s.barClass)}
                        style={{ width: `${Math.max(4, s.percent)}%` }}
                      />
                    </span>
                    <span className="w-7 shrink-0 text-right font-mono text-[10px] font-bold text-[#F5F7FF]">
                      {s.percent}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Today's Mission (Real 5-Step Interactive Mission) */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAC36F]/45 bg-[#080F20]/84 p-3 backdrop-blur-xl">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-[#EAC36F] uppercase">
                Today&apos;s Mission · Berlin Café
              </p>
              <p className="mt-0.5 truncate font-heading text-sm font-semibold text-[#F5F7FF]">
                Order a coffee in German
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#EAC36F]">
                {coffeeDone ? (
                  <>
                    <CheckCircle2Icon className="size-3.5 text-emerald-400" aria-hidden />
                    <span className="text-emerald-300">Completed · Replay</span>
                  </>
                ) : (
                  <>
                    <StarIcon className="size-3.5" aria-hidden />
                    100 XP · 5 Objectives
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenMission("mission-order-coffee")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-[#EAC36F] to-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#080F20] shadow-[0_0_18px_rgba(234,195,111,0.4)] transition-transform hover:scale-105"
            >
              Start Mission
              <ArrowRightIcon className="size-3.5" aria-hidden />
            </button>
          </div>

          {/* 4. DeutschAI Gateway Badge */}
          <Link
            href="/play"
            className="hidden flex-col justify-between overflow-hidden rounded-2xl border border-[#35A8FF]/35 bg-gradient-to-br from-[#080F20]/90 via-[#111B33]/90 to-[#1B1F3A]/90 p-3 backdrop-blur-xl transition-colors hover:border-[#EAC36F]/60 lg:flex"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-heading text-sm font-bold text-[#F5F7FF]">
                  Deutsch<span className="text-[#EAC36F]">AI</span>
                </p>
                <p className="text-[10px] leading-tight text-[#9AA7BD]">
                  Your Gateway to Germany
                </p>
              </div>
              <span className="text-[10px] font-bold text-[#55E5FF]">3D ↗</span>
            </div>
            <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full">
              <span className="w-1/3 bg-[#111111]" />
              <span className="w-1/3 bg-[#DD0000]" />
              <span className="w-1/3 bg-[#EAC36F]" />
            </div>
          </Link>
        </div>

        {/* ULTRA-SLIM BOTTOM STATUS BAR */}
        <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-[#9AA7BD]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#F5F7FF]">
              {level} · {levelLabel}
            </span>
            <span aria-hidden>|</span>
            <span>{realOverall}% Complete</span>
            <span className="hidden sm:inline" aria-hidden>
              ·
            </span>
            <span className="hidden sm:inline">100% Free Open Access</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden font-heading italic text-[#DCE7F8] md:inline">
              Lerne Deutsch. Erlebe mehr.
            </span>
            <Link href="/privacy" className="hover:text-[#F5F7FF]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#F5F7FF]">
              Terms
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

/**
 * Crisp Architectural & Holographic Preview Art inside each of the 6 Floating 3D Destination Cards.
 */
function DestinationPreviewArtwork({
  kind,
  accent,
}: {
  kind: DestinationCard["visual"];
  accent: string;
}) {
  if (kind === "academy") {
    return (
      <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#1A2648] via-[#1B223B] to-[#080F20]">
        <svg viewBox="0 0 200 80" className="size-full" aria-hidden>
          <circle cx="155" cy="18" r="24" fill="#EAC36F" opacity="0.22" />
          <polygon points="35,44 100,18 165,44" fill="#2A3452" stroke="#EAC36F" strokeWidth="1.2" />
          <rect x="44" y="44" width="112" height="32" fill="#18223A" />
          {[58, 76, 94, 112, 130, 146].map((x) => (
            <rect key={x} x={x} y="47" width="6" height="26" fill="#EAC36F" opacity="0.72" />
          ))}
        </svg>
      </div>
    );
  }
  if (kind === "grammar") {
    return (
      <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#2B204A] via-[#26203E] to-[#080F20]">
        <svg viewBox="0 0 200 80" className="size-full" aria-hidden>
          <ellipse cx="100" cy="68" rx="70" ry="18" fill="#EAC36F" opacity="0.24" />
          <rect x="42" y="24" width="116" height="8" fill="#EAC36F" opacity="0.9" />
          <rect x="74" y="16" width="52" height="8" fill="#D4A662" />
          {[50, 70, 90, 110, 130, 146].map((x) => (
            <rect key={x} x={x} y="32" width="7" height="40" fill="#EAC36F" opacity="0.78" />
          ))}
        </svg>
      </div>
    );
  }
  if (kind === "vocab") {
    return (
      <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#112A48] via-[#13223A] to-[#080F20]">
        <div className="flex h-full flex-wrap items-center justify-center gap-1.5 px-3 py-2 text-[10px] font-bold">
          <span className="rounded-md border border-[#55E5FF]/60 bg-[#35A8FF]/25 px-2 py-0.5 text-[#F5F7FF]">
            der Tisch
          </span>
          <span className="rounded-md border border-[#947CFF]/60 bg-[#947CFF]/25 px-2 py-0.5 text-[#F5F7FF]">
            die Lampe
          </span>
          <span className="rounded-md border border-[#EAC36F]/60 bg-[#EAC36F]/25 px-2 py-0.5 text-[#EAC36F]">
            das Buch
          </span>
        </div>
      </div>
    );
  }
  if (kind === "tutor") {
    return (
      <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#1E1F4E] via-[#172548] to-[#080F20]">
        <svg viewBox="0 0 200 80" className="size-full" aria-hidden>
          <circle cx="100" cy="40" r="32" fill="#35A8FF" opacity="0.2" />
          <circle cx="100" cy="40" r="24" fill="none" stroke="#55E5FF" strokeWidth="1.2" strokeDasharray="4 4" />
          <circle cx="100" cy="30" r="10" fill="#947CFF" opacity="0.88" />
          <path d="M74 72 C74 52 126 52 126 72" fill="#35A8FF" opacity="0.72" />
        </svg>
      </div>
    );
  }
  if (kind === "globe") {
    return (
      <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#0E2448] via-[#111E3A] to-[#080F20]">
        <svg viewBox="0 0 200 80" className="size-full" aria-hidden>
          <ellipse cx="100" cy="42" rx="46" ry="12" fill="none" stroke="#55E5FF" strokeWidth="1.2" opacity="0.7" />
          <circle cx="100" cy="38" r="22" fill="#35A8FF" opacity="0.35" stroke="#55E5FF" strokeWidth="1.4" />
          <ellipse cx="100" cy="38" rx="10" ry="22" fill="none" stroke="#EAC36F" strokeWidth="1" opacity="0.65" />
          <line x1="78" y1="38" x2="122" y2="38" stroke="#55E5FF" strokeWidth="1" opacity="0.65" />
        </svg>
      </div>
    );
  }
  return (
    <div className="relative h-20 w-full overflow-hidden bg-gradient-to-b from-[#2B243D] via-[#1B2238] to-[#080F20]">
      <svg viewBox="0 0 200 80" className="size-full" aria-hidden>
        <circle cx="148" cy="20" r="22" fill={accent} opacity="0.24" />
        <rect x="28" y="34" width="38" height="42" fill="#18223A" stroke="#EAC36F" strokeWidth="0.9" />
        <rect x="74" y="24" width="48" height="52" fill="#202B48" stroke="#55E5FF" strokeWidth="0.9" />
        <rect x="130" y="38" width="42" height="38" fill="#18223A" stroke="#EAC36F" strokeWidth="0.9" />
        <rect x="84" y="34" width="10" height="8" fill="#EAC36F" opacity="0.85" />
        <rect x="102" y="34" width="10" height="8" fill="#EAC36F" opacity="0.85" />
      </svg>
    </div>
  );
}

/**
 * High-craft Berlin Sunset-to-Night Panorama architectural fallback (used during initial stream or
 * non-WebGL browsers) so the Brandenburg Gate, Fernsehturm, Spree reflections & Sky Globe remain visible.
 */
export function BerlinPanoramaFallback() {
  return (
    <div
      aria-hidden
      className="relative size-full overflow-hidden bg-gradient-to-b from-[#080F20] via-[#1E1E4A] to-[#091224]"
    >
      {/* Golden Sunset Horizon Glow */}
      <div className="absolute inset-x-0 top-[24%] h-[34%] bg-[radial-gradient(ellipse_at_45%_65%,rgba(234,195,111,0.48),rgba(194,106,58,0.28)_38%,transparent_72%)]" />
      {/* Berlin Skyline + Fernsehturm + Brandenburg Gate + Spree River SVG */}
      <svg
        viewBox="0 0 1440 800"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {/* Holographic Sky Globe (Upper Right) */}
        <g opacity="0.65">
          <circle cx="1010" cy="210" r="105" fill="#35A8FF" opacity="0.16" />
          <circle cx="1010" cy="210" r="95" fill="none" stroke="#55E5FF" strokeWidth="1.6" />
          <ellipse cx="1010" cy="210" rx="145" ry="34" fill="none" stroke="#55E5FF" strokeWidth="1.4" transform="rotate(-14 1010 210)" />
          <ellipse cx="1010" cy="210" rx="44" ry="95" fill="none" stroke="#947CFF" strokeWidth="1.1" />
        </g>

        {/* Fernsehturm (Berlin TV Tower) */}
        <g>
          <rect x="782" y="135" width="4" height="290" fill="#94A3B8" opacity="0.8" />
          <circle cx="784" cy="222" r="17" fill="#CBD5E1" stroke="#55E5FF" strokeWidth="2" />
          <circle cx="784" cy="135" r="4" fill="#FF7B54" />
        </g>

        {/* Illuminated Skyline Silhouette */}
        <path
          d="M0 440 L0 330 L85 330 L85 280 L145 280 L145 350 L215 350 L215 260 L265 260 L265 360 L355 360 L355 310 L420 310 L420 355 L520 355 L520 295 L595 295 L595 365 L690 365 L690 315 L760 315 L760 365 L1030 365 L1030 300 L1115 300 L1115 345 L1210 345 L1210 285 L1295 285 L1295 340 L1375 340 L1375 295 L1440 295 L1440 440 Z"
          fill="#0D1528"
        />

        {/* Brandenburger Tor (Golden Illuminated) */}
        <g transform="translate(805, 312)">
          <rect x="0" y="20" width="184" height="14" fill="#EAC36F" opacity="0.92" />
          <rect x="52" y="4" width="80" height="16" fill="#D4A662" opacity="0.9" />
          {[14, 44, 74, 104, 134, 162].map((x) => (
            <rect key={x} x={x} y="34" width="11" height="72" fill="#EAC36F" opacity="0.88" />
          ))}
        </g>

        {/* Spree River Water Plane + Glowing Reflections */}
        <rect x="0" y="425" width="1440" height="375" fill="#081226" opacity="0.92" />
        <ellipse cx="895" cy="480" rx="140" ry="22" fill="#EAC36F" opacity="0.22" />
        <ellipse cx="895" cy="472" rx="64" ry="15" fill="none" stroke="#55E5FF" strokeWidth="2.5" opacity="0.78" />
        <ellipse cx="895" cy="472" rx="40" ry="9" fill="none" stroke="#35A8FF" strokeWidth="1.6" opacity="0.7" />
      </svg>
    </div>
  );
}
