"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowLeftIcon,
  AwardIcon,
  BookOpenIcon,
  BoxIcon,
  CheckCircle2Icon,
  FlameIcon,
  GraduationCapIcon,
  MessagesSquareIcon,
  RotateCcwIcon,
  ScanEyeIcon,
  SparklesIcon,
  TurtleIcon,
  Volume2Icon,
  XCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { SceneHost } from "@/components/three/scene-host";
import type { SimulatorSceneProps } from "@/components/three/scenes/simulator-scene";
import { tutorErrorMessage } from "@/components/tutor/answer-view";
import { RolePlay } from "@/components/tutor/role-play";
import {
  useConversationMessages,
  useScenarios,
  useStartConversation,
  type Conversation,
} from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import {
  detectCompletedObjectives,
  SIMULATOR_ENVIRONMENTS,
  simulatorById,
  type CharacterMood,
  type SimulatorDrill,
  type SimulatorEnvironment,
  type SimulatorId,
} from "@/lib/simulators";
import { cn } from "@/lib/utils";

const loadSimulatorScene = () => import("@/components/three/scenes/simulator-scene");

function speakGerman(text: string, rate = 0.96) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}

/**
 * Playable 3D Simulator Studio (Cinematic & Top-Level Pedagogy): pairs an ACES-filmic 3D
 * German interior + animated AI Tutor character with three integrated mastery modes:
 *   1. Live AI Mission (backend SSE Role-Play + auto-detected objectives + CEFR quick phrases)
 *   2. 3D Active-Recall Drill (camera flies directly to masked 3D objects for case/gender mastery)
 *   3. 3D Vocabulary Explorer (gender-coded articles, Akkusativ/Dativ showcase, dual-speed audio)
 */
