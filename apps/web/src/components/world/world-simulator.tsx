"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowLeftIcon,
  BoxIcon,
  CheckCircle2Icon,
  MessagesSquareIcon,
  ScanEyeIcon,
  SparklesIcon,
  Volume2Icon,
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
  SIMULATOR_ENVIRONMENTS,
  simulatorById,
  type CharacterMood,
  type SimulatorEnvironment,
  type SimulatorId,
} from "@/lib/simulators";
import { cn } from "@/lib/utils";

const loadSimulatorScene = () => import("@/components/three/scenes/simulator-scene");

function speakGerman(text: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

/**
 * Playable 3D Simulator Studio (Phases 5 & 6): pairs a live interactive 3D German environment
 * and animated AI character with interactive 3D object exploration AND a live backend-connected
 * AI Tutor Role-Play session (streaming German responses, voice input, inline grammar corrections,
 * and real server-calculated XP).
 */
export function WorldSimulator({ envId }: { envId: SimulatorId }) {
  const env = simulatorById(envId);
  const [selectedKey, setSelectedKey] = useState<string | null>(env.objects[0]?.key ?? null);
  const [overview, setOverview] = useState(true);
  const [tab, setTab] = useState<"objects" | "mission">("mission");
  const [characterMood, setCharacterMood] = useState<CharacterMood>("idle");
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [exploredKeys, setExploredKeys] = useState<ReadonlySet<string>>(() => new Set());

  const scenarios = useScenarios();
  const startConversation = useStartConversation();

  const chosenObject = env.objects.find((o) => o.key === selectedKey) ?? env.objects[0]!;
  const matchedScenario = scenarios.data?.find((s) => s.code === env.scenarioCode);

  function selectObject(key: string) {
    setSelectedKey(key);
    setOverview(false);
    setTab("objects");
    playCue("select");
    setExploredKeys((prev) => new Set(prev).add(key));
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
    selectedObjectKey: selectedKey,
    overview,
    characterMood,
    onSelectObject: selectObject,
  };

  return (
    <div className="space-y-6">
      {/* Environment quick switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/courses/map"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" aria-hidden />
          Back to 3D World Map
        </Link>
        <nav aria-label="3D Simulator Environments" className="flex flex-wrap gap-1.5">
          {SIMULATOR_ENVIRONMENTS.map((item) => {
            const active = item.id === env.id;
            return (
              <Link
                key={item.id}
                href={`/world/${item.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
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

      {/* Main 3D Stage + Interactive Mission / Vocabulary Panel */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Left: Live 3D Simulator Stage */}
        <div className="min-w-0 space-y-3">
          <SceneHost
            load={loadSimulatorScene}
            decorative={false}
            sceneProps={sceneProps}
            className="aspect-[4/3] rounded-3xl border bg-sidebar shadow-raised lg:aspect-auto lg:h-[580px]"
            fallback={<Simulator2DFallback env={env} selectedKey={selectedKey} onSelect={selectObject} />}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {exploredKeys.size} of {env.objects.length} 3D objects inspected · Click any object or
              talk to <strong className="text-foreground">{env.character.name}</strong>.
            </p>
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
          </div>
        </div>

        {/* Right: Mission & 3D Object Inspector */}
        <div className="flex min-w-0 flex-col gap-4">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Simulator mode"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border bg-muted/50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mission"}
              onClick={() => setTab("mission")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                tab === "mission"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MessagesSquareIcon className="size-4" aria-hidden />
              AI Mission
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "objects"}
              onClick={() => setTab("objects")}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                tab === "objects"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BoxIcon className="size-4" aria-hidden />
              3D Objects ({env.objects.length})
            </button>
          </div>

          {tab === "mission" ? (
            <section
              aria-labelledby="mission-heading"
              className="flex flex-1 flex-col rounded-3xl border bg-card p-5 shadow-card"
            >
              {activeConversation ? (
                <LiveSimulatorRolePlay
                  conversation={activeConversation}
                  scenario={matchedScenario}
                  onCharacterStateChange={setCharacterMood}
                />
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                        <SparklesIcon className="size-3.5" aria-hidden />
                        {env.level} Interactive Mission · {env.character.roleDe} ({env.character.roleEn})
                      </span>
                      <h2 id="mission-heading" className="mt-2.5 font-heading text-2xl font-semibold">
                        {env.missionTitle}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Speak or write in German with <strong>{env.character.name}</strong>. Your
                        messages are evaluated by DeutschAI&apos;s live GraphRAG tutor with instant
                        grammar corrections and real server XP.
                      </p>
                    </div>

                    {/* Starter German phrase card */}
                    <div className="rounded-2xl border bg-muted/40 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Useful opening line
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => speakGerman(env.starterPromptDe)}
                          className="h-7 rounded-full px-2.5 text-xs"
                        >
                          <Volume2Icon className="size-3.5" aria-hidden />
                          Hear it
                        </Button>
                      </div>
                      <p lang="de" className="mt-1 font-heading text-base font-semibold">
                        „{env.starterPromptDe}“
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{env.starterPromptEn}</p>
                    </div>

                    {/* Mission checklist */}
                    <div>
                      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Mission goals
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
                  </div>

                  <Button
                    size="lg"
                    className="w-full rounded-full"
                    disabled={startConversation.isPending}
                    onClick={launchMission}
                  >
                    <MessagesSquareIcon className="size-4" aria-hidden />
                    {startConversation.isPending
                      ? `Connecting to ${env.character.name}…`
                      : `Start live German mission with ${env.character.name}`}
                  </Button>
                </div>
              )}
            </section>
          ) : (
            <section
              aria-labelledby="sim-object-title"
              className="space-y-4 rounded-3xl border bg-card p-5 shadow-card"
            >
              {/* Object selector pills */}
              <ul className="flex flex-wrap gap-1.5" aria-label="Interactive objects in this scene">
                {env.objects.map((obj) => {
                  const active = obj.key === chosenObject.key;
                  return (
                    <li key={obj.key}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectObject(obj.key)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background hover:border-primary/40",
                        )}
                      >
                        <span lang="de">
                          {obj.article} {obj.noun}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Chosen 3D object detailed German card */}
              <div className="space-y-3 rounded-2xl border bg-background/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 id="sim-object-title" lang="de" className="font-heading text-2xl font-semibold">
                      <span className="font-normal text-muted-foreground">
                        {chosenObject.article}
                      </span>{" "}
                      {chosenObject.noun}
                    </h2>
                    <p className="text-sm font-medium text-primary">{chosenObject.english}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => speakGerman(`${chosenObject.article} ${chosenObject.noun}`)}
                    className="rounded-full"
                  >
                    <Volume2Icon className="size-4" aria-hidden />
                    Listen
                  </Button>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-muted/50 px-3 py-2">
                    <dt className="text-muted-foreground">Plural</dt>
                    <dd lang="de" className="mt-0.5 font-medium">
                      {chosenObject.plural.startsWith("—")
                        ? chosenObject.plural
                        : `die ${chosenObject.plural}`}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-muted/50 px-3 py-2">
                    <dt className="text-muted-foreground">Level</dt>
                    <dd className="mt-0.5 font-medium">{env.level}</dd>
                  </div>
                </dl>

                <div className="border-l-2 border-stamp pl-3 text-sm">
                  <p lang="de" className="italic">
                    {chosenObject.exampleDe}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{chosenObject.exampleEn}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => speakGerman(chosenObject.exampleDe)}
                  >
                    <Volume2Icon className="size-3.5" aria-hidden />
                    Hear example
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setTab("mission")}
                  >
                    Use in AI conversation
                  </Button>
                </div>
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
  onCharacterStateChange,
}: {
  conversation: Conversation;
  scenario: ReturnType<typeof useScenarios>["data"] extends (infer T)[] | undefined ? T | undefined : never;
  onCharacterStateChange: (mood: CharacterMood) => void;
}) {
  const messages = useConversationMessages(conversation.id);
  if (messages.isPending) return <Skeleton className="h-[460px] rounded-2xl" />;
  if (messages.isError)
    return (
      <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />
    );
  return (
    <div className="max-h-[540px] overflow-y-auto pr-1">
      <RolePlay
        conversation={conversation}
        scenario={scenario}
        messages={messages.data}
        onCharacterStateChange={onCharacterStateChange}
      />
    </div>
  );
}

/** Accessible 2D floorplan fallback when WebGL is unavailable or 3D is turned off. */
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
    <div className="flex h-full flex-col justify-between bg-sidebar p-6 text-sidebar-foreground">
      <div className="space-y-3">
        <p className="text-xs font-semibold tracking-wider text-stamp uppercase">
          {env.level} · {env.titleEn}
        </p>
        <p className="text-sm text-sidebar-muted-foreground">{env.subtitle}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {env.objects.map((obj) => (
            <button
              key={obj.key}
              type="button"
              onClick={() => onSelect(obj.key)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium",
                obj.key === selectedKey
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-sidebar-border bg-sidebar-accent text-sidebar-foreground",
              )}
            >
              <span lang="de">
                {obj.article} {obj.noun}
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-sidebar-muted-foreground">
        AI Partner: {env.character.name} ({env.character.roleDe})
      </p>
    </div>
  );
}
