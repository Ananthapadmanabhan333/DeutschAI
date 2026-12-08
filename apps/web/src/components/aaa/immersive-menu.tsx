"use client";

import { Button } from "@deutschai/ui/button";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import {
  ArrowRightIcon,
  AwardIcon,
  BarChart3Icon,
  BookOpenIcon,
  BotIcon,
  CheckCircle2Icon,
  CompassIcon,
  FlagIcon,
  FlameIcon,
  GraduationCapIcon,
  HomeIcon,
  MapIcon,
  MapPinIcon,
  MinusIcon,
  PlusIcon,
  RotateCcwIcon,
  ScrollTextIcon,
  SettingsIcon,
  SparklesIcon,
  TargetIcon,
  UserRoundIcon,
  Volume2Icon,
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
  useReviewStats,
  type CefrLevel,
  type Me,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import {
  AcademyManager,
  AudioManager,
  CAFE_ORDER_MISSION,
  GameEngine,
  MapManager,
  MissionManager,
  QUALITY_PROFILES,
  type QualityProfile,
} from "@/lib/universe";
import { cn } from "@/lib/utils";
import { examLabel } from "@deutschai/domain";

type MenuTab =
  | "map"
  | "academy"
  | "missions"
  | "skills"
  | "vocabulary"
  | "grammar"
  | "tutor"
  | "profile"
  | "statistics"
  | "settings";

const TABS: { id: MenuTab; label: string; icon: LucideIcon }[] = [
  { id: "map", label: "MAP", icon: MapIcon },
  { id: "academy", label: "ACADEMY", icon: GraduationCapIcon },
  { id: "missions", label: "MISSIONS", icon: FlagIcon },
  { id: "skills", label: "SKILLS", icon: SparklesIcon },
  { id: "vocabulary", label: "VOCABULARY", icon: HomeIcon },
  { id: "grammar", label: "GRAMMAR", icon: ScrollTextIcon },
  { id: "tutor", label: "AI TUTOR", icon: BotIcon },
  { id: "profile", label: "PROFILE", icon: UserRoundIcon },
  { id: "statistics", label: "STATISTICS", icon: BarChart3Icon },
  { id: "settings", label: "SETTINGS", icon: SettingsIcon },
];

/**
 * GTA-V-Inspired 10-Section Full-Screen Pause Menu (`Esc`):
 * MAP · ACADEMY · MISSIONS (with playable 6-step Café Mission) · SKILLS · VOCABULARY ·
 * GRAMMAR · AI TUTOR · PROFILE · STATISTICS · SETTINGS (5 Quality Profiles + Replay Intro).
 */
export function ImmersiveMenu({
  account,
  onClose,
  onNavigateRealm,
}: {
  account: Me | null;
  onClose: () => void;
  onNavigateRealm?: (realm: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  const [tab, setTab] = useState<MenuTab>("map");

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
      aria-label="DeutschAI Grand Open World Pause Menu"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#080B12]/97 text-[#F4F7FB] backdrop-blur-xl motion-safe:animate-enter"
    >
      {/* Top Game Pause Header & 10-Section Horizontal Strip */}
      <div className="border-b border-sky-400/20 bg-[#0D111B]/96 px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-sky-400/45 bg-sky-500/15 px-3 py-1 font-heading text-xs font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
              DeutschAI · Pause Menu
            </span>
            <span className="hidden text-xs text-[#9AA7BD] md:inline">
              ← / → Switch Section · Esc Resume World
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 text-xs font-semibold text-[#F4F7FB] transition-colors hover:border-sky-400 hover:bg-sky-500/25"
          >
            <XIcon className="size-4" aria-hidden />
            Resume World
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Pause menu sections"
          className="no-scrollbar mx-auto mt-3 flex max-w-7xl gap-1 overflow-x-auto pb-0.5"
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
                onClick={() => {
                  AudioManager.playCue("select");
                  setTab(t.id);
                }}
                className={cn(
                  "flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-bold tracking-wider whitespace-nowrap transition-all",
                  active
                    ? "border-sky-400 bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white shadow-lg"
                    : "border-white/10 bg-white/4 text-[#9AA7BD] hover:border-sky-400/40 hover:text-[#F4F7FB]",
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Pause Stage */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-7">
        <div className="mx-auto max-w-7xl">
          {tab === "map" && <MapTab onClose={onClose} onNavigateRealm={onNavigateRealm} />}
          {tab === "academy" && <AcademyTab level={level} onClose={onClose} onNavigateRealm={onNavigateRealm} />}
          {tab === "missions" && <MissionsTab onClose={onClose} />}
          {tab === "skills" && <SkillsTab level={level} target={target} onClose={onClose} />}
          {tab === "vocabulary" && <VocabularyTab onClose={onClose} onNavigateRealm={onNavigateRealm} />}
          {tab === "grammar" && <GrammarTab onClose={onClose} onNavigateRealm={onNavigateRealm} />}
          {tab === "tutor" && <TutorTab onClose={onClose} onNavigateRealm={onNavigateRealm} />}
          {tab === "profile" && <ProfileTab account={account} onClose={onClose} />}
          {tab === "statistics" && <StatisticsTab onClose={onClose} />}
          {tab === "settings" && <SettingsTab onClose={onClose} />}
        </div>
      </div>
    </div>
  );
}

/** 1. MAP: Zoomable Interactive German City Map with Districts, Buildings & Mission Beacons. */
function MapTab({
  onClose,
  onNavigateRealm,
}: {
  onClose: () => void;
  onNavigateRealm?: (r: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [selectedDistrictId, setSelectedDistrictId] = useState(MapManager.districts[0]!.id);
  const activeDistrict =
    MapManager.districts.find((d) => d.id === selectedDistrictId) ?? MapManager.districts[0]!;
  const buildingsInDistrict = MapManager.buildings.filter((b) => b.districtId === activeDistrict.id);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {/* Interactive Zoomable 3D City Radar Map */}
      <div className="holo-pod relative overflow-hidden rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
              Interactive German City Satellite
            </p>
            <h2 className="font-heading text-2xl font-semibold">8 Connected Districts · 21 Landmarks</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out map"
              className="grid size-8 place-items-center rounded-full border border-white/15 bg-white/5 hover:border-sky-400"
            >
              <MinusIcon className="size-4" aria-hidden />
            </button>
            <span className="w-12 text-center font-mono text-xs text-[#D7B56D]">{zoom.toFixed(2)}×</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in map"
              className="grid size-8 place-items-center rounded-full border border-white/15 bg-white/5 hover:border-sky-400"
            >
              <PlusIcon className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="relative h-80 overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0A101C] sm:h-96">
          <div
            className="relative size-full transition-transform duration-300"
            style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
          >
            {/* Subtle satellite grid */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #38BDF8 1px, transparent 1px), linear-gradient(to bottom, #38BDF8 1px, transparent 1px)",
                backgroundSize: "36px 36px",
              }}
            />
            {MapManager.districts.map((d) => {
              const pos = MapManager.normalizeToMapPercent(d.center[0], d.center[1]);
              const active = d.id === activeDistrict.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    AudioManager.playCue("select");
                    setSelectedDistrictId(d.id);
                  }}
                  style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap shadow-lg transition-all",
                    active
                      ? "z-20 scale-110 border-[#D7B56D] bg-[#D7B56D] text-[#0B0E14]"
                      : "z-10 border-sky-400/40 bg-[#151923]/92 text-[#F4F7FB] hover:border-sky-400",
                  )}
                >
                  <MapPinIcon className="mr-1 inline size-3" aria-hidden />
                  {d.nameDe}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected District Intel & Fast Travel */}
      <div className="holo-pod flex flex-col justify-between gap-4 rounded-3xl p-5">
        <div className="space-y-3">
          <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-heading text-xs font-semibold text-[#D7B56D]">
            {activeDistrict.level} · {activeDistrict.nameEn}
          </span>
          <h3 className="font-heading text-2xl font-semibold">{activeDistrict.nameDe}</h3>
          <p className="text-xs leading-relaxed text-[#9AA7BD]">{activeDistrict.description}</p>

          <div className="space-y-2 pt-2">
            <p className="text-[11px] font-semibold tracking-wider text-[#38BDF8] uppercase">
              District Buildings ({buildingsInDistrict.length})
            </p>
            <ul className="space-y-1.5">
              {buildingsInDistrict.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
                >
                  <span>
                    <strong className="text-[#F4F7FB]">{b.nameDe}</strong>
                    <span className="ml-1.5 text-[#9AA7BD]">({b.nameEn})</span>
                  </span>
                  {b.interiorId && (
                    <Link
                      href={`/world/${b.interiorId}`}
                      onClick={onClose}
                      className="font-semibold text-[#38BDF8] hover:underline"
                    >
                      Enter →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {onNavigateRealm ? (
            <Button
              type="button"
              onClick={() => {
                onNavigateRealm("city");
                onClose();
              }}
              className="w-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white"
            >
              <CompassIcon className="size-4" aria-hidden />
              Spawn in 3D German City
            </Button>
          ) : (
            <Button
              asChild
              className="w-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white"
            >
              <Link href="/world/city" onClick={onClose}>
                <CompassIcon className="size-4" aria-hidden />
                Fast Travel to 3D City
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 2. ACADEMY: 6 CEFR Buildings (A1–C2) & 7 Enterable Learning Rooms. */
function AcademyTab({
  level,
  onClose,
  onNavigateRealm,
}: {
  level: CefrLevel;
  onClose: () => void;
  onNavigateRealm?: (r: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
            3D Educational Campus · Active Level {level}
          </p>
          <h2 className="mt-1 font-heading text-3xl font-semibold">Six CEFR Academy Buildings</h2>
        </div>
        {onNavigateRealm ? (
          <Button
            type="button"
            onClick={() => {
              onNavigateRealm("academy");
              onClose();
            }}
            className="rounded-full bg-[#3B82F6] text-white"
          >
            Fly to 3D Campus
          </Button>
        ) : (
          <Button asChild className="rounded-full bg-[#3B82F6] text-white">
            <Link href="/courses" onClick={onClose}>
              Open 3D Academy Campus
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {AcademyManager.buildings.map((b) => (
          <Link
            key={b.level}
            href="/courses"
            onClick={(e) => {
              if (onNavigateRealm) {
                e.preventDefault();
                onNavigateRealm("academy");
              }
              onClose();
            }}
            className="holo-pod group flex flex-col justify-between gap-3 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-sky-400/60"
          >
            <div>
              <div className="flex items-center justify-between">
                <span
                  className="rounded-full px-2.5 py-0.5 font-heading text-xs font-bold text-[#0B0E14]"
                  style={{ backgroundColor: b.accentColor }}
                >
                  {b.level} · {levelNames[b.level]}
                </span>
                <span className="text-[10px] text-[#9AA7BD]">7 3D Rooms</span>
              </div>
              <h3 className="mt-2 font-heading text-lg font-semibold">{b.nameDe}</h3>
              <p className="mt-1 text-xs text-[#9AA7BD]">{b.description}</p>
            </div>
            <span className="text-xs font-semibold text-[#D7B56D]">Enter Building →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** 3. MISSIONS: Playable 6-Step Café Order Mission + Real-World City Missions. */
function MissionsTab({ onClose }: { onClose: () => void }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const finished = stepIdx >= CAFE_ORDER_MISSION.length;
  const currentStep = CAFE_ORDER_MISSION[Math.min(stepIdx, CAFE_ORDER_MISSION.length - 1)]!;
  const avgScore = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      {/* Interactive 6-Step Milestone 5 Café Mission */}
      <div className="holo-pod space-y-4 rounded-3xl border-amber-400/35 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold tracking-[0.2em] text-[#D7B56D] uppercase">
              Featured Main Mission · 6 Steps
            </span>
            <h2 className="font-heading text-2xl font-semibold">
              MISSION: ORDER FOOD (Café Unter den Linden)
            </h2>
          </div>
          <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 tabular-nums">
            Step {Math.min(stepIdx + 1, 6)} / 6
          </span>
        </div>

        {finished ? (
          <div className="space-y-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/12 p-4">
            <p className="flex items-center gap-2 font-heading text-xl font-semibold text-emerald-300">
              <CheckCircle2Icon className="size-5" aria-hidden />
              Mission Complete · Score {avgScore}% (+75 XP)
            </p>
            <p className="text-xs text-[#DCE7F8]">
              Assessment: Vocabulary accuracy, Konjunktiv II politeness, Akkusativ articles &amp;
              authentic German tipping etiquette verified!
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setStepIdx(0);
                  setScores([]);
                  setLastFeedback(null);
                }}
                className="rounded-full bg-[#3B82F6] text-white"
              >
                Replay Café Mission
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full border-white/20 text-[#F4F7FB]">
                <Link href="/world/cafe" onClick={onClose}>
                  Enter Full 3D Café Interior →
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#38BDF8]">
                    Step {currentStep.step}: {currentStep.title}
                  </p>
                  <p lang="de" className="mt-1 font-heading text-lg text-[#F4F7FB]">
                    “{currentStep.npcLineDe}”
                  </p>
                  <p className="mt-0.5 text-xs text-[#9AA7BD]">{currentStep.npcLineEn}</p>
                </div>
                <button
                  type="button"
                  onClick={() => AudioManager.speakGerman(currentStep.npcLineDe)}
                  aria-label="Hear waiter"
                  className="grid size-8 shrink-0 place-items-center rounded-full border border-amber-400/40 bg-amber-500/15 text-[#D7B56D]"
                >
                  <Volume2Icon className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <p className="text-xs text-[#D7B56D]">{currentStep.instruction}</p>

            <div className="space-y-2">
              {currentStep.options.map((opt) => (
                <button
                  key={opt.textDe}
                  type="button"
                  onClick={() => {
                    AudioManager.playCue(opt.score >= 90 ? "correct" : "select");
                    AudioManager.speakGerman(opt.textDe);
                    setScores((prev) => [...prev, opt.score]);
                    setLastFeedback(`${opt.score}% · ${opt.feedback}`);
                    setStepIdx((i) => i + 1);
                  }}
                  className="w-full cursor-pointer rounded-2xl border border-white/15 bg-white/5 p-3 text-left transition-all hover:border-sky-400 hover:bg-sky-500/15"
                >
                  <p lang="de" className="text-sm font-semibold text-[#F4F7FB]">
                    {opt.textDe}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9AA7BD]">{opt.grammarTag}</p>
                </button>
              ))}
            </div>

            {lastFeedback && (
              <p className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
                Last turn feedback: {lastFeedback}
              </p>
            )}
          </div>
        )}
      </div>

      {/* All 7 Open-World Educational Missions */}
      <div className="space-y-3">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
          City Mission Board ({MissionManager.missions.length} Missions)
        </p>
        <ul className="space-y-2.5">
          {MissionManager.missions.map((m) => (
            <li key={m.id}>
              <Link
                href={m.href}
                onClick={onClose}
                className="holo-pod flex items-center justify-between gap-3 rounded-2xl p-3.5 transition-all hover:border-sky-400/60"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/10 px-2 py-0.5 font-heading text-[10px] font-bold text-[#D7B56D]">
                      {m.cefr}
                    </span>
                    <span className="truncate font-heading text-sm font-semibold">{m.title}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#9AA7BD]">{m.location}</p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-[#38BDF8]">+{m.xpReward} XP →</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** 4. SKILLS: Live 6-Skill Mastery Breakdown from FastAPI `useInsights`. */
function SkillsTab({
  level,
  target,
  onClose,
}: {
  level: CefrLevel;
  target: CefrLevel;
  onClose: () => void;
}) {
  const insights = useInsights();
  const progress = useLessonProgress();
  const done =
    insights.data?.activity.lessons_completed ??
    (progress.data?.items.filter((p) => p.status === "completed").length ?? 0);
  const total = Math.max(done + (insights.data?.forecast.remaining_lessons ?? 0), 1);
  const share = Math.round((done / total) * 100);

  return (
    <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="holo-pod flex flex-col items-center justify-center rounded-3xl p-6 text-center">
        <ProgressRing value={done} max={total} size={138} thickness={10} label="CEFR Mastery">
          <span className="leading-none">
            <span className="block font-heading text-4xl font-semibold">{level}</span>
            <span className="mt-1 block text-xs text-[#38BDF8] tabular-nums">{share}%</span>
          </span>
        </ProgressRing>
        <p className="mt-3 text-xs text-[#9AA7BD]">
          Target: {target} · {done} lessons verified
        </p>
        <Button asChild size="sm" className="mt-3 rounded-full bg-[#3B82F6] text-white">
          <Link href="/progress" onClick={onClose}>
            Open 3D Progress Globe
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(insights.data?.skills ?? []).map((s) => (
          <div key={s.key} className="holo-pod rounded-2xl p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">{s.title}</span>
              <span className="font-heading text-[#D7B56D] tabular-nums">
                {s.estimate_percent === null ? "—" : `${s.estimate_percent}%`}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6]"
                style={{ width: `${s.estimate_percent ?? 8}%` }}
              />
            </div>
          </div>
        ))}
        {(insights.data?.skills ?? []).length === 0 && (
          <div className="holo-pod col-span-full rounded-2xl p-6 text-sm text-[#9AA7BD]">
            Complete exercises in Reading, Listening, Speaking and Writing to populate your live
            CEFR skill telemetry.
          </div>
        )}
      </div>
    </div>
  );
}

/** 5. VOCABULARY */
function VocabularyTab({
  onClose,
  onNavigateRealm,
}: {
  onClose: () => void;
  onNavigateRealm?: (r: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  const stats = useReviewStats();
  return (
    <div className="holo-pod space-y-5 rounded-3xl p-6">
      <h2 className="font-heading text-3xl font-semibold">3D Vocabulary Apartment &amp; SRS Deck</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[#9AA7BD]">Due Now</p>
          <p className="mt-1 font-heading text-3xl text-[#38BDF8] tabular-nums">
            {stats.data?.due_now ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[#9AA7BD]">Reviewed Today</p>
          <p className="mt-1 font-heading text-3xl text-[#D7B56D] tabular-nums">
            {stats.data?.reviewed_today ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[#9AA7BD]">Total Tracked Words</p>
          <p className="mt-1 font-heading text-3xl text-[#F4F7FB] tabular-nums">
            {stats.data?.total_cards ?? 0}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {onNavigateRealm ? (
          <Button
            type="button"
            onClick={() => {
              onNavigateRealm("vocab");
              onClose();
            }}
            className="rounded-full bg-[#3B82F6] text-white"
          >
            Enter 3D German Apartment
          </Button>
        ) : (
          <Button asChild className="rounded-full bg-[#3B82F6] text-white">
            <Link href="/vocabulary" onClick={onClose}>
              Enter 3D Vocabulary Apartment
            </Link>
          </Button>
        )}
        <Button asChild variant="outline" className="rounded-full border-white/20 text-[#F4F7FB]">
          <Link href="/review" onClick={onClose}>
            Launch SRS Flashcards
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** 6. GRAMMAR */
function GrammarTab({
  onClose,
  onNavigateRealm,
}: {
  onClose: () => void;
  onNavigateRealm?: (r: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  const mistakes = useMistakeSummary();
  const openCount = (mistakes.data ?? []).reduce((s, m) => s + m.unresolved, 0);
  return (
    <div className="holo-pod space-y-5 rounded-3xl p-6">
      <h2 className="font-heading text-3xl font-semibold">3D Grammar Chamber &amp; Case Pillars</h2>
      <p className="max-w-2xl text-sm text-[#9AA7BD]">
        Interact with floating 3D Nominativ, Akkusativ, Dativ &amp; Genitiv pillars, build German
        Satzklammer sentences in 3D space, and clear {openCount} open grammar focus item
        {openCount === 1 ? "" : "s"}.
      </p>
      <div className="flex flex-wrap gap-3">
        {onNavigateRealm ? (
          <Button
            type="button"
            onClick={() => {
              onNavigateRealm("grammar");
              onClose();
            }}
            className="rounded-full bg-violet-600 text-white hover:bg-violet-500"
          >
            Enter 3D Grammar Chamber
          </Button>
        ) : (
          <Button asChild className="rounded-full bg-violet-600 text-white hover:bg-violet-500">
            <Link href="/grammar" onClick={onClose}>
              Enter 3D Grammar Chamber
            </Link>
          </Button>
        )}
        <Button asChild variant="outline" className="rounded-full border-white/20 text-[#F4F7FB]">
          <Link href="/mistakes" onClick={onClose}>
            Review Grammar Mistakes ({openCount})
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** 7. AI TUTOR */
function TutorTab({
  onClose,
  onNavigateRealm,
}: {
  onClose: () => void;
  onNavigateRealm?: (r: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe") => void;
}) {
  return (
    <div className="holo-pod space-y-5 rounded-3xl p-6">
      <h2 className="font-heading text-3xl font-semibold">3D Holographic AI Tutor Sanctuary</h2>
      <p className="max-w-2xl text-sm text-[#9AA7BD]">
        Converse with your CEFR-aware AI Tutor in <strong>Learning Mode</strong> (instant inline
        corrections &amp; grammar explanations) or <strong>Immersion Mode</strong> (uninterrupted
        natural German with post-session feedback debrief).
      </p>
      <div className="flex flex-wrap gap-3">
        {onNavigateRealm ? (
          <Button
            type="button"
            onClick={() => {
              onNavigateRealm("tutor");
              onClose();
            }}
            className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white"
          >
            Enter 3D AI Tutor Chamber
          </Button>
        ) : (
          <Button
            asChild
            className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white"
          >
            <Link href="/tutor" onClick={onClose}>
              Enter 3D AI Tutor Chamber
            </Link>
          </Button>
        )}
        <Button asChild variant="outline" className="rounded-full border-white/20 text-[#F4F7FB]">
          <Link href="/tutor/ask" onClick={onClose}>
            Ask a German Grammar Question
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** 8. PROFILE */
function ProfileTab({ account, onClose }: { account: Me | null; onClose: () => void }) {
  const motivation = useMotivation();
  const profile = account?.profile;
  return (
    <div className="space-y-6">
      <h2 className="font-heading text-3xl font-semibold">
        {profile?.display_name || "DeutschAI Explorer"} · Learner Profile
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="holo-pod rounded-2xl p-5">
          <ZapIcon className="size-5 text-[#D7B56D]" aria-hidden />
          <p className="mt-3 text-xs text-[#9AA7BD]">Total Experience</p>
          <p className="font-heading text-3xl font-semibold tabular-nums">
            {(motivation.data?.xp_total ?? 0).toLocaleString("en")} XP
          </p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <AwardIcon className="size-5 text-[#38BDF8]" aria-hidden />
          <p className="mt-3 text-xs text-[#9AA7BD]">Academy Rank</p>
          <p className="font-heading text-3xl font-semibold">
            Level {motivation.data?.level?.level ?? 1}
          </p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <FlameIcon className="size-5 text-[#D7B56D]" aria-hidden />
          <p className="mt-3 text-xs text-[#9AA7BD]">Current Streak</p>
          <p className="font-heading text-3xl font-semibold tabular-nums">
            {motivation.data?.streak.current ?? 0} days
          </p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <TargetIcon className="size-5 text-violet-400" aria-hidden />
          <p className="mt-3 text-xs text-[#9AA7BD]">Target Certification</p>
          <p className="font-heading text-xl font-semibold">
            {profile?.target_level ?? "B1"} · {examLabel(profile?.target_exam ?? null) ?? "Fluency"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild className="rounded-full bg-[#3B82F6] text-white">
          <Link href="/achievements" onClick={onClose}>
            Achievements Gallery
          </Link>
        </Button>
        <Button asChild variant="outline" className="rounded-full border-white/20 text-[#F4F7FB]">
          <Link href="/settings" onClick={onClose}>
            Edit Profile &amp; Goal
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** 9. STATISTICS */
function StatisticsTab({ onClose }: { onClose: () => void }) {
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const weekMins = (motivation.data?.week ?? []).reduce((s, d) => s + d.minutes, 0);
  const doneLessons = (progress.data?.items ?? []).filter((p) => p.status === "completed").length;

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-3xl font-semibold">Verified Learning Statistics</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="holo-pod rounded-2xl p-5">
          <p className="text-xs text-[#9AA7BD]">Study Time (7 Days)</p>
          <p className="mt-1 font-heading text-3xl text-[#38BDF8] tabular-nums">{weekMins} min</p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <p className="text-xs text-[#9AA7BD]">Lessons Completed</p>
          <p className="mt-1 font-heading text-3xl text-[#D7B56D] tabular-nums">{doneLessons}</p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <p className="text-xs text-[#9AA7BD]">Vocabulary Mastered</p>
          <p className="mt-1 font-heading text-3xl text-violet-300 tabular-nums">
            {reviews.data?.total_cards ?? 0}
          </p>
        </div>
        <div className="holo-pod rounded-2xl p-5">
          <p className="text-xs text-[#9AA7BD]">Longest Streak</p>
          <p className="mt-1 font-heading text-3xl text-[#F4F7FB] tabular-nums">
            {motivation.data?.streak.longest ?? 0}d
          </p>
        </div>
      </div>
      <Button asChild className="rounded-full bg-[#3B82F6] text-white">
        <Link href="/progress" onClick={onClose}>
          <BookOpenIcon className="size-4" aria-hidden />
          Open Full 3D Analytics Observatory
        </Link>
      </Button>
    </div>
  );
}

/** 10. SETTINGS: 5 3D Quality Profiles + Replay Cinematic Intro + System Links. */
function SettingsTab({ onClose }: { onClose: () => void }) {
  const [profile, setProfile] = useState<QualityProfile>(() => GameEngine.loadQualityProfile());
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-3xl font-semibold">3D Graphics &amp; Game Settings</h2>
        <p className="mt-1 text-xs text-[#9AA7BD]">
          Choose from 5 calibrated 3D quality profiles (full 3D preserved at every tier).
        </p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {(Object.keys(QUALITY_PROFILES) as QualityProfile[]).map((key) => {
          const spec = QUALITY_PROFILES[key];
          const active = profile === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                AudioManager.playCue("select");
                setProfile(key);
                GameEngine.saveQualityProfile(key);
              }}
              className={cn(
                "cursor-pointer rounded-2xl border p-4 text-left transition-all",
                active
                  ? "border-sky-400 bg-sky-500/20 text-[#F4F7FB]"
                  : "border-white/12 bg-white/5 text-[#9AA7BD] hover:border-white/30 hover:text-white",
              )}
            >
              <p className="font-heading text-base font-semibold capitalize">{spec.id}</p>
              <p className="mt-1 text-[11px] opacity-85">{spec.label}</p>
              <p className="mt-2 font-mono text-[10px] text-[#D7B56D]">
                DPR {spec.dpr[1]}× · {spec.bloom ? "Bloom ON" : "Bloom OFF"}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            GameEngine.resetIntro();
            onClose();
            if (typeof window !== "undefined") window.location.reload();
          }}
          className="rounded-full border-amber-400/40 bg-amber-500/15 text-[#D7B56D] hover:bg-amber-500/25"
        >
          <RotateCcwIcon className="size-4" aria-hidden />
          Replay GTA Aerial Intro
        </Button>
        <Button asChild className="rounded-full bg-[#3B82F6] text-white">
          <Link href="/settings" onClick={onClose}>
            Account, CEFR Goal &amp; Audio Settings
            <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