export function WorldSimulator({ envId }: { envId: SimulatorId }) {
  const env = simulatorById(envId);
  const [selectedKey, setSelectedKey] = useState<string | null>(env.objects[0]?.key ?? null);
  const [overview, setOverview] = useState(true);
  const [tab, setTab] = useState<"mission" | "drill" | "objects">("mission");
  const [theater, setTheater] = useState(false);
  const [characterMood, setCharacterMood] = useState<CharacterMood>("idle");
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [exploredKeys, setExploredKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [learnerTurns, setLearnerTurns] = useState<string[]>([]);
  const [celebrationTick, setCelebrationTick] = useState(0);

  // Spatial 3D Active-Recall Drill state
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillChoice, setDrillChoice] = useState<string | null>(null);
  const [solvedDrillIds, setSolvedDrillIds] = useState<ReadonlySet<string>>(() => new Set());
  const [drillStreak, setDrillStreak] = useState(0);

  const scenarios = useScenarios();
  const startConversation = useStartConversation();

  const currentDrill: SimulatorDrill = env.drills[drillIndex] ?? env.drills[0]!;
  const drillAnswered = drillChoice !== null;
  const drillCorrect = drillChoice === currentDrill.correct;

  // In 3D Drill mode, automatically focus the camera on the challenge's 3D object!
  const effectiveSelectedKey = tab === "drill" ? currentDrill.objectKey : selectedKey;
  const effectiveOverview = tab === "drill" ? false : overview;

  const chosenObject = env.objects.find((o) => o.key === effectiveSelectedKey) ?? env.objects[0]!;
  const matchedScenario = scenarios.data?.find((s) => s.code === env.scenarioCode);

  const objectiveStatus = detectCompletedObjectives(env, learnerTurns);
  const completedObjectiveCount = objectiveStatus.filter(Boolean).length;

  function fireCelebration() {
    setCelebrationTick((n) => n + 1);
  }

  function selectObject(key: string) {
    setSelectedKey(key);
    setOverview(false);
    if (tab !== "drill") setTab("objects");
    playCue("select");
    setExploredKeys((prev) => new Set(prev).add(key));
  }

  function enterDrillMode() {
    setTab("drill");
    setSelectedKey(currentDrill.objectKey);
    setOverview(false);
    playCue("transition");
  }

  function answerDrill(option: string) {
    if (drillChoice !== null) return;
    setDrillChoice(option);
    setExploredKeys((prev) => new Set(prev).add(currentDrill.objectKey));
    if (option === currentDrill.correct) {
      setCharacterMood("success");
      setSolvedDrillIds((prev) => new Set(prev).add(currentDrill.id));
      setDrillStreak((s) => s + 1);
      fireCelebration();
      playCue("achievement");
      speakGerman(currentDrill.fullSentenceDe, 0.94);
    } else {
      setCharacterMood("encouragement");
      setDrillStreak(0);
      playCue("error");
    }
  }

  function nextDrill() {
    const nextIdx = (drillIndex + 1) % env.drills.length;
    setDrillIndex(nextIdx);
    setDrillChoice(null);
    setCharacterMood("idle");
    const nextTarget = env.drills[nextIdx];
    if (nextTarget) {
      setSelectedKey(nextTarget.objectKey);
    }
    playCue("transition");
  }

  function resetDrills() {
    setDrillIndex(0);
    setDrillChoice(null);
    setSolvedDrillIds(new Set());
    setDrillStreak(0);
    setCharacterMood("idle");
    if (env.drills[0]) setSelectedKey(env.drills[0].objectKey);
  }

  function handleLearnerTurn(text: string) {
    setLearnerTurns((prev) => {
      const next = [...prev, text];
      const beforeCount = detectCompletedObjectives(env, prev).filter(Boolean).length;
      const afterCount = detectCompletedObjectives(env, next).filter(Boolean).length;
      if (afterCount > beforeCount) {
        fireCelebration();
        setCharacterMood("success");
        playCue("achievement");
        toast.success(`Mission objective ${afterCount}/${env.objectives.length} unlocked!`);
      }
      return next;
    });
  }

  function launchMission() {
    playCue("transition");
    setCharacterMood("thinking");
    startConversation.mutate(
      { mode: "role_play", scenario_code: env.scenarioCode },
      {
        onSuccess: (conversation) => {
          setActiveConversation(conversation);
          setCharacterMood("speaking");
          setTab("mission");
          playCue("correct");
        },
        onError: (err) => {
          setCharacterMood("idle");
          toast.error(tutorErrorMessage(err));
        },
      },
    );
  }

  const sceneProps: SimulatorSceneProps = {
    envId: env.id,
    selectedObjectKey: effectiveSelectedKey,
    overview: effectiveOverview,
    characterMood,
    onSelectObject: selectObject,
    maskSelectedLabel: tab === "drill" && !drillAnswered,
    celebrationTick,
    theater,
    onToggleTheater: () => setTheater((t) => !t),
  };

  return (
    <div className="space-y-6">
      {/* Environment quick switcher — single-row horizontal rail on mobile */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/world/city"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeftIcon className="size-4" aria-hidden />
            Back to Open-World City
          </Link>
          <span className="text-muted-foreground/40" aria-hidden>
            ·
          </span>
          <Link
            href="/courses/map"
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            A1–C1 Map
          </Link>
          <span className="text-muted-foreground/40" aria-hidden>
            ·
          </span>
          <Link
            href="/academy"
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            Academy KB
          </Link>
        </div>
        <nav
          aria-label="3D Simulator Environments"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {SIMULATOR_ENVIRONMENTS.map((item) => {
            const active = item.id === env.id;
            return (
              <Link
                key={item.id}
                href={`/world/${item.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:py-1",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                <span className="mr-1 font-heading font-semibold opacity-80">{item.level}</span>
                <span lang="de">{item.titleDe}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Main 3D Stage + Interactive Mission / 3D Drill / Vocabulary Studio */}
      <div
        className={cn(
          "grid gap-6",
          theater ? "grid-cols-1" : "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]",
        )}
      >
        {/* Left / Top: Live Cinematic 3D Simulator Stage */}
        <div className="min-w-0 space-y-3">
          <SceneHost
            load={loadSimulatorScene}
            decorative={false}
            sceneProps={sceneProps}
            className={cn(
              "rounded-3xl border bg-sidebar shadow-raised transition-[height] duration-300",
              theater
                ? "aspect-[16/9] min-h-[300px] lg:aspect-auto lg:h-[680px]"
                : "aspect-[4/3] min-h-[290px] sm:aspect-[16/10] lg:aspect-auto lg:h-[600px]",
            )}
            fallback={
              <Simulator2DFallback
                env={env}
                selectedKey={effectiveSelectedKey}
                onSelect={selectObject}
              />
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                <strong className="text-foreground">{exploredKeys.size}</strong>/{env.objects.length}{" "}
                3D props
              </span>
              <span aria-hidden>·</span>
              <span>
                <strong className="text-foreground">{solvedDrillIds.size}</strong>/{env.drills.length}{" "}
                3D drills
              </span>
              <span aria-hidden>·</span>
              <span>
                <strong className="text-foreground">{completedObjectiveCount}</strong>/
                {env.objectives.length} goals
              </span>
            </div>
            {tab !== "drill" && (
              <Button
                variant="outline"
                size="sm"
                aria-pressed={overview}
                onClick={() => setOverview((v) => !v)}
                className="rounded-full"
              >
                <ScanEyeIcon className="size-4" aria-hidden />
                {overview ? `Zoom to ${chosenObject.article} ${chosenObject.noun}` : "Show whole room"}
              </Button>
            )}
          </div>
        </div>

        {/* Right / Docked: 3-Mode Top-Level Learning Studio */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* 3-Mode Studio Tabs */}
          <div
            role="tablist"
            aria-label="Simulator learning mode"
            className="grid grid-cols-3 gap-1 rounded-2xl border bg-muted/50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mission"}
              onClick={() => setTab("mission")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 sm:text-sm",
                tab === "mission"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MessagesSquareIcon className="size-3.5 shrink-0 sm:size-4" aria-hidden />
              <span>AI Mission</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "drill"}
              onClick={enterDrillMode}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 sm:text-sm",
                tab === "drill"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <GraduationCapIcon className="size-3.5 shrink-0 sm:size-4" aria-hidden />
              <span>
                3D Drill
                <span className="max-sm:hidden">
                  {" "}
                  ({solvedDrillIds.size}/{env.drills.length})
                </span>
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "objects"}
              onClick={() => setTab("objects")}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 sm:text-sm",
                tab === "objects"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BoxIcon className="size-3.5 shrink-0 sm:size-4" aria-hidden />
              <span>3D Props</span>
            </button>
          </div>

          {tab === "mission" ? (
            <section
              aria-labelledby="mission-heading"
              className="flex flex-1 flex-col gap-4 rounded-3xl border bg-card p-4 shadow-card sm:p-5"
            >
              {activeConversation ? (
                <>
                  {/* Compact live mission tracker strip while chatting */}
                  <div className="rounded-2xl border bg-muted/35 p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        Live Mission Progress ({completedObjectiveCount}/{env.objectives.length})
                      </span>
                      <span className="text-muted-foreground">{env.level} · Real AI Tutor</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-stamp transition-all duration-500"
                        style={{
                          width: `${(completedObjectiveCount / env.objectives.length) * 100}%`,
                        }}
                      />
                    </div>
                    <ul className="mt-2.5 grid gap-1 text-xs">
                      {env.objectives.map((goal, idx) => {
                        const done = objectiveStatus[idx] ?? false;
                        return (
                          <li
                            key={goal}
                            className={cn(
                              "flex items-start gap-1.5",
                              done ? "font-medium text-foreground" : "text-muted-foreground",
                            )}
                          >
                            <CheckCircle2Icon
                              className={cn(
                                "mt-0.5 size-3.5 shrink-0",
                                done ? "text-primary" : "text-muted-foreground/45",
                              )}
                              aria-hidden
                            />
                            <span className={done ? "line-through decoration-primary/60" : undefined}>
                              {goal}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <LiveSimulatorRolePlay
                    conversation={activeConversation}
                    scenario={matchedScenario}
                    quickPhrases={env.quickPhrases}
                    onCharacterStateChange={setCharacterMood}
                    onUserMessageSent={handleLearnerTurn}
                  />
                </>
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                        <SparklesIcon className="size-3.5" aria-hidden />
                        {env.level} Interactive Mission · {env.character.roleDe} (
                        {env.character.roleEn})
                      </span>
                      <h2 id="mission-heading" className="mt-2.5 font-heading text-2xl font-semibold">
                        {env.missionTitle}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Speak or write in German with <strong>{env.character.name}</strong>. Your
                        messages are evaluated live with inline grammar corrections, automatic goal
                        tracking, and real server XP.
                      </p>
                    </div>

                    {/* Starter German phrase card with dual-speed audio */}
                    <div className="rounded-2xl border bg-muted/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Useful opening line
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => speakGerman(env.starterPromptDe, 0.96)}
                            className="h-7 rounded-full px-2.5 text-xs"
                          >
                            <Volume2Icon className="size-3.5" aria-hidden />
                            Normal
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => speakGerman(env.starterPromptDe, 0.7)}
                            className="h-7 rounded-full px-2.5 text-xs"
                          >
                            <TurtleIcon className="size-3.5" aria-hidden />
                            0.7× Slow
                          </Button>
                        </div>
                      </div>
                      <p lang="de" className="mt-1 font-heading text-base font-semibold">
                        „{env.starterPromptDe}“
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{env.starterPromptEn}</p>
                    </div>

                    {/* Mission objectives checklist */}
                    <div>
                      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        Mission objectives (auto-tracked)
                      </h3>
                      <ul className="mt-2 space-y-2 text-sm">
                        {env.objectives.map((goal) => (
                          <li key={goal} className="flex items-start gap-2">
                            <CheckCircle2Icon
                              className="mt-0.5 size-4 shrink-0 text-primary"
                              aria-hidden
                            />
                            <span>{goal}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Authentic German cultural etiquette tip */}
                    <div className="rounded-2xl border border-stamp/35 bg-stamp/10 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <BookOpenIcon className="size-3.5 text-primary" aria-hidden />
                        {env.culturalNote.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {env.culturalNote.body}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <Button
                      size="lg"
                      onClick={launchMission}
                      disabled={startConversation.isPending}
                      className="w-full rounded-full sm:flex-1"
                    >
                      <MessagesSquareIcon className="size-4 shrink-0" aria-hidden />
                      <span className="truncate">
                        {startConversation.isPending
                          ? `Calling ${env.character.name}…`
                          : `Start live mission with ${env.character.name}`}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={enterDrillMode}
                      className="w-full rounded-full sm:w-auto"
                    >
                      <GraduationCapIcon className="size-4" aria-hidden />
                      Try 3D Drill
                    </Button>
                  </div>
                </div>
              )}
            </section>
          ) : tab === "drill" ? (
            /* SPATIAL 3D ACTIVE-RECALL DRILL STUDIO */
            <section
              aria-labelledby="drill-heading"
              className="flex flex-1 flex-col justify-between gap-4 rounded-3xl border bg-card p-5 shadow-card"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                    <GraduationCapIcon className="size-3.5" aria-hidden />
                    {currentDrill.focusTag} · {drillIndex + 1}/{env.drills.length}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    {drillStreak > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stamp/20 px-2.5 py-0.5 font-semibold text-foreground">
                        <FlameIcon className="size-3.5 text-primary" aria-hidden />
                        {drillStreak} streak
                      </span>
                    )}
                    <span className="font-medium text-muted-foreground">
                      {solvedDrillIds.size}/{env.drills.length} mastered
                    </span>
                  </div>
                </div>

                {/* Progress bar across the 3D room's drills */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${(solvedDrillIds.size / env.drills.length) * 100}%` }}
                  />
                </div>

                <div>
                  <h2 id="drill-heading" className="text-sm font-medium text-muted-foreground">
                    {currentDrill.promptEn}
                  </h2>
                  <p
                    lang="de"
                    className="mt-2 rounded-2xl border bg-muted/40 p-4 font-heading text-xl leading-snug font-semibold text-foreground"
                  >
                    {drillAnswered ? currentDrill.fullSentenceDe : currentDrill.sentenceDe}
                  </p>
                </div>

                {/* Multiple-choice spatial grammar options — 3 balanced columns even on phones */}
                <div className="grid grid-cols-3 gap-2">
                  {currentDrill.options.map((opt) => {
                    const isPicked = drillChoice === opt;
                    const isRight = opt === currentDrill.correct;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={drillAnswered}
                        onClick={() => answerDrill(opt)}
                        lang="de"
                        className={cn(
                          "cursor-pointer truncate rounded-2xl border px-2 py-3 text-center font-heading text-sm font-semibold transition-all disabled:cursor-default sm:px-4 sm:text-base",
                          !drillAnswered &&
                            "border-border bg-background hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5",
                          drillAnswered &&
                            isRight &&
                            "border-primary bg-primary text-primary-foreground shadow-sm",
                          drillAnswered &&
                            isPicked &&
                            !isRight &&
                            "border-destructive/60 bg-destructive/10 text-destructive",
                          drillAnswered && !isPicked && !isRight && "opacity-50",
                        )}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {/* Instant Grammar Rule & Dual-Speed Audio Feedback */}
                {drillAnswered && (
                  <div
                    className={cn(
                      "rounded-2xl border p-4 text-sm",
                      drillCorrect
                        ? "border-primary/40 bg-primary/8"
                        : "border-stamp/50 bg-stamp/10",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 font-semibold text-foreground">
                        {drillCorrect ? (
                          <>
                            <AwardIcon className="size-4 text-primary" aria-hidden />
                            Ausgezeichnet! Exact German form.
                          </>
                        ) : (
                          <>
                            <XCircleIcon className="size-4 text-destructive" aria-hidden />
                            Correct answer: <span lang="de">{currentDrill.correct}</span>
                          </>
                        )}
                      </p>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => speakGerman(currentDrill.fullSentenceDe, 0.96)}
                          className="h-7 rounded-full px-2 text-xs"
                        >
                          <Volume2Icon className="size-3.5" aria-hidden />
                          1.0×
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => speakGerman(currentDrill.fullSentenceDe, 0.7)}
                          className="h-7 rounded-full px-2 text-xs"
                        >
                          <TurtleIcon className="size-3.5" aria-hidden />
                          0.7×
                        </Button>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-foreground">Grammar rule:</strong>{" "}
                      {currentDrill.grammarRule}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetDrills}
                  className="rounded-full text-xs"
                >
                  <RotateCcwIcon className="size-3.5" aria-hidden />
                  Restart drills
                </Button>
                <div className="flex items-center gap-2">
                  {drillAnswered && (
                    <Button type="button" onClick={nextDrill} className="rounded-full">
                      {drillIndex + 1 < env.drills.length
                        ? "Fly to next 3D challenge →"
                        : "Cycle to first challenge →"}
                    </Button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            /* 3D VOCABULARY EXPLORER STUDIO */
            <section
              aria-labelledby="inspector-heading"
              className="flex flex-1 flex-col gap-4 rounded-3xl border bg-card p-5 shadow-card"
            >
              {/* Active 3D Object Card */}
              <div className="rounded-2xl border bg-muted/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        chosenObject.article === "der"
                          ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          : chosenObject.article === "die"
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
                      )}
                    >
                      {chosenObject.article === "der"
                        ? "Maskulin (der)"
                        : chosenObject.article === "die"
                          ? "Feminin (die)"
                          : "Neutrum (das)"}
                    </span>
                    <h2 id="inspector-heading" lang="de" className="mt-2 font-heading text-2xl font-semibold">
                      {chosenObject.article} {chosenObject.noun}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {chosenObject.english} · Plural:{" "}
                      <span lang="de" className="font-medium text-foreground">
                        {chosenObject.plural}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        speakGerman(
                          `${chosenObject.article} ${chosenObject.noun}. ${chosenObject.exampleDe}`,
                          0.96,
                        )
                      }
                      className="rounded-full"
                    >
                      <Volume2Icon className="size-4" aria-hidden />
                      Hear
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        speakGerman(
                          `${chosenObject.article} ${chosenObject.noun}. ${chosenObject.exampleDe}`,
                          0.68,
                        )
                      }
                      className="rounded-full px-2.5 text-xs"
                    >
                      <TurtleIcon className="size-3.5" aria-hidden />
                      0.7×
                    </Button>
                  </div>
                </div>

                {/* Live Case Transformation Pill */}
                <p
                  lang="de"
                  className="mt-3 inline-flex rounded-xl border bg-background px-2.5 py-1 text-xs font-medium text-foreground"
                >
                  {chosenObject.caseHint}
                </p>

                <div className="mt-3 border-t pt-3">
                  <p lang="de" className="text-sm font-medium text-foreground">
                    „{chosenObject.exampleDe}“
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{chosenObject.exampleEn}</p>
                </div>
              </div>

              {/* Selectable list of all interactive 3D objects in this room */}
              <div className="grid gap-2 sm:grid-cols-2">
                {env.objects.map((obj) => {
                  const active = obj.key === chosenObject.key;
                  const seen = exploredKeys.has(obj.key);
                  return (
                    <button
                      key={obj.key}
                      type="button"
                      onClick={() => selectObject(obj.key)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-colors",
                        active
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border bg-background hover:border-primary/40",
                      )}
                    >
                      <span className="min-w-0">
                        <span lang="de" className="block truncate font-heading text-sm font-semibold">
                          {obj.article} {obj.noun}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {obj.english}
                        </span>
                      </span>
                      {seen && (
                        <CheckCircle2Icon className="size-4 shrink-0 text-primary" aria-hidden />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function LiveSimulatorRolePlay({
  conversation,
  scenario,
  quickPhrases,
  onCharacterStateChange,
  onUserMessageSent,
}: {
  conversation: Conversation;
  scenario: ReturnType<typeof useScenarios>["data"] extends (infer T)[] | undefined
    ? T | undefined
    : undefined;
  quickPhrases: SimulatorEnvironment["quickPhrases"];
  onCharacterStateChange: (mood: CharacterMood) => void;
  onUserMessageSent: (text: string) => void;
}) {
  const messages = useConversationMessages(conversation.id);
  if (messages.isPending) {
    return (
      <div className="space-y-3 py-4">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }
  if (messages.isError) {
    return <ErrorState onRetry={() => messages.refetch()} />;
  }
  return (
    <div className="max-h-[470px] overflow-y-auto pr-1">
      <RolePlay
        conversation={conversation}
        scenario={scenario}
        messages={messages.data}
        quickPhrases={quickPhrases}
        onCharacterStateChange={onCharacterStateChange}
        onUserMessageSent={onUserMessageSent}
      />
    </div>
  );
}

/** Accessible 2D architectural fallback when WebGL is unavailable or 3D is off. */
function Simulator2DFallback({
  env,
  selectedKey,
  onSelect,
}: {
  env: SimulatorEnvironment;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between bg-gradient-to-br from-[#102B23] via-[#173C30] to-[#1D4739] p-6 text-sidebar-foreground">
      <div>
        <p className="text-xs font-semibold tracking-wider text-stamp uppercase">
          {env.level} Interactive Scene · {env.character.name} ({env.character.roleDe})
        </p>
        <h3 lang="de" className="mt-1 font-heading text-3xl font-semibold">
          {env.titleDe}
        </h3>
        <p className="mt-1 max-w-md text-sm text-sidebar-muted-foreground">{env.subtitle}</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {env.objects.map((obj) => {
          const active = obj.key === selectedKey;
          return (
            <button
              key={obj.key}
              type="button"
              onClick={() => onSelect(obj.key)}
              className={cn(
                "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-white/10 text-sidebar-foreground hover:bg-white/20",
              )}
            >
              <span lang="de">
                {obj.article} {obj.noun}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
