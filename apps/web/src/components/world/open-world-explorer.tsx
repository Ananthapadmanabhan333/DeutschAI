"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  AwardIcon,
  CheckCircle2Icon,
  CompassIcon,
  DoorOpenIcon,
  FlagIcon,
  GaugeIcon,
  MapIcon,
  MapPinIcon,
  MessagesSquareIcon,
  NavigationIcon,
  SparklesIcon,
  UserRoundCogIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SceneHost } from "@/components/three/scene-host";
import type { OpenWorldSceneProps } from "@/components/three/scenes/open-world-scene";
import { tutorErrorMessage } from "@/components/tutor/answer-view";
import { RolePlay } from "@/components/tutor/role-play";
import {
  useConversationMessages,
  useMe,
  useScenarios,
  useStartConversation,
  type Conversation,
} from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import {
  AVATAR_PRESETS,
  WORLD_BUILDINGS,
  WORLD_DISTRICTS,
  WORLD_MISSIONS,
  WORLD_NPCS,
  defaultOpenWorldSave,
  districtById,
  evaluateMissionObjectives,
  loadOpenWorldSave,
  missionById,
  npcById,
  saveOpenWorldState,
  type AvatarCustomization,
  type DialogueMode,
  type DistrictId,
  type OpenWorldSaveState,
  type WorldNpc,
  type WorldQualityMode,
} from "@/lib/open-world";
import type { CharacterMood, SimulatorId } from "@/lib/simulators";
import { cn } from "@/lib/utils";

const loadOpenWorldScene = () => import("@/components/three/scenes/open-world-scene");

type DrawerPanel = "none" | "map" | "missions" | "avatar" | "dialogue";

const COAT_SWATCHES = ["#173C30", "#7E3B2C", "#1E3A52", "#3D4F46", "#4A3527", "#2B3538"];
const ACCENT_SWATCHES = ["#D7B56D", "#F7F2E9", "#B85C38", "#DCE7DB", "#5F8F7C"];

function speakGerman(text: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.94;
  window.speechSynthesis.speak(u);
}

/**
 * DeutschAI Open-World City Explorer Studio:
 * Integrates the playable 8-district 3D German city (`OpenWorldScene`) with live FastAPI SSE
 * AI NPC dialogues (Learning Mode & Immersion Mode), Mission Engine + GPS Waypoints,
 * Interactive Fast-Travel City Map, Avatar Customization Studio, Quality Mode switcher,
 * persistent save-state, and full accessible 2D fallback.
 */
