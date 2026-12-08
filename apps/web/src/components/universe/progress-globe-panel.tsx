"use client";

import { ArrowRightIcon, FlameIcon, GlobeIcon, SparklesIcon, ZapIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { SceneHost } from "@/components/three/scene-host";
import type { ProgressGlobeSceneProps } from "@/components/three/scenes/progress-globe-scene";
import {
  useInsights,
  useLessonProgress,
  useMe,
  useMistakeSummary,
  useMotivation,
  useReviewStats,
} from "@/lib/api/queries";
import { AudioManager, ProgressManager, type GlobeSatelliteNode } from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadProgressGlobe = () => import("@/components/three/scenes/progress-globe-scene");

/**
 * Interactive 3D Learning Progress Globe, Skill Satellites & Grammar Mastery Tree:
 * Sources 100% live user progress from FastAPI (`useInsights`, `useMotivation`,
 * `useLessonProgress`, `useReviewStats`, `useMistakeSummary`).
 */
export function ProgressGlobePanel() {
  const me = useMe();
  const insights = useInsights();
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const mistakes = useMistakeSummary();

  const snapshot = ProgressManager.buildSnapshot({
    insights: insights.data,
    motivation: motivation.data,
    lessonProgress: progress.data?.items,
    vocabTotal: reviews.data?.total_cards ?? 0,
    vocabDue: reviews.data?.due_now ?? 0,
    unresolvedMistakes: (mistakes.data ?? []).reduce((s, m) => s + m.unresolved, 0),
    currentLevel: me.data?.profile?.current_level ?? "A1",
    targetLevel: me.data?.profile?.target_level ?? "B1",
  });

  const [selectedKey, setSelectedKey] = useState<string>(snapshot.satellites[0]?.key ?? "grammar");
  const activeSat: GlobeSatelliteNode =
    snapshot.satellites.find((s) => s.key === selectedKey) ?? snapshot.satellites[0]!;

  const sceneProps: ProgressGlobeSceneProps = {
    snapshot,
    selectedSatelliteKey: activeSat.key,
    onSelectSatellite: (sat) => {
      AudioManager.playCue("select");
      setSelectedKey(sat.key);
    },
  };

  return (
    <section
      aria-label="3D Learning Progress Globe"
      className="relative mb-8 overflow-hidden rounded-3xl border border-amber-400/25 bg-[#080B12] shadow-2xl"
    >
      <div className="h-[420px] w-full sm:h-[460px]">
        <SceneHost
          load={loadProgressGlobe}
          decorative={false}
          sceneProps={sceneProps}
          fallback={
            <div className="flex size-full flex-col items-center justify-center bg-[#080B12] p-6 text-center text-[#F4F7FB]">
              <GlobeIcon className="size-10 text-[#38BDF8]" aria-hidden />
              <p className="mt-2 font-heading text-3xl font-semibold">
                {snapshot.cefrLevel} → {snapshot.targetLevel} ({snapshot.overallPercent}%)
              </p>
            </div>
          }
          className="size-full"
        />
      </div>

      {/* Top-Left Live Global Telemetry Pod */}
      <div className="holo-pod absolute top-4 left-4 z-10 max-w-sm rounded-2xl p-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] text-[#D7B56D] uppercase">
          <SparklesIcon className="size-3" aria-hidden />
          3D Progress Globe · Live Data
        </span>
        <p className="mt-1 font-heading text-2xl font-semibold text-[#F4F7FB]">
          {snapshot.cefrLevel} → {snapshot.targetLevel}{" "}
          <span className="text-[#38BDF8] tabular-nums">{snapshot.overallPercent}%</span>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#F4F7FB] tabular-nums">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            <ZapIcon className="size-3.5 text-[#D7B56D]" aria-hidden />
            {snapshot.xpTotal.toLocaleString("en")} XP · Rank {snapshot.rankLevel}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            <FlameIcon className="size-3.5 text-[#38BDF8]" aria-hidden />
            {snapshot.streakDays}d streak
          </span>
        </div>
        <p className="mt-2 text-[11px] text-[#9AA7BD]">
          Left: 3D Grammar Mastery Tree · Center: 6 Skill Satellites · Right: Streak Energy Pillar
        </p>
      </div>

      {/* Bottom Interactive Skill Satellite Dock */}
      <div className="holo-pod absolute right-4 bottom-4 left-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {snapshot.satellites.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                AudioManager.playCue("select");
                setSelectedKey(s.key);
              }}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                s.key === activeSat.key
                  ? "border-sky-400 bg-sky-500/25 text-[#F4F7FB]"
                  : "border-white/12 bg-white/5 text-[#9AA7BD] hover:text-white",
              )}
            >
              {s.label} <span className="tabular-nums opacity-80">{s.percent}%</span>
            </button>
          ))}
        </div>

        <Link
          href={activeSat.href}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#3B82F6] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB]"
        >
          Train {activeSat.label}
          <ArrowRightIcon className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
