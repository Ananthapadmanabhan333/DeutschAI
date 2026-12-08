"use client";

import {
  BarChart3Icon,
  BellIcon,
  BotIcon,
  CompassIcon,
  GlobeIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  LayersIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  ScrollTextIcon,
  SettingsIcon,
  SparklesIcon,
  StarIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";

import PublicWorldExperience from "@/components/marketing/public-world-experience";
import { SceneHost } from "@/components/three/scene-host";
import type { AcademyCampusSceneProps } from "@/components/three/scenes/academy-campus-scene";
import type { GrammarCaseId, GrammarRoomSceneProps } from "@/components/three/scenes/grammar-room-scene";
import type { ProgressGlobeSceneProps } from "@/components/three/scenes/progress-globe-scene";
import type { TutorChamberSceneProps } from "@/components/three/scenes/tutor-chamber-scene";
import type { VocabApartmentSceneProps } from "@/components/three/scenes/vocab-apartment-scene";
import { AiTutorWorkspace } from "@/components/universe/ai-tutor-workspace";
import { DailyMissionModal, type DailyMissionSpec } from "@/components/universe/daily-mission-modal";
import {
  AcademyStudioPanel,
  CityDossierPanel,
  FourSkillsStudioPanel,
  GlobeDossierPanel,
  GrammarStudioPanel,
  VocabularyStudioPanel,
  type StudioDestination,
} from "@/components/universe/studio-drawers";
import type { CefrLevel } from "@/lib/api/queries";
import {
  loadEvidenceMastery,
  saveEvidenceMastery,
  type EvidenceMasteryState,
} from "@/lib/learning-studios";
import {
  AudioManager,
  LessonManager,
  ProgressManager,
  type ApartmentVocabObject,
  type ProgressUniverseSnapshot,
} from "@/lib/universe";
import { cn } from "@/lib/utils";

const ImmersiveMenu = dynamic(
  () => import("@/components/aaa/immersive-menu").then((m) => m.ImmersiveMenu),
  { ssr: false },
);

const loadCampusScene = () => import("@/components/three/scenes/academy-campus-scene");
const loadGrammarRoom = () => import("@/components/three/scenes/grammar-room-scene");
const loadApartmentScene = () => import("@/components/three/scenes/vocab-apartment-scene");
const loadTutorChamber = () => import("@/components/three/scenes/tutor-chamber-scene");
const loadProgressGlobe = () => import("@/components/three/scenes/progress-globe-scene");

export type PlaygroundRealm = "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe";
type ActiveView = StudioDestination;

const MISSIONS_KEY = "deutschai.completedMissions.v1";

function loadCompletedMissions(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveCompletedMissions(ids: readonly string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MISSIONS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

const DESTINATION_INFO: Record<
  ActiveView,
  { title: string; purpose: string; nextHint: string; realm: PlaygroundRealm }
> = {
  city: {
    title: "3D German Open World",
    purpose: "Walk (WASD), drive (F), enter buildings (E) & speak German across 8 districts.",
    nextHint: "Press E near Lukas or Café am Markt · M for Map",
    realm: "city",
  },
  academy: {
    title: "3D Academy (A1–C2)",
    purpose: "Structured 71-course CEFR curriculum from A1 Beginner to C2 Proficiency.",
    nextHint: "Select your CEFR pavilion & start a course",
    realm: "academy",
  },
  grammar: {
    title: "3D Grammar Chamber",
    purpose: "Master German cases, articles, verbs & animated V2 Satzklammer drills.",
    nextHint: "Swap V2 blocks or complete a grammar drill",
    realm: "grammar",
  },
  vocab: {
    title: "3D Vocabulary Apartment",
    purpose: "Inspect animated 3D objects & drill 44 CEFR collections with audio.",
    nextHint: "Click objects in the room & pass article quizzes",
    realm: "vocab",
  },
  speaking: {
    title: "Speaking Studio",
    purpose: "Practice spoken German greetings, opinions & polite conversation with audio.",
    nextHint: "Repeat model phrases & verify spoken responses",
    realm: "tutor",
  },
  listening: {
    title: "Listening Lab",
    purpose: "Train on authentic station announcements & dialogues with comprehension checks.",
    nextHint: "Play German audio & answer comprehension questions",
    realm: "tutor",
  },
  reading: {
    title: "Reading Library",
    purpose: "Read CEFR German passages with highlighted vocabulary & inference checks.",
    nextHint: "Read the Berlin apartment text & solve the check",
    realm: "academy",
  },
  writing: {
    title: "Writing Studio",
    purpose: "Compose German emails & messages with live grammar, article & structure checks.",
    nextHint: "Draft a formal German appointment email",
    realm: "grammar",
  },
  tutor: {
    title: "AI Tutor Workspace",
    purpose: "Full ChatGPT/Gemini-grade 8-mode German AI Tutor with live corrections.",
    nextHint: "Ask any German grammar, writing, or conversation question",
    realm: "tutor",
  },
  globe: {
    title: "3D Learning Progress Globe",
    purpose: "Track verified skill mastery, missing skills & adaptive next steps.",
    nextHint: "Inspect any skill satellite to see your next milestone",
    realm: "globe",
  },
};

const TOP_NAV_ITEMS: readonly {
  id: ActiveView | "missions" | "progress";
  label: string;
  icon: typeof CompassIcon;
}[] = [
  { id: "city", label: "3D City", icon: CompassIcon },
  { id: "academy", label: "Academy", icon: GraduationCapIcon },
  { id: "grammar", label: "Grammar", icon: ScrollTextIcon },
  { id: "vocab", label: "Vocabulary", icon: LayersIcon },
  { id: "tutor", label: "AI Tutor", icon: BotIcon },
  { id: "missions", label: "Missions", icon: StarIcon },
  { id: "progress", label: "Progress", icon: BarChart3Icon },
];

const BOTTOM_DOCK_REALMS: readonly {
  id: ActiveView;
  label: string;
  icon: typeof CompassIcon;
  color: string;
}[] = [
  { id: "city", label: "3D City", icon: CompassIcon, color: "#5EEAD4" },
  { id: "academy", label: "Academy", icon: GraduationCapIcon, color: "#EAC36F" },
  { id: "grammar", label: "Grammar", icon: ScrollTextIcon, color: "#34D399" },
  { id: "vocab", label: "Vocabulary", icon: LayersIcon, color: "#10B981" },
  { id: "speaking", label: "4 Skills", icon: HeadphonesIcon, color: "#5EEAD4" },
  { id: "tutor", label: "AI Tutor", icon: BotIcon, color: "#34D399" },
  { id: "globe", label: "Globe", icon: GlobeIcon, color: "#EAC36F" },
];

const LEVEL_NAMES: Record<CefrLevel, string> = {
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper-Int.",
  C1: "Advanced",
  C2: "Proficiency",
};

/**
 * DeutschAI: German Open World — Complete 3D City, Learning Universe & AI Tutor Workspace:
 * - Launches directly into the live, walkable/drivable 3rd-person 3D German City (Berlin/Munich/Hamburg)
 *   with Brandenburg Gate, Fernsehturm, 8 interconnected districts, animated cars, tram, pedestrians,
 *   10 AI NPCs with free-response German dialogue, and enterable 3D interiors.
 * - Features a dedicated full-stage ChatGPT/Gemini-grade 8-mode AI Tutor Workspace,
 *   3D Academy (A1–C2), 3D Grammar Chamber, 3D Vocabulary Apartment, 4-Skill Studios, and 3D Progress Globe.
 */
export function UniversePlayground({
  initialRealm = "city",
  embedded = false,
  liveSnapshot,
  showPublicAuth = true,
  learnerName,
}: {
  initialRealm?: PlaygroundRealm;
  embedded?: boolean;
  liveSnapshot?: ProgressUniverseSnapshot;
  showPublicAuth?: boolean;
  learnerName?: string;
}) {
  const [destination, setDestination] = useState<ActiveView>(initialRealm);
  const [panelOpen, setPanelOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [missionModalId, setMissionModalId] = useState<string | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>(liveSnapshot?.cefrLevel ?? "A1");
  const [activeCase, setActiveCase] = useState<GrammarCaseId>("nominativ");
  const [grammarTopicId, setGrammarTopicId] = useState<string | undefined>(undefined);
  const [vocabEnv, setVocabEnv] = useState<ApartmentVocabObject["environment"]>("apartment");
  const vocabObjects = LessonManager.objectsForEnvironment(vocabEnv);
  const [selectedVocabId, setSelectedVocabId] = useState<string>(vocabObjects[0]?.id ?? "tisch");
  const [tutorContext, setTutorContext] = useState<string | undefined>(undefined);
  const [selectedSatKey, setSelectedSatKey] = useState<string>("grammar");

  const [evidence, setEvidence] = useState<EvidenceMasteryState>(() => loadEvidenceMastery());
  const [completedMissions, setCompletedMissions] = useState<string[]>(() =>
    loadCompletedMissions(),
  );

  const updateEvidence = (fn: (prev: EvidenceMasteryState) => EvidenceMasteryState) => {
    setEvidence((prev) => {
      const next = fn(prev);
      saveEvidenceMastery(next);
      return next;
    });
  };

  const recordAssessment = (
    kind: "grammar" | "vocab" | "skill",
    id: string,
    correct: boolean,
    mistakeCat?: string,
  ) => {
    updateEvidence((prev) => {
      if (!correct) {
        const cat = mistakeCat ?? "case";
        return {
          ...prev,
          errorCategories: {
            ...prev.errorCategories,
            [cat]: (prev.errorCategories[cat] ?? 0) + 1,
          },
        };
      }
      if (kind === "grammar" && !prev.completedGrammarIds.includes(id)) {
        return {
          ...prev,
          completedGrammarIds: [...prev.completedGrammarIds, id],
          xpEarned: prev.xpEarned + 25,
        };
      }
      if (kind === "vocab" && !prev.masteredVocabIds.includes(id)) {
        return {
          ...prev,
          masteredVocabIds: [...prev.masteredVocabIds, id],
          xpEarned: prev.xpEarned + 15,
        };
      }
      if (kind === "skill" && !prev.completedSkillIds.includes(id)) {
        return {
          ...prev,
          completedSkillIds: [...prev.completedSkillIds, id],
          xpEarned: prev.xpEarned + 30,
        };
      }
      return prev;
    });
  };

  const handleCompleteMission = (mission: DailyMissionSpec) => {
    if (!completedMissions.includes(mission.id)) {
      const nextIds = [...completedMissions, mission.id];
      setCompletedMissions(nextIds);
      saveCompletedMissions(nextIds);
      updateEvidence((prev) => ({
        ...prev,
        xpEarned: prev.xpEarned + mission.xpReward,
        completedSkillIds: prev.completedSkillIds.includes(mission.id)
          ? prev.completedSkillIds
          : [...prev.completedSkillIds, mission.id],
        masteredVocabIds: Array.from(
          new Set([...prev.masteredVocabIds, ...mission.vocab.map((v) => `m-${v.word}`)]),
        ),
      }));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (missionModalId) {
        setMissionModalId(null);
        return;
      }
      setPauseOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [missionModalId]);

  const info = DESTINATION_INFO[destination];
  const realm = info.realm;

  const baseSnapshot =
    liveSnapshot ??
    ProgressManager.buildSnapshot({
      currentLevel: selectedLevel,
      targetLevel: "B2",
      vocabTotal: evidence.masteredVocabIds.length,
      vocabDue: 0,
      unresolvedMistakes: Object.values(evidence.errorCategories).reduce((a, b) => a + b, 0),
    });

  // Evidence-based mastery blending (only real completed assessments & missions)
  const snapshot: ProgressUniverseSnapshot = {
    ...baseSnapshot,
    xpTotal: baseSnapshot.xpTotal + evidence.xpEarned,
    streakDays: Math.max(baseSnapshot.streakDays, completedMissions.length > 0 ? 1 : 0),
    lessonsCompleted:
      baseSnapshot.lessonsCompleted +
      evidence.completedGrammarIds.length +
      evidence.completedSkillIds.length,
    satellites: baseSnapshot.satellites.map((s) => {
      if (s.key === "grammar") {
        return {
          ...s,
          percent: Math.min(100, Math.max(s.percent, evidence.completedGrammarIds.length * 20)),
        };
      }
      if (s.key === "vocabulary") {
        return {
          ...s,
          percent: Math.min(100, Math.max(s.percent, evidence.masteredVocabIds.length * 10)),
        };
      }
      if (
        (s.key === "speaking" || s.key === "listening" || s.key === "reading" || s.key === "writing") &&
        evidence.completedSkillIds.length > 0
      ) {
        return {
          ...s,
          percent: Math.min(
            100,
            Math.max(
              s.percent,
              evidence.completedSkillIds.filter((id) => id.includes(s.key) || id.startsWith("mission-"))
                .length * 25,
            ),
          ),
        };
      }
      return s;
    }),
  };

  const activeSatellite =
    snapshot.satellites.find((s) => s.key === selectedSatKey) ?? snapshot.satellites[0]!;

  const playerLevel = Math.max(1, Math.floor(snapshot.xpTotal / 250) + 1);
  const xpIntoLevel = snapshot.xpTotal % 250;
  const xpPercent = Math.min(100, Math.round((xpIntoLevel / 250) * 100));
  const displayName = learnerName?.trim() || "Explorer";
  const displayInitial = displayName.charAt(0).toUpperCase();

  const jumpTo = (dest: ActiveView, contextTopic?: string, openDrawer?: boolean) => {
    AudioManager.playCue("transition");
    setDestination(dest);
    if (dest === "tutor") {
      setPanelOpen(false);
      if (contextTopic) setTutorContext(contextTopic);
      return;
    }
    const shouldOpen =
      openDrawer ??
      (dest === "speaking" ||
        dest === "listening" ||
        dest === "reading" ||
        dest === "writing" ||
        Boolean(contextTopic));
    setPanelOpen(shouldOpen);
    if (dest === "grammar" && contextTopic) setGrammarTopicId(contextTopic);
  };

  const campusProps: AcademyCampusSceneProps = {
    selectedLevel,
    onSelectLevel: (lvl) => {
      AudioManager.playCue("select");
      setSelectedLevel(lvl);
    },
    onEnterRoom: (room) => {
      if (room === "grammar") jumpTo("grammar", undefined, true);
      else if (room === "vocabulary") jumpTo("vocab", undefined, true);
      else if (room === "speaking") jumpTo("speaking", undefined, true);
      else jumpTo("city", undefined, false);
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
    activeEnvironment: vocabEnv,
    onChangeEnvironment: (nextEnv) => {
      setVocabEnv(nextEnv);
      const nextList = LessonManager.objectsForEnvironment(nextEnv);
      if (nextList[0]) setSelectedVocabId(nextList[0].id);
    },
    onSelectObject: (obj) => {
      AudioManager.playCue("select");
      setSelectedVocabId(obj.id);
      AudioManager.speakGerman(`${obj.article} ${obj.lemma}`);
    },
    onQuizResult: (obj, correct) => {
      recordAssessment("vocab", `3d-${obj.id}`, correct, "article");
    },
  };

  const tutorChamberProps: TutorChamberSceneProps = {
    mood: "speaking",
    mode: "learning",
    speechLine: "Willkommen im Sprachlabor! Lass uns zusammen Deutsch sprechen.",
  };

  const globeProps: ProgressGlobeSceneProps = {
    snapshot,
    selectedSatelliteKey: activeSatellite.key,
    onSelectSatellite: (sat) => {
      AudioManager.playCue("select");
      setSelectedSatKey(sat.key);
      setPanelOpen(true);
    },
  };

  const isFourSkill =
    destination === "speaking" ||
    destination === "listening" ||
    destination === "reading" ||
    destination === "writing";

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-[#0A1C16] text-[#F5F7F2]",
        embedded
          ? "h-[calc(100dvh-5.5rem)] min-h-[620px] rounded-3xl border border-[#34D399]/30 shadow-2xl"
          : "h-dvh",
      )}
    >
      {/* SLIM AAA DEEP FOREST EMERALD TOP SPATIAL BAR */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Left: DeutschAI Emblem */}
        <button
          type="button"
          onClick={() => jumpTo("city", undefined, false)}
          className="pointer-events-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[#34D399]/30 bg-[#0A1C16]/88 py-1 pr-3 pl-1.5 backdrop-blur-xl"
        >
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#10B981] to-[#34D399] font-heading text-xs font-bold text-[#071712]"
          >
            D
          </span>
          <span className="font-heading text-sm font-bold tracking-tight text-[#F5F7F2]">
            Deutsch<span className="text-[#EAC36F]">AI</span>
          </span>
        </button>

        {/* Center: Clean Spatial Navigation Bar */}
        <nav
          aria-label="Primary 3D Spatial Navigation"
          className="no-scrollbar pointer-events-auto hidden max-w-[66vw] items-center gap-0.5 overflow-x-auto rounded-full border border-[#34D399]/30 bg-[#0A1C16]/88 px-1.5 py-1 shadow-[0_10px_32px_rgba(3,12,9,0.72)] backdrop-blur-xl md:flex"
        >
          {TOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.id === "missions"
                ? Boolean(missionModalId)
                : item.id === "progress"
                  ? destination === "globe"
                  : destination === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "missions") {
                    AudioManager.playCue("transition");
                    setMissionModalId("mission-order-coffee");
                    return;
                  }
                  if (item.id === "progress") {
                    jumpTo("globe", undefined, true);
                    return;
                  }
                  jumpTo(item.id, undefined, false);
                }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all",
                  isActive
                    ? "bg-gradient-to-r from-[#10B981] to-[#059669] text-[#071712] shadow-[0_0_16px_rgba(16,185,129,0.45)]"
                    : "text-[#A5C4B8] hover:bg-white/10 hover:text-[#F5F7F2]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Learner Identity HUD + Studio Toggle + Settings */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {destination !== "tutor" && (
            <button
              type="button"
              onClick={() => setPanelOpen((o) => !o)}
              aria-label={panelOpen ? "Hide Learning Studio" : "Open Learning Studio"}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#34D399]/45 bg-[#0A1C16]/88 px-2.5 text-[11px] font-semibold text-[#5EEAD4] backdrop-blur-md hover:bg-[#173C30]"
            >
              {panelOpen ? (
                <PanelRightCloseIcon className="size-3.5" aria-hidden />
              ) : (
                <PanelRightOpenIcon className="size-3.5" aria-hidden />
              )}
              <span className="hidden sm:inline">{panelOpen ? "3D Only" : "Studio"}</span>
            </button>
          )}

          {/* Learner Level & XP Pill */}
          <div className="hidden items-center gap-2 rounded-full border border-[#34D399]/25 bg-[#0A1C16]/88 py-1 pr-3 pl-1.5 backdrop-blur-xl xl:flex">
            <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#10B981] to-[#34D399] text-[10px] font-bold text-[#071712]">
              {displayInitial}
            </span>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-[#F5F7F2]">{displayName}</span>
              <span className="rounded-full bg-[#EAC36F]/20 px-1.5 py-0.2 text-[9px] font-bold text-[#EAC36F]">
                {selectedLevel} · Lv.{playerLevel}
              </span>
              <span className="h-1.5 w-10 overflow-hidden rounded-full bg-white/15">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#5EEAD4]"
                  style={{ width: `${Math.max(8, xpPercent)}%` }}
                />
              </span>
              <span className="font-mono text-[10px] text-[#5EEAD4]">{snapshot.xpTotal} XP</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              AudioManager.playCue("transition");
              setPauseOpen(true);
            }}
            aria-label="Settings and Pause Menu (Esc)"
            className="grid size-8 cursor-pointer place-items-center rounded-full border border-white/12 bg-[#0A1C16]/88 text-[#A5C4B8] backdrop-blur-md hover:border-[#34D399]/60 hover:text-white"
          >
            <SettingsIcon className="size-3.5" aria-hidden />
          </button>

          <button
            type="button"
            onClick={() => setMissionModalId("mission-order-coffee")}
            aria-label="Daily Missions"
            className="relative grid size-8 cursor-pointer place-items-center rounded-full border border-white/12 bg-[#0A1C16]/88 text-[#A5C4B8] backdrop-blur-md hover:border-[#EAC36F]/70 hover:text-[#EAC36F]"
          >
            <BellIcon className="size-3.5" aria-hidden />
            {completedMissions.length === 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full bg-[#EAC36F] text-[8px] font-bold text-[#0A1C16]">
                1
              </span>
            )}
          </button>

          {showPublicAuth && (
            <Link
              href="/sign-in"
              className="shrink-0 rounded-full border border-[#EAC36F]/55 bg-[#EAC36F]/15 px-3 py-1 text-xs font-semibold whitespace-nowrap text-[#EAC36F] backdrop-blur-md hover:bg-[#EAC36F] hover:text-[#0A1C16]"
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      {/* LIVE FULL-VIEWPORT 3D OPEN WORLD / REALM / AI TUTOR WORKSPACE */}
      <div className="size-full">
        {destination === "tutor" ? (
          <AiTutorWorkspace
            level={selectedLevel}
            evidence={evidence}
            initialContext={tutorContext}
            onRecordResult={recordAssessment}
          />
        ) : (
          <>
            {realm === "city" && (
              <div className="size-full">
                <PublicWorldExperience fullscreen compact />
              </div>
            )}
            {realm === "academy" && (
              <SceneHost
                load={loadCampusScene}
                decorative={false}
                sceneProps={campusProps}
                fallback={<SpatialLoadingFallback title={info.title} subtitle={info.purpose} />}
                className="size-full"
              />
            )}
            {realm === "grammar" && (
              <SceneHost
                load={loadGrammarRoom}
                decorative={false}
                sceneProps={grammarProps}
                fallback={<SpatialLoadingFallback title={info.title} subtitle={info.purpose} />}
                className="size-full"
              />
            )}
            {realm === "vocab" && (
              <SceneHost
                load={loadApartmentScene}
                decorative={false}
                sceneProps={vocabProps}
                fallback={<SpatialLoadingFallback title={info.title} subtitle={info.purpose} />}
                className="size-full"
              />
            )}
            {realm === "tutor" && (
              <SceneHost
                load={loadTutorChamber}
                decorative={false}
                sceneProps={tutorChamberProps}
                fallback={<SpatialLoadingFallback title={info.title} subtitle={info.purpose} />}
                className="size-full"
              />
            )}
            {realm === "globe" && (
              <SceneHost
                load={loadProgressGlobe}
                decorative={false}
                sceneProps={globeProps}
                fallback={<SpatialLoadingFallback title={info.title} subtitle={info.purpose} />}
                className="size-full"
              />
            )}
          </>
        )}
      </div>

      {/* COLLAPSIBLE LEARNING STUDIO DRAWER (For Academy, Grammar, Vocab, 4-Skills, City Dossiers & Globe) */}
      {destination !== "tutor" && panelOpen && (
        <aside
          aria-label={`${info.title} Learning Studio`}
          className="holo-pod absolute top-14 right-3 bottom-16 z-20 flex w-[min(26rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-3xl p-4"
        >
          <div className="mb-3 flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.16em] text-[#5EEAD4] uppercase">
                <SparklesIcon className="size-3" aria-hidden />
                {selectedLevel} · {LEVEL_NAMES[selectedLevel]}
              </p>
              <h2 className="truncate font-heading text-lg font-semibold text-[#F5F7F2]">
                {info.title}
              </h2>
              <p className="text-[11px] text-[#A5C4B8]">{info.nextHint}</p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Collapse learning panel"
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#9BA8BE] hover:text-white"
            >
              3D Only
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {destination === "city" && <CityDossierPanel onJump={(d, c) => jumpTo(d, c, true)} />}
            {destination === "academy" && (
              <AcademyStudioPanel
                level={selectedLevel}
                onSelectLevel={setSelectedLevel}
                onJump={(d, c) => jumpTo(d, c, true)}
              />
            )}
            {destination === "grammar" && (
              <GrammarStudioPanel
                initialTopicId={grammarTopicId}
                evidence={evidence}
                onRecordResult={recordAssessment}
                onAskTutor={(ctx) => jumpTo("tutor", ctx)}
              />
            )}
            {destination === "vocab" && (
              <VocabularyStudioPanel
                evidence={evidence}
                onRecordResult={recordAssessment}
                onAskTutor={(ctx) => jumpTo("tutor", ctx)}
              />
            )}
            {destination === "globe" && (
              <GlobeDossierPanel
                satellite={activeSatellite}
                evidence={evidence}
                onJump={(d) => jumpTo(d, undefined, true)}
              />
            )}
            {isFourSkill && (
              <FourSkillsStudioPanel
                skill={destination}
                onSelectSkill={(s) => setDestination(s)}
                onRecordResult={recordAssessment}
              />
            )}
          </div>
        </aside>
      )}

      {/* SLIM BOTTOM SPATIAL DOCK */}
      <nav
        aria-label="3D Universe Realms"
        className="holo-dock no-scrollbar absolute inset-x-2 bottom-2.5 z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-full p-1.5"
      >
        {BOTTOM_DOCK_REALMS.map((r) => {
          const Icon = r.icon;
          const active = destination === r.id || (r.id === "speaking" && isFourSkill);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => jumpTo(r.id)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all sm:h-9 sm:px-3 sm:text-xs",
                active
                  ? "bg-gradient-to-r from-[#10B981] to-[#059669] text-[#071712] shadow-[0_0_20px_rgba(16,185,129,0.45)]"
                  : "text-[#A5C4B8] hover:bg-white/10 hover:text-[#F5F7F2]",
              )}
            >
              <Icon
                className="size-3.5 shrink-0"
                style={{ color: active ? "#071712" : r.color }}
                aria-hidden
              />
              <span>{r.label}</span>
            </button>
          );
        })}
      </nav>

      {/* PLAYABLE 5-STEP DAILY MISSION MODAL */}
      {missionModalId && (
        <DailyMissionModal
          missionId={missionModalId}
          completedIds={completedMissions}
          onCompleteMission={handleCompleteMission}
          onClose={() => setMissionModalId(null)}
        />
      )}

      {/* 10-SECTION AAA PAUSE MENU (Esc / Settings Gear) */}
      {pauseOpen && (
        <ImmersiveMenu
          account={null}
          onClose={() => setPauseOpen(false)}
          onNavigateRealm={(nextRealm) => jumpTo(nextRealm)}
        />
      )}
    </div>
  );
}

function SpatialLoadingFallback({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex size-full flex-col items-center justify-center bg-gradient-to-b from-[#0A1C16] via-[#133329] to-[#0A1C16] p-6 text-center text-[#F5F7F2]">
      <span className="rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#5EEAD4] uppercase">
        DeutschAI · German Open World
      </span>
      <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">{title}</p>
      <p className="mt-1.5 max-w-md text-xs text-[#A5C4B8]">{subtitle}</p>
    </div>
  );
}
