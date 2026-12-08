"use client";

import {
  BookOpenIcon,
  BotIcon,
  CompassIcon,
  Gamepad2Icon,
  GlobeIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  HomeIcon,
  MicIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PenLineIcon,
  ScrollTextIcon,
  SparklesIcon,
  ZapIcon,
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
import {
  AcademyStudioPanel,
  CityDossierPanel,
  FourSkillsStudioPanel,
  GlobeDossierPanel,
  GrammarStudioPanel,
  TutorStudioPanel,
  VocabularyStudioPanel,
  type StudioDestination,
} from "@/components/universe/studio-drawers";
import type { CefrLevel } from "@/lib/api/queries";
import {
  loadEvidenceMastery,
  saveEvidenceMastery,
  type EvidenceMasteryState,
} from "@/lib/learning-studios";
import type { CharacterMood } from "@/lib/simulators";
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

type PlaygroundRealm = "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe";

const DESTINATION_INFO: Record<
  StudioDestination,
  { title: string; purpose: string; nextHint: string; realm: PlaygroundRealm }
> = {
  city: {
    title: "Home City Hub",
    purpose: "Explore 8 German districts & inspect each building's real-world learning activities.",
    nextHint: "Open Café am Markt dossier or drive with F",
    realm: "city",
  },
  academy: {
    title: "A1–C2 Academy",
    purpose: "Structured 71-course CEFR curriculum from A1 Beginner to C2 Proficiency.",
    nextHint: "Select your CEFR building & start a lesson",
    realm: "academy",
  },
  grammar: {
    title: "Grammar Academy (18 Categories)",
    purpose: "Master German cases, articles, verbs & Satzklammer with graded exercises.",
    nextHint: "Complete a grammar drill to earn verified mastery",
    realm: "grammar",
  },
  vocab: {
    title: "Vocabulary Academy",
    purpose: "Inspect 3D objects & drill 44 CEFR collections with articles, plurals & audio.",
    nextHint: "Pass 3 article quizzes to raise Vocabulary mastery",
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
    purpose: "Train on authentic station announcements & pharmacy dialogues with comprehension checks.",
    nextHint: "Play German audio & answer comprehension questions",
    realm: "tutor",
  },
  reading: {
    title: "Reading Library",
    purpose: "Read CEFR German passages with highlighted vocabulary & inference checks.",
    nextHint: "Read the Berlin apartment text & solve the inference check",
    realm: "academy",
  },
  writing: {
    title: "Writing Studio",
    purpose: "Compose German emails & messages with live grammar, article & structure checks.",
    nextHint: "Draft a formal German appointment email",
    realm: "grammar",
  },
  tutor: {
    title: "5-Mode AI Tutor",
    purpose: "Personal German coach in Learning, Immersion, Grammar, Vocabulary & Exam modes.",
    nextHint: "Write a German sentence to get live corrections",
    realm: "tutor",
  },
  globe: {
    title: "Learning Progress Globe",
    purpose: "Track verified skill mastery, missing skills & adaptive next-step recommendations.",
    nextHint: "Click any skill satellite to see your next milestone",
    realm: "globe",
  },
};

const NAV_DESTINATIONS: {
  id: StudioDestination;
  label: string;
  icon: typeof CompassIcon;
  color: string;
}[] = [
  { id: "city", label: "3D City", icon: CompassIcon, color: "#38BDF8" },
  { id: "academy", label: "3D Academy", icon: GraduationCapIcon, color: "#D7B56D" },
  { id: "grammar", label: "3D Grammar", icon: ScrollTextIcon, color: "#8B5CF6" },
  { id: "vocab", label: "3D Apartment", icon: HomeIcon, color: "#3B82F6" },
  { id: "speaking", label: "Speaking", icon: MicIcon, color: "#38BDF8" },
  { id: "listening", label: "Listening", icon: HeadphonesIcon, color: "#A78BFA" },
  { id: "reading", label: "Reading", icon: BookOpenIcon, color: "#D7B56D" },
  { id: "writing", label: "Writing", icon: PenLineIcon, color: "#38BDF8" },
  { id: "tutor", label: "3D AI Tutor", icon: BotIcon, color: "#A78BFA" },
  { id: "globe", label: "3D Globe", icon: GlobeIcon, color: "#D7B56D" },
];

/**
 * DeutschAI 3.0 — Complete 3D Spatial Learning Experience:
 * Pairs full-viewport 3D environments (City, A1–C2 Campus, Grammar Chamber, Vocabulary Apartment,
 * AI Tutor Sanctuary, Learning Progress Globe) with a Persistent Spatial Orientation Bar
 * (Where am I? What am I learning? What should I do next?) and collapsible interactive
 * learning studio drawers backed by real curriculum & evidence-based mastery tracking.
 */
export function UniversePlayground({
  initialRealm = "city",
  embedded = false,
  liveSnapshot,
  showPublicAuth = true,
}: {
  initialRealm?: PlaygroundRealm;
  embedded?: boolean;
  liveSnapshot?: ProgressUniverseSnapshot;
  showPublicAuth?: boolean;
}) {
  const [destination, setDestination] = useState<StudioDestination>(initialRealm);
  const [panelOpen, setPanelOpen] = useState(true);
  const [pauseOpen, setPauseOpen] = useState(false);

  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>(liveSnapshot?.cefrLevel ?? "A1");
  const [activeCase, setActiveCase] = useState<GrammarCaseId>("nominativ");
  const [grammarTopicId, setGrammarTopicId] = useState<string | undefined>(undefined);
  const [vocabEnv, setVocabEnv] = useState<ApartmentVocabObject["environment"]>("apartment");
  const vocabObjects = LessonManager.objectsForEnvironment(vocabEnv);
  const [selectedVocabId, setSelectedVocabId] = useState<string>(vocabObjects[0]?.id ?? "tisch");
  const [tutorMode, setTutorMode] = useState<
    "learning" | "immersion" | "grammar" | "vocabulary" | "exam"
  >("learning");
  const [tutorMood, setTutorMood] = useState<CharacterMood>("listening");
  const [tutorLine, setTutorLine] = useState<string>(
    "Hallo! Wähle einen Modus und schreib mir auf Deutsch.",
  );
  const [tutorContext, setTutorContext] = useState<string | undefined>(undefined);
  const [selectedSatKey, setSelectedSatKey] = useState<string>("grammar");

  const [evidence, setEvidence] = useState<EvidenceMasteryState>(() => loadEvidenceMastery());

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

  const info = DESTINATION_INFO[destination];
  const realm = info.realm;

  const baseSnapshot =
    liveSnapshot ??
    ProgressManager.buildSnapshot({
      currentLevel: selectedLevel,
      targetLevel: "B2",
      vocabTotal: Math.max(evidence.masteredVocabIds.length, 0),
      vocabDue: 0,
      unresolvedMistakes: Object.values(evidence.errorCategories).reduce((a, b) => a + b, 0),
    });

  // Blend verified assessment completions into the Progress Globe (never from page visits)
  const snapshot: ProgressUniverseSnapshot = {
    ...baseSnapshot,
    xpTotal: baseSnapshot.xpTotal + evidence.xpEarned,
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
      return s;
    }),
  };

  const activeSatellite =
    snapshot.satellites.find((s) => s.key === selectedSatKey) ?? snapshot.satellites[0]!;

  const jumpTo = (dest: StudioDestination, contextTopic?: string) => {
    AudioManager.playCue("transition");
    setDestination(dest);
    setPanelOpen(true);
    if (dest === "grammar" && contextTopic) setGrammarTopicId(contextTopic);
    if (dest === "tutor" && contextTopic) setTutorContext(contextTopic);
  };

  const campusProps: AcademyCampusSceneProps = {
    selectedLevel,
    onSelectLevel: (lvl) => {
      AudioManager.playCue("select");
      setSelectedLevel(lvl);
    },
    onEnterRoom: (room) => {
      if (room === "grammar") jumpTo("grammar");
      else if (room === "vocabulary") jumpTo("vocab");
      else if (room === "speaking") jumpTo("speaking");
      else jumpTo("city");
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

  const tutorProps: TutorChamberSceneProps = {
    mood: tutorMood,
    mode: tutorMode === "immersion" ? "immersion" : "learning",
    speechLine: tutorLine,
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
        "relative w-full overflow-hidden bg-[#0B0E14] text-[#F4F7FB]",
        embedded
          ? "h-[calc(100dvh-7.25rem)] min-h-[580px] rounded-3xl border border-sky-400/25 shadow-2xl"
          : "h-dvh",
      )}
    >
      {/* Persistent Spatial Orientation Header ("Where am I? What am I learning? What's next?") */}
      <div
        className={cn(
          "pointer-events-none z-30 flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5 sm:px-5",
          showPublicAuth ? "fixed inset-x-0 top-0" : "absolute inset-x-0 top-0",
        )}
      >
        <div className="holo-dock pointer-events-auto flex min-w-0 items-center gap-2 rounded-full px-3 py-1.5">
          <Link
            href="/"
            className="grid size-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6] text-[10px] font-bold text-[#0B0E14]"
            aria-label="DeutschAI Home"
          >
            D
          </Link>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#F4F7FB]">
              <span className="text-[#38BDF8]">{selectedLevel}</span> · {info.title}
            </p>
            <p className="hidden truncate text-[10px] text-[#9AA7BD] md:block">{info.purpose}</p>
          </div>
          <span className="hidden items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-[#D7B56D] sm:inline-flex">
            <ZapIcon className="size-3" aria-hidden />
            {snapshot.xpTotal} XP
          </span>
        </div>

        <div className="holo-dock pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1">
          <button
            type="button"
            onClick={() => setPanelOpen((o) => !o)}
            aria-label={panelOpen ? "Hide Learning Studio Panel" : "Open Learning Studio Panel"}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/35"
          >
            {panelOpen ? (
              <PanelRightCloseIcon className="size-3.5" aria-hidden />
            ) : (
              <PanelRightOpenIcon className="size-3.5" aria-hidden />
            )}
            <span className="hidden sm:inline">{panelOpen ? "Hide Studio" : "Open Studio"}</span>
          </button>

          {showPublicAuth && (
            <>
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
                <span className="hidden lg:inline">Menu (Esc)</span>
              </button>
              <Link
                href="/sign-in"
                className="hidden rounded-full px-2 py-1 text-xs font-medium text-[#DCE7F8] hover:bg-white/10 sm:inline"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-3 py-1 text-xs font-semibold text-white"
              >
                Save Free
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Live 3D Spatial World Stage */}
      <div className="size-full">
        {realm === "city" && (
          <div className={cn("size-full overflow-y-auto", showPublicAuth ? "px-2 pt-15 pb-20" : "pt-14 pb-20")}>
            <PublicWorldExperience fullscreen />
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
            sceneProps={tutorProps}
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
      </div>

      {/* Floating Spatial Interactive Learning Studio Drawer */}
      {panelOpen && (
        <aside
          aria-label={`${info.title} Learning Studio`}
          className="holo-pod absolute top-16 right-3 bottom-18 z-20 flex w-[min(26rem,calc(100%-1.5rem))] flex-col overflow-hidden rounded-3xl p-4"
        >
          <div className="mb-3 flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
                <SparklesIcon className="size-3" aria-hidden />
                Interactive Learning Studio
              </p>
              <h2 className="truncate font-heading text-lg font-semibold text-[#F4F7FB]">
                {info.title}
              </h2>
              <p className="text-[11px] text-[#9AA7BD]">Next: {info.nextHint}</p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Collapse learning panel"
              className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#9AA7BD] hover:text-white"
            >
              3D Only
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {destination === "city" && <CityDossierPanel onJump={jumpTo} />}
            {destination === "academy" && (
              <AcademyStudioPanel
                level={selectedLevel}
                onSelectLevel={setSelectedLevel}
                onJump={jumpTo}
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
            {destination === "tutor" && (
              <TutorStudioPanel
                key={tutorContext ?? "default"}
                mode={tutorMode}
                onChangeMode={setTutorMode}
                initialContext={tutorContext}
                onSpeakReply={(line) => {
                  setTutorMood("speaking");
                  setTutorLine(line);
                }}
                onRecordMistake={(cat) => recordAssessment("grammar", "tutor-check", false, cat)}
              />
            )}
            {destination === "globe" && (
              <GlobeDossierPanel
                satellite={activeSatellite}
                evidence={evidence}
                onJump={(d) => jumpTo(d)}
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

      {/* Floating Bottom-Center Spatial Navigation Orbit (All Learning Studios + 4 Skills) */}
      <nav
        aria-label="3D Universe Realms"
        className="holo-dock no-scrollbar absolute inset-x-2 bottom-2.5 z-30 mx-auto flex w-fit max-w-[calc(100%-1rem)] items-center gap-1 overflow-x-auto rounded-full p-1.5"
      >
        {NAV_DESTINATIONS.map((r) => {
          const Icon = r.icon;
          const active = destination === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => jumpTo(r.id)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all sm:h-9 sm:px-3 sm:text-xs",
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
          onNavigateRealm={(nextRealm) => jumpTo(nextRealm)}
        />
      )}
    </div>
  );
}

function SpatialLoadingFallback({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex size-full flex-col items-center justify-center bg-[#0B0E14] p-6 text-center text-[#F4F7FB]">
      <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sky-300 uppercase">
        DeutschAI 3.0 · 3D Universe
      </span>
      <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">{title}</p>
      <p className="mt-1.5 max-w-md text-xs text-[#9AA7BD]">{subtitle}</p>
    </div>
  );
}
