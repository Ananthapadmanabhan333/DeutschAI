"use client";

import {
  BotIcon,
  CompassIcon,
  Gamepad2Icon,
  GlobeIcon,
  GraduationCapIcon,
  HomeIcon,
  ScrollTextIcon,
  Volume2Icon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";

const ImmersiveMenu = dynamic(
  () => import("@/components/aaa/immersive-menu").then((m) => m.ImmersiveMenu),
  { ssr: false },
);

import PublicWorldExperience from "@/components/marketing/public-world-experience";
import { SceneHost } from "@/components/three/scene-host";
import type { AcademyCampusSceneProps } from "@/components/three/scenes/academy-campus-scene";
import type { GrammarCaseId, GrammarRoomSceneProps } from "@/components/three/scenes/grammar-room-scene";
import type { ProgressGlobeSceneProps } from "@/components/three/scenes/progress-globe-scene";
import type { TutorChamberSceneProps } from "@/components/three/scenes/tutor-chamber-scene";
import type { VocabApartmentSceneProps } from "@/components/three/scenes/vocab-apartment-scene";
import type { CefrLevel } from "@/lib/api/queries";
import type { CharacterMood } from "@/lib/simulators";
import {
  AudioManager,
  LessonManager,
  ProgressManager,
  type ApartmentVocabObject,
  type ProgressUniverseSnapshot,
} from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadCampusScene = () => import("@/components/three/scenes/academy-campus-scene");
const loadGrammarRoom = () => import("@/components/three/scenes/grammar-room-scene");
const loadApartmentScene = () => import("@/components/three/scenes/vocab-apartment-scene");
const loadTutorChamber = () => import("@/components/three/scenes/tutor-chamber-scene");
const loadProgressGlobe = () => import("@/components/three/scenes/progress-globe-scene");

type PlaygroundRealm = "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe";

const REALMS: { id: PlaygroundRealm; label: string; icon: typeof CompassIcon; color: string }[] = [
  { id: "city", label: "3D City", icon: CompassIcon, color: "#38BDF8" },
  { id: "academy", label: "3D Academy", icon: GraduationCapIcon, color: "#D7B56D" },
  { id: "grammar", label: "3D Grammar", icon: ScrollTextIcon, color: "#8B5CF6" },
  { id: "vocab", label: "3D Apartment", icon: HomeIcon, color: "#3B82F6" },
  { id: "tutor", label: "3D AI Tutor", icon: BotIcon, color: "#A78BFA" },
  { id: "globe", label: "3D Globe", icon: GlobeIcon, color: "#D7B56D" },
];

const TUTOR_PROMPTS = [
  {
    label: "Order Coffee (A1)",
    de: "Sehr gut! Sag einfach: Ich hätte gern einen Cappuccino, bitte.",
    mode: "learning" as const,
  },
  {
    label: "Akkusativ Rule (A1)",
    de: "Im Akkusativ ändert sich nur maskulin: der Tisch wird zu den Tisch.",
    mode: "learning" as const,
  },
  {
    label: "Free German Chat (B1)",
    de: "Erzähl mir von deinem Tag! Was hast du heute in Berlin gemacht?",
    mode: "immersion" as const,
  },
];

const VOCAB_ENVS: { id: ApartmentVocabObject["environment"]; label: string }[] = [
  { id: "apartment", label: "Apartment" },
  { id: "food", label: "Food" },
  { id: "transport", label: "Transport" },
  { id: "shopping", label: "Shopping" },
  { id: "education", label: "Education" },
  { id: "healthcare", label: "Health" },
];

/**
 * Full-Viewport 100% 3D Spatial Universe (`100dvh`):
 * Zero flat 2D dashboards or stacked page walls — every learning studio (3D German City,
 * 6-Building A1–C2 Academy Campus, 3D Grammar Chamber, 3D Vocabulary Apartment,
 * 3D Holographic AI Tutor, and 3D Progress Globe) lives inside one continuous 3D spatial stage
 * with in-world 3D `<Html>` holographic UI floating directly on the 3D objects.
 */
export function UniversePlayground({
  initialRealm = "academy",
  embedded = false,
  liveSnapshot,
  showPublicAuth = true,
}: {
  initialRealm?: PlaygroundRealm;
  embedded?: boolean;
  liveSnapshot?: ProgressUniverseSnapshot;
  showPublicAuth?: boolean;
}) {
  const [realm, setRealm] = useState<PlaygroundRealm>(initialRealm);
  const [pauseOpen, setPauseOpen] = useState(false);

  useEffect(() => {
    if (!showPublicAuth) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      setPauseOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showPublicAuth]);
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>(liveSnapshot?.cefrLevel ?? "A1");
  const [activeCase, setActiveCase] = useState<GrammarCaseId>("nominativ");
  const [vocabEnv, setVocabEnv] = useState<ApartmentVocabObject["environment"]>("apartment");
  const vocabObjects = LessonManager.objectsForEnvironment(vocabEnv);
  const [selectedVocabId, setSelectedVocabId] = useState<string>(vocabObjects[0]?.id ?? "tisch");
  const [tutorMode, setTutorMode] = useState<"learning" | "immersion">("learning");
  const [tutorMood, setTutorMood] = useState<CharacterMood>("listening");
  const [tutorLine, setTutorLine] = useState<string>(TUTOR_PROMPTS[0]!.de);
  const [selectedSatKey, setSelectedSatKey] = useState<string>("grammar");

  const snapshot =
    liveSnapshot ??
    ProgressManager.buildSnapshot({
      currentLevel: selectedLevel,
      targetLevel: "B2",
      vocabTotal: 42,
      vocabDue: 6,
      unresolvedMistakes: 1,
    });

  const campusProps: AcademyCampusSceneProps = {
    selectedLevel,
    onSelectLevel: (lvl) => {
      AudioManager.playCue("select");
      setSelectedLevel(lvl);
    },
    onEnterRoom: (room) => {
      AudioManager.playCue("transition");
      if (room === "grammar") setRealm("grammar");
      else if (room === "vocabulary") setRealm("vocab");
      else if (room === "speaking") setRealm("tutor");
      else setRealm("city");
    },
  };

  const grammarProps: GrammarRoomSceneProps = {
    activeCase,
    onSelectCase: (c) => {
      AudioManager.playCue("select");
      setActiveCase(c);
    },
  };

  const activeVocab = vocabObjects.find((o) => o.id === selectedVocabId) ?? vocabObjects[0]!;
  const vocabProps: VocabApartmentSceneProps = {
    objects: vocabObjects,
    selectedId: activeVocab.id,
    onSelectObject: (obj) => {
      AudioManager.playCue("select");
      setSelectedVocabId(obj.id);
      AudioManager.speakGerman(`${obj.article} ${obj.lemma}`);
    },
  };

  const tutorProps: TutorChamberSceneProps = {
    mood: tutorMood,
    mode: tutorMode,
    speechLine: tutorLine,
  };

  const globeProps: ProgressGlobeSceneProps = {
    snapshot,
    selectedSatelliteKey: selectedSatKey,
    onSelectSatellite: (sat) => {
      AudioManager.playCue("select");
      setSelectedSatKey(sat.key);
    },
  };

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-[#0B0E14] text-[#F4F7FB]",
        embedded
          ? "h-[calc(100dvh-7.25rem)] min-h-[540px] rounded-3xl border border-sky-400/25 shadow-2xl"
          : "h-dvh",
      )}
    >
      {/* Floating Minimal Top Spatial Brand & Auth Pills (only on public /play) */}
      {showPublicAuth && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3">
          <Link
            href="/"
            className="holo-dock pointer-events-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-xs font-semibold text-[#F4F7FB] hover:border-sky-400/60"
          >
            <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6] text-[10px] font-bold text-[#0B0E14]">
              D
            </span>
            <span className="font-heading text-sm">
              DeutschAI <span className="text-[#38BDF8]">3D</span>
            </span>
          </Link>

          <div className="holo-dock pointer-events-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2">
            <button
              type="button"
              onClick={() => {
                AudioManager.playCue("transition");
                setPauseOpen(true);
              }}
              aria-label="Open 10-Section Pause Menu (Esc)"
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 text-[11px] font-semibold text-[#F4F7FB] hover:border-sky-400"
            >
              <Gamepad2Icon className="size-3.5 text-[#38BDF8]" aria-hidden />
              <span className="hidden sm:inline">Menu (Esc)</span>
            </button>
            <Link
              href="/sign-in"
              className="rounded-full px-2.5 py-1 text-xs font-medium text-[#DCE7F8] hover:bg-white/10"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-3 py-1 text-xs font-semibold text-white"
            >
              <span className="sm:hidden">Save Free</span>
              <span className="hidden sm:inline">Save Progress Free</span>
            </Link>
          </div>
        </div>
      )}

      {/* Active Full-Viewport 3D Realm Canvas */}
      <div className="size-full">
        {realm === "city" && (
          <div className={cn("size-full overflow-y-auto", showPublicAuth ? "pt-14 pb-20 px-2" : "pb-20")}>
            <PublicWorldExperience fullscreen />
          </div>
        )}

        {realm === "academy" && (
          <SceneHost
            load={loadCampusScene}
            decorative={false}
            sceneProps={campusProps}
            fallback={
              <SpatialLoadingFallback
                title="3D Academy Campus (A1–C2)"
                subtitle="Click any CEFR building to fly in and enter 3D learning rooms."
              />
            }
            className="size-full"
          />
        )}

        {realm === "grammar" && (
          <SceneHost
            load={loadGrammarRoom}
            decorative={false}
            sceneProps={grammarProps}
            fallback={
              <SpatialLoadingFallback
                title="3D Grammar Chamber"
                subtitle="Click Nominativ, Akkusativ, Dativ, or Genitiv pillars & 3D Satzklammer blocks."
              />
            }
            className="size-full"
          />
        )}

        {realm === "vocab" && (
          <div className="relative size-full">
            <SceneHost
              load={loadApartmentScene}
              decorative={false}
              sceneProps={vocabProps}
              fallback={
                <SpatialLoadingFallback
                  title="3D Vocabulary Apartment"
                  subtitle="Select Der Tisch, Der Stuhl, Die Lampe, Das Fenster, or Die Tür in 3D."
                />
              }
              className="size-full"
            />
            {/* Floating Environment Orb Strip */}
            <div className="holo-dock no-scrollbar absolute top-16 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 gap-1 overflow-x-auto rounded-full p-1">
              {VOCAB_ENVS.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    AudioManager.playCue("transition");
                    setVocabEnv(e.id);
                    const first = LessonManager.objectsForEnvironment(e.id)[0];
                    if (first) setSelectedVocabId(first.id);
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                    vocabEnv === e.id
                      ? "bg-[#3B82F6] text-white"
                      : "text-[#9AA7BD] hover:text-[#F4F7FB]",
                  )}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {realm === "tutor" && (
          <div className="relative size-full">
            <SceneHost
              load={loadTutorChamber}
              decorative={false}
              sceneProps={tutorProps}
              fallback={
                <SpatialLoadingFallback
                  title="3D Holographic AI Tutor"
                  subtitle="Interactive German coaching in Learning & Immersion modes."
                />
              }
              className="size-full"
            />
            {/* Floating Spatial Prompt Orbit */}
            <div className="holo-dock no-scrollbar absolute top-16 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-full px-2 py-1.5">
              {TUTOR_PROMPTS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTutorMode(p.mode);
                    setTutorMood("speaking");
                    setTutorLine(p.de);
                    AudioManager.speakGerman(p.de);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/20 px-3 py-1 text-[11px] font-semibold text-[#F4F7FB] hover:bg-violet-500/35"
                >
                  <Volume2Icon className="size-3 text-[#38BDF8]" aria-hidden />
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {realm === "globe" && (
          <SceneHost
            load={loadProgressGlobe}
            decorative={false}
            sceneProps={globeProps}
            fallback={
              <SpatialLoadingFallback
                title="3D Progress Globe & Grammar Tree"
                subtitle="Orbit 6 skill satellites, Grammar Mastery Tree, and Streak Energy Pillar."
              />
            }
            className="size-full"
          />
        )}
      </div>

      {/* Floating Bottom-Center Holographic 3D Realm Switcher Orbit */}
      <nav
        aria-label="3D Universe Realms"
        className="holo-dock no-scrollbar absolute inset-x-2 bottom-3 z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-full p-1.5"
      >
        {REALMS.map((r) => {
          const Icon = r.icon;
          const active = realm === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                AudioManager.playCue("transition");
                setRealm(r.id);
              }}
              aria-pressed={active}
              className={cn(
                "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-all",
                active
                  ? "bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                  : "text-[#9AA7BD] hover:bg-white/10 hover:text-[#F4F7FB]",
              )}
            >
              <Icon
                className="size-3.5 shrink-0"
                style={{ color: active ? "#F4F7FB" : r.color }}
                aria-hidden
              />
              <span>{r.label}</span>
            </button>
          );
        })}
      </nav>

      {pauseOpen && (
        <ImmersiveMenu
          account={null}
          onClose={() => setPauseOpen(false)}
          onNavigateRealm={(nextRealm) => setRealm(nextRealm)}
        />
      )}
    </div>
  );
}

function SpatialLoadingFallback({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex size-full flex-col items-center justify-center bg-[#0B0E14] p-6 text-center text-[#F4F7FB]">
      <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sky-300 uppercase">
        DeutschAI 3D Universe
      </span>
      <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">{title}</p>
      <p className="mt-1.5 max-w-md text-xs text-[#9AA7BD]">{subtitle}</p>
    </div>
  );
}