export function OpenWorldExplorer() {
  const router = useRouter();
  const me = useMe();
  const accountId = me.data?.user_id ?? "guest";
  const scenarios = useScenarios();
  const startConversation = useStartConversation();

  const [save, setSave] = useState<OpenWorldSaveState>(() => defaultOpenWorldSave());
  const [hydratedAccount, setHydratedAccount] = useState<string | null>(null);
  const [panel, setPanel] = useState<DrawerPanel>("none");
  const [currentDistrictId, setCurrentDistrictId] = useState<DistrictId>("centre");
  const [activeNpc, setActiveNpc] = useState<WorldNpc | null>(null);
  const [activeNpcMood, setActiveNpcMood] = useState<CharacterMood>("idle");
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [learnerTurnsByMission, setLearnerTurnsByMission] = useState<Record<string, string[]>>({});
  const [teleportTarget, setTeleportTarget] = useState<{ x: number; z: number; id: number } | null>(
    null,
  );
  const [celebrationTick, setCelebrationTick] = useState(0);

  // Load account-scoped save state once on client hydration
  useEffect(() => {
    if (hydratedAccount === accountId) return;
    const loaded = loadOpenWorldSave(accountId);
    queueMicrotask(() => {
      setSave(loaded);
      setTeleportTarget({ x: loaded.playerX, z: loaded.playerZ, id: Date.now() });
      setHydratedAccount(accountId);
    });
  }, [accountId, hydratedAccount]);

  const updateSave = useCallback(
    (updater: (prev: OpenWorldSaveState) => OpenWorldSaveState) => {
      setSave((prev) => {
        const next = updater(prev);
        saveOpenWorldState(next, accountId);
        return next;
      });
    },
    [accountId],
  );

  const activeMission = missionById(save.activeMissionId);
  const missionNpc = npcById(activeMission.npcId);
  const missionBeaconAt: [number, number] | null = missionNpc ? missionNpc.position : null;
  const missionTurns = learnerTurnsByMission[activeMission.id] ?? [];
  const missionObjectivesDone = evaluateMissionObjectives(activeMission, missionTurns);
  const missionDoneCount = missionObjectivesDone.filter(Boolean).length;
  const isMissionCompleted = save.completedMissions.includes(activeMission.id);

  const handleDistrictChange = useCallback(
    (districtId: DistrictId) => {
      setCurrentDistrictId(districtId);
      updateSave((prev) => {
        if (prev.discoveredDistricts.includes(districtId)) return prev;
        const d = districtById(districtId);
        toast.success(`District discovered: ${d.nameDe} (${d.nameEn})`);
        return {
          ...prev,
          discoveredDistricts: [...prev.discoveredDistricts, districtId],
        };
      });
    },
    [updateSave],
  );

  const handlePositionSave = useCallback(
    (x: number, z: number) => {
      updateSave((prev) => ({ ...prev, playerX: x, playerZ: z }));
    },
    [updateSave],
  );

  const fastTravelTo = useCallback(
    (x: number, z: number, label: string) => {
      setTeleportTarget({ x, z, id: Date.now() });
      setPanel("none");
      playCue("transition");
      toast.success(`Fast travelled to ${label}`);
    },
    [],
  );

  const handleEnterInterior = useCallback(
    (interiorId: SimulatorId, buildingId: string) => {
      playCue("transition");
      updateSave((prev) =>
        prev.discoveredBuildings.includes(buildingId)
          ? prev
          : { ...prev, discoveredBuildings: [...prev.discoveredBuildings, buildingId] },
      );
      router.push(`/world/${interiorId}`);
    },
    [router, updateSave],
  );

  const handleInteractNpc = useCallback(
    (npc: WorldNpc) => {
      playCue("select");
      setActiveNpc(npc);
      setActiveConversation(null);
      setActiveNpcMood("idle");
      setPanel("dialogue");
      // Automatically focus the mission associated with this NPC if one exists
      const linkedMission = WORLD_MISSIONS.find((m) => m.npcId === npc.id);
      if (linkedMission && linkedMission.id !== save.activeMissionId) {
        updateSave((prev) => ({ ...prev, activeMissionId: linkedMission.id }));
      }
    },
    [save.activeMissionId, updateSave],
  );

  const startNpcConversation = (npc: WorldNpc) => {
    playCue("transition");
    setActiveNpcMood("thinking");
    startConversation.mutate(
      { mode: "role_play", scenario_code: npc.scenarioCode },
      {
        onSuccess: (conv) => {
          setActiveConversation(conv);
          setActiveNpcMood("speaking");
          playCue("correct");
        },
        onError: (err) => {
          setActiveNpcMood("idle");
          toast.error(tutorErrorMessage(err));
        },
      },
    );
  };

  const handleUserMessageSent = (text: string) => {
    const mId = activeMission.id;
    setLearnerTurnsByMission((prev) => {
      const existing = prev[mId] ?? [];
      const nextTurns = [...existing, text];
      const before = evaluateMissionObjectives(activeMission, existing).filter(Boolean).length;
      const after = evaluateMissionObjectives(activeMission, nextTurns).filter(Boolean).length;

      if (after > before) {
        setCelebrationTick((n) => n + 1);
        setActiveNpcMood("success");
        playCue("achievement");
        if (after === activeMission.objectives.length) {
          updateSave((s) =>
            s.completedMissions.includes(mId)
              ? s
              : { ...s, completedMissions: [...s.completedMissions, mId] },
          );
          toast.success(`Mission completed: ${activeMission.title}! (+${activeMission.xpReward} XP)`);
        } else {
          toast.success(
            `Mission objective ${after}/${activeMission.objectives.length} completed!`,
          );
        }
      }
      return { ...prev, [mId]: nextTurns };
    });
  };

  const setAvatar = (nextAvatar: AvatarCustomization) => {
    playCue("select");
    updateSave((prev) => ({ ...prev, avatar: nextAvatar }));
  };

  const setQualityMode = (mode: WorldQualityMode) => {
    updateSave((prev) => ({ ...prev, qualityMode: mode }));
  };

  const setDialogueMode = (mode: DialogueMode) => {
    updateSave((prev) => ({ ...prev, dialogueMode: mode }));
  };

  const sceneProps: OpenWorldSceneProps = {
    initialPosition: [save.playerX, save.playerZ],
    avatar: save.avatar,
    qualityMode: save.qualityMode,
    activeNpcId: panel === "dialogue" && activeNpc ? activeNpc.id : null,
    activeNpcMood,
    missionBeaconAt,
    teleportTarget,
    controlsLocked: panel !== "none",
    celebrationTick,
    onDistrictChange: handleDistrictChange,
    onPositionSave: handlePositionSave,
    onInteractNpc: handleInteractNpc,
    onEnterInterior: handleEnterInterior,
    onOpenMap: () => setPanel((p) => (p === "map" ? "none" : "map")),
  };

  const currentDistrict = districtById(currentDistrictId);
  const matchedScenario = activeNpc
    ? scenarios.data?.find((s) => s.code === activeNpc.scenarioCode)
    : undefined;

  return (
    <div className="space-y-4">
      {/* Top Open-World Toolbar: Map, Missions, Avatar, Quality */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <Button
            type="button"
            variant={panel === "map" ? "default" : "outline"}
            size="sm"
            onClick={() => setPanel((p) => (p === "map" ? "none" : "map"))}
            className="shrink-0 rounded-full"
          >
            <MapIcon className="size-4" aria-hidden />
            City Map ({save.discoveredDistricts.length}/8)
          </Button>
          <Button
            type="button"
            variant={panel === "missions" ? "default" : "outline"}
            size="sm"
            onClick={() => setPanel((p) => (p === "missions" ? "none" : "missions"))}
            className="shrink-0 rounded-full"
          >
            <FlagIcon className="size-4" aria-hidden />
            Missions ({save.completedMissions.length}/{WORLD_MISSIONS.length})
          </Button>
          <Button
            type="button"
            variant={panel === "avatar" ? "default" : "outline"}
            size="sm"
            onClick={() => setPanel((p) => (p === "avatar" ? "none" : "avatar"))}
            className="shrink-0 rounded-full"
          >
            <UserRoundCogIcon className="size-4" aria-hidden />
            Avatar
          </Button>
        </div>

        {/* 3 Performance Quality Modes */}
        <div
          role="group"
          aria-label="3D graphics quality"
          className="inline-flex items-center gap-0.5 rounded-full border bg-muted/50 p-0.5 text-xs"
        >
          <span className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-muted-foreground max-sm:hidden">
            <GaugeIcon className="size-3.5" aria-hidden />
            Quality
          </span>
          {(["high", "balanced", "performance"] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQualityMode(q)}
              className={cn(
                "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors",
                save.qualityMode === q
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Active Mission GPS Strip */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-sidebar px-2.5 py-0.5 font-heading text-[11px] font-semibold text-stamp">
              <SparklesIcon className="size-3" aria-hidden />
              Active Mission · {activeMission.level}
            </span>
            <span className="text-xs text-muted-foreground">
              {districtById(activeMission.districtId).nameDe} ·{" "}
              {isMissionCompleted
                ? "Completed!"
                : `${missionDoneCount}/${activeMission.objectives.length} objectives`}
            </span>
          </div>
          <p className="mt-1 truncate font-heading text-base font-semibold text-foreground sm:text-lg">
            {activeMission.title}{" "}
            <span lang="de" className="font-normal text-muted-foreground">
              — {activeMission.titleDe}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {missionNpc && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                fastTravelTo(
                  missionNpc.position[0] + 1.8,
                  missionNpc.position[1] + 2.4,
                  `${missionNpc.name} (${districtById(missionNpc.districtId).nameDe})`,
                )
              }
              className="rounded-full"
            >
              <NavigationIcon className="size-3.5" aria-hidden />
              Fast Travel to NPC
            </Button>
          )}
          {activeMission.interiorId && (
            <Button asChild size="sm" className="rounded-full">
              <Link href={`/world/${activeMission.interiorId}`}>
                <DoorOpenIcon className="size-3.5" aria-hidden />
                Enter 3D Interior
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Main 3D Open-World Stage + Contextual Drawer */}
      <div
        className={cn(
          "grid gap-5",
          panel !== "none" ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "grid-cols-1",
        )}
      >
        {/* Live 3D Open-World German City Viewport */}
        <div className="min-w-0 space-y-2.5">
          <SceneHost
            load={loadOpenWorldScene}
            decorative={false}
            sceneProps={sceneProps}
            className="h-[460px] rounded-3xl border bg-sidebar shadow-raised sm:h-[560px] lg:h-[640px]"
            fallback={
              <OpenWorld2DFallback
                currentDistrictId={currentDistrictId}
                completedMissions={save.completedMissions}
                onSelectNpc={handleInteractNpc}
                onEnterInterior={(id) => router.push(`/world/${id}`)}
              />
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Currently in <strong className="text-foreground">{currentDistrict.nameDe}</strong> (
              {currentDistrict.nameEn}) · Click any NPC or golden doorway, or walk with WASD /
              joystick.
            </span>
            <Link href="/world" className="font-medium text-primary hover:underline">
              Browse all 6 3D Interiors →
            </Link>
          </div>
        </div>

        {/* Contextual Slide-In Panel: Dialogue / Interactive City Map / Missions / Avatar Studio */}
        {panel === "dialogue" && activeNpc && (
          <section
            aria-labelledby="npc-dialogue-title"
            className="flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-4 shadow-card sm:p-5"
          >
            <div className="flex items-start justify-between gap-2 border-b pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-sidebar px-2.5 py-0.5 font-heading text-[11px] font-semibold text-stamp">
                    {activeNpc.level}
                  </span>
                  <span lang="de" className="text-xs font-medium text-muted-foreground">
                    {activeNpc.roleDe} ({activeNpc.roleEn})
                  </span>
                </div>
                <h2 id="npc-dialogue-title" className="mt-1 font-heading text-xl font-semibold">
                  {activeNpc.name}
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close dialogue"
                onClick={() => {
                  setPanel("none");
                  setActiveNpcMood("idle");
                }}
                className="rounded-full"
              >
                <XIcon className="size-4" />
              </Button>
            </div>

            {/* Learning Mode vs Immersion Mode toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-muted/40 px-3 py-2 text-xs">
              <span className="font-medium text-foreground">Conversation Mode</span>
              <div className="inline-flex rounded-full border bg-background p-0.5">
                {(["learning", "immersion"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDialogueMode(m)}
                    className={cn(
                      "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors",
                      save.dialogueMode === m
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m === "learning" ? "Learning (Hints)" : "Immersion"}
                  </button>
                ))}
              </div>
            </div>

            {activeConversation ? (
              <LiveOpenWorldNpcChat
                conversation={activeConversation}
                scenario={matchedScenario}
                quickPhrases={save.dialogueMode === "learning" ? activeNpc.quickPhrases : undefined}
                onCharacterStateChange={setActiveNpcMood}
                onUserMessageSent={handleUserMessageSent}
              />
            ) : (
              <div className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="rounded-2xl border bg-muted/35 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        {activeNpc.name} says
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => speakGerman(activeNpc.greetingDe)}
                        className="h-7 rounded-full px-2 text-xs"
                      >
                        <Volume2Icon className="size-3.5" aria-hidden />
                        Hear
                      </Button>
                    </div>
                    <p lang="de" className="mt-1 font-heading text-base font-semibold">
                      „{activeNpc.greetingDe}“
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{activeNpc.greetingEn}</p>
                  </div>

                  {/* Mission objectives checklist tied to this NPC */}
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Mission Objectives ({missionDoneCount}/{activeMission.objectives.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {activeMission.objectives.map((obj, idx) => {
                        const done = isMissionCompleted || (missionObjectivesDone[idx] ?? false);
                        return (
                          <li key={obj} className="flex items-start gap-2">
                            <CheckCircle2Icon
                              className={cn(
                                "mt-0.5 size-3.5 shrink-0",
                                done ? "text-primary" : "text-muted-foreground/45",
                              )}
                              aria-hidden
                            />
                            <span className={done ? "line-through opacity-75" : undefined}>
                              {obj}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    size="lg"
                    onClick={() => startNpcConversation(activeNpc)}
                    disabled={startConversation.isPending}
                    className="w-full rounded-full"
                  >
                    <MessagesSquareIcon className="size-4" aria-hidden />
                    {startConversation.isPending
                      ? `Connecting to ${activeNpc.name}…`
                      : `Speak German with ${activeNpc.name}`}
                  </Button>
                  {activeNpc.interiorId && (
                    <Button asChild variant="outline" size="lg" className="w-full rounded-full">
                      <Link href={`/world/${activeNpc.interiorId}`}>
                        <DoorOpenIcon className="size-4" aria-hidden />
                        Step Inside Full 3D Interior
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {panel === "map" && (
          <section
            aria-labelledby="city-map-title"
            className="flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-4 shadow-card sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 border-b pb-3">
              <div>
                <h2 id="city-map-title" className="font-heading text-xl font-semibold">
                  German City Map & Fast Travel
                </h2>
                <p className="text-xs text-muted-foreground">
                  Jump directly to any of the 8 interconnected districts or 6 playable interiors.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close city map"
                onClick={() => setPanel("none")}
                className="rounded-full"
              >
                <XIcon className="size-4" />
              </Button>
            </div>

            <ul className="max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
              {WORLD_DISTRICTS.map((d) => {
                const here = d.id === currentDistrictId;
                const discovered = save.discoveredDistricts.includes(d.id);
                const interiorBuilding = WORLD_BUILDINGS.find(
                  (b) => b.districtId === d.id && b.interiorId,
                );
                return (
                  <li
                    key={d.id}
                    className={cn(
                      "rounded-2xl border p-3.5 transition-colors",
                      here ? "border-primary bg-primary/5" : "bg-background",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="size-2.5 rounded-full"
                            style={{ backgroundColor: d.accentColor }}
                          />
                          <span lang="de" className="font-heading text-sm font-semibold">
                            {d.nameDe}
                          </span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                            {d.level}
                          </span>
                          {discovered && (
                            <span className="text-[10px] font-medium text-primary">Visited</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {d.nameEn} · {d.inspiration}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={here ? "secondary" : "outline"}
                        onClick={() => fastTravelTo(d.spawn[0], d.spawn[1], d.nameDe)}
                        className="shrink-0 rounded-full text-xs"
                      >
                        <NavigationIcon className="size-3" aria-hidden />
                        {here ? "Here" : "Travel"}
                      </Button>
                    </div>
                    {interiorBuilding?.interiorId && (
                      <div className="mt-2.5 flex items-center justify-between border-t pt-2">
                        <span lang="de" className="text-xs font-medium text-foreground">
                          <MapPinIcon className="mr-1 inline size-3 text-primary" aria-hidden />
                          {interiorBuilding.nameDe}
                        </span>
                        <Link
                          href={`/world/${interiorBuilding.interiorId}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Enter 3D →
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {panel === "missions" && (
          <section
            aria-labelledby="missions-title"
            className="flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-4 shadow-card sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 border-b pb-3">
              <div>
                <h2 id="missions-title" className="font-heading text-xl font-semibold">
                  German City Missions
                </h2>
                <p className="text-xs text-muted-foreground">
                  Select a mission to set your golden GPS beacon and validate real German speech.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close missions"
                onClick={() => setPanel("none")}
                className="rounded-full"
              >
                <XIcon className="size-4" />
              </Button>
            </div>

            <ul className="max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
              {WORLD_MISSIONS.map((m) => {
                const selected = m.id === save.activeMissionId;
                const done = save.completedMissions.includes(m.id);
                const npc = npcById(m.npcId);
                return (
                  <li
                    key={m.id}
                    className={cn(
                      "rounded-2xl border p-3.5 transition-colors",
                      selected ? "border-primary bg-primary/5" : "bg-background",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-sidebar px-2 py-0.5 font-heading text-[10px] font-semibold text-stamp">
                            {m.level} · {m.kind}
                          </span>
                          <span className="text-[11px] font-semibold text-primary">
                            +{m.xpReward} XP
                          </span>
                          {done && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary">
                              <AwardIcon className="size-3" aria-hidden />
                              Done
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-heading text-sm font-semibold">{m.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{m.summary}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        onClick={() => {
                          updateSave((prev) => ({ ...prev, activeMissionId: m.id }));
                          playCue("select");
                        }}
                        className="rounded-full text-xs"
                      >
                        <CompassIcon className="size-3" aria-hidden />
                        {selected ? "Tracking GPS" : "Track Mission"}
                      </Button>
                      {npc && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            updateSave((prev) => ({ ...prev, activeMissionId: m.id }));
                            fastTravelTo(
                              npc.position[0] + 1.8,
                              npc.position[1] + 2.4,
                              npc.name,
                            );
                          }}
                          className="rounded-full text-xs"
                        >
                          <NavigationIcon className="size-3" aria-hidden />
                          Travel to {npc.name}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {panel === "avatar" && (
          <section
            aria-labelledby="avatar-studio-title"
            className="flex min-w-0 flex-col gap-4 rounded-3xl border bg-card p-4 shadow-card sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 border-b pb-3">
              <div>
                <h2 id="avatar-studio-title" className="font-heading text-xl font-semibold">
                  Learner Avatar Studio
                </h2>
                <p className="text-xs text-muted-foreground">
                  Customize your 3D character live — saved automatically to your profile.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close avatar studio"
                onClick={() => setPanel("none")}
                className="rounded-full"
              >
                <XIcon className="size-4" />
              </Button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  European Style Presets
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {AVATAR_PRESETS.map((preset) => {
                    const active = save.avatar.presetId === preset.presetId;
                    return (
                      <button
                        key={preset.presetId}
                        type="button"
                        onClick={() => setAvatar(preset)}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-2xl border p-3 text-left text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-foreground"
                            : "bg-background hover:border-primary/40",
                        )}
                      >
                        <span
                          className="grid size-7 shrink-0 place-items-center rounded-full border-2"
                          style={{
                            backgroundColor: preset.coatColor,
                            borderColor: preset.accentColor,
                          }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Coat Colour
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {COAT_SWATCHES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select coat color ${color}`}
                      onClick={() => setAvatar({ ...save.avatar, coatColor: color })}
                      className={cn(
                        "size-8 cursor-pointer rounded-full border-2 transition-transform hover:scale-110",
                        save.avatar.coatColor === color
                          ? "border-stamp ring-2 ring-stamp/50"
                          : "border-white/30",
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Scarf & Lapel Accent
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select scarf color ${color}`}
                      onClick={() => setAvatar({ ...save.avatar, accentColor: color })}
                      className={cn(
                        "size-8 cursor-pointer rounded-full border-2 transition-transform hover:scale-110",
                        save.avatar.accentColor === color
                          ? "border-primary ring-2 ring-primary/40"
                          : "border-border",
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function LiveOpenWorldNpcChat({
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
  quickPhrases: WorldNpc["quickPhrases"] | undefined;
  onCharacterStateChange: (mood: CharacterMood) => void;
  onUserMessageSent: (text: string) => void;
}) {
  const messages = useConversationMessages(conversation.id);
  if (messages.isPending) {
    return (
      <div className="space-y-3 py-4">
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }
  if (messages.isError) {
    return <ErrorState onRetry={() => messages.refetch()} />;
  }
  return (
    <div className="max-h-[460px] overflow-y-auto pr-1">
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

/** Accessible 2D Interactive City Explorer Fallback for non-WebGL devices. */
function OpenWorld2DFallback({
  currentDistrictId,
  completedMissions,
  onSelectNpc,
  onEnterInterior,
}: {
  currentDistrictId: DistrictId;
  completedMissions: string[];
  onSelectNpc: (npc: WorldNpc) => void;
  onEnterInterior: (id: SimulatorId) => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-gradient-to-br from-[#102B23] via-[#173C30] to-[#1D4739] p-5 text-sidebar-foreground">
      <div>
        <p className="text-xs font-semibold tracking-wider text-stamp uppercase">
          2D Accessible City Mode · {completedMissions.length}/{WORLD_MISSIONS.length} Missions Done
        </p>
        <h3 className="mt-1 font-heading text-2xl font-semibold">
          DeutschAI German City (8 Interconnected Districts)
        </h3>
        <p className="mt-1 text-xs text-sidebar-muted-foreground">
          Select any NPC below to hold a live German AI conversation, or step straight into a 3D
          interior simulator.
        </p>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {WORLD_DISTRICTS.map((d) => {
          const npc = WORLD_NPCS.find((n) => n.districtId === d.id);
          const building = WORLD_BUILDINGS.find((b) => b.districtId === d.id && b.interiorId);
          return (
            <div
              key={d.id}
              className={cn(
                "rounded-2xl border p-3",
                d.id === currentDistrictId
                  ? "border-stamp bg-white/12"
                  : "border-white/15 bg-white/6",
              )}
            >
              <p lang="de" className="font-heading text-sm font-semibold">
                {d.nameDe}{" "}
                <span className="font-sans text-xs font-normal text-stamp">({d.level})</span>
              </p>
              <p className="text-[11px] text-sidebar-muted-foreground">{d.nameEn}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {npc && (
                  <button
                    type="button"
                    onClick={() => onSelectNpc(npc)}
                    className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium hover:bg-white/20"
                  >
                    Talk to {npc.name}
                  </button>
                )}
                {building?.interiorId && (
                  <button
                    type="button"
                    onClick={() => building.interiorId && onEnterInterior(building.interiorId)}
                    className="cursor-pointer rounded-full bg-stamp px-2.5 py-1 text-[11px] font-semibold text-stamp-foreground"
                  >
                    Enter {building.nameEn}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
