"use client";

import { Button } from "@deutschai/ui/button";
import {
  AwardIcon,
  CarFrontIcon,
  CheckCircle2Icon,
  CompassIcon,
  DoorOpenIcon,
  FlagIcon,
  MapIcon,
  Maximize2Icon,
  MessagesSquareIcon,
  NavigationIcon,
  SparklesIcon,
  UserRoundCogIcon,
  Volume2Icon,
  XCircleIcon,
  XIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { SceneHost } from "@/components/three/scene-host";
import type { OpenWorldSceneProps } from "@/components/three/scenes/open-world-scene";
import type { SimulatorSceneProps } from "@/components/three/scenes/simulator-scene";
import { playCue } from "@/lib/feedback";
import { analyzeGermanInput } from "@/lib/learning-studios";
import {
  AVATAR_PRESETS,
  WORLD_BUILDINGS,
  WORLD_DISTRICTS,
  WORLD_MISSIONS,
  WORLD_NPCS,
  defaultOpenWorldSave,
  districtById,
  loadOpenWorldSave,
  missionById,
  npcById,
  saveOpenWorldState,
  type AvatarCustomization,
  type DistrictId,
  type OpenWorldSaveState,
  type WorldNpc,
  type WorldQualityMode,
} from "@/lib/open-world";
import { simulatorById, type CharacterMood, type SimulatorId } from "@/lib/simulators";
import { cn } from "@/lib/utils";

const loadOpenWorldScene = () => import("@/components/three/scenes/open-world-scene");
const loadSimulatorScene = () => import("@/components/three/scenes/simulator-scene");

type PublicPanel = "none" | "map" | "missions" | "avatar" | "npc" | "interior";

const COAT_SWATCHES = ["#173C30", "#7E3B2C", "#1E3A52", "#3D4F46", "#4A3527"];
const ACCENT_SWATCHES = ["#D7B56D", "#F7F2E9", "#B85C38", "#DCE7DB"];

function speakGerman(text: string, rate = 0.94) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

/**
 * Instant-Play Public GTA-Style Open-World German City Experience:
 * Loads immediately on `/` and `/play` with ZERO login wall. Visitors can walk, sprint, jump,
 * drive the German Elektro-Auto (F), explore all 8 German districts, switch Day/Night & Rain/
 * Snow weather, customize their 3D avatar, fast-travel via the City Map (M), talk to all 10
 * NPCs, and complete real German language missions & 3D interior challenges on the spot!
 */
export default function PublicWorldExperience({
  fullscreen = false,
  compact = false,
  onStartAcademy,
  onOpenTutor,
  onOpenDailyMission,
}: {
  fullscreen?: boolean;
  compact?: boolean;
  onStartAcademy?: () => void;
  onOpenTutor?: () => void;
  onOpenDailyMission?: () => void;
}) {
  const [save, setSave] = useState<OpenWorldSaveState>(() =>
    typeof window !== "undefined" ? loadOpenWorldSave("guest") : defaultOpenWorldSave(),
  );
  const [panel, setPanel] = useState<PublicPanel>("none");
  const [currentDistrictId, setCurrentDistrictId] = useState<DistrictId>("centre");
  const [activeNpc, setActiveNpc] = useState<WorldNpc | null>(null);
  const [activeInteriorId, setActiveInteriorId] = useState<SimulatorId>("cafe");
  const [activeNpcMood, setActiveNpcMood] = useState<CharacterMood>("idle");
  const [teleportTarget, setTeleportTarget] = useState<{ x: number; z: number; id: number } | null>(
    null,
  );
  const [celebrationTick, setCelebrationTick] = useState(0);
  const [xp, setXp] = useState(0);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillPick, setDrillPick] = useState<string | null>(null);
  const [npcReplyIdx, setNpcReplyIdx] = useState<number | null>(null);
  const [freeInput, setFreeInput] = useState("");
  const [freeReply, setFreeReply] = useState<{
    userText: string;
    replyDe: string;
    explanationEn: string;
    correction?: string;
  } | null>(null);
  const [selectedInteriorObj, setSelectedInteriorObj] = useState<string | null>(null);

  const updateSave = useCallback(
    (updater: (prev: OpenWorldSaveState) => OpenWorldSaveState) => {
      setSave((prev) => {
        const next = updater(prev);
        saveOpenWorldState(next, "guest");
        return next;
      });
    },
    [],
  );

  const activeMission = missionById(save.activeMissionId);
  const missionNpc = npcById(activeMission.npcId);
  const missionBeaconAt: [number, number] | null = missionNpc ? missionNpc.position : null;

  const handleDistrictChange = useCallback(
    (districtId: DistrictId) => {
      setCurrentDistrictId(districtId);
      updateSave((prev) => {
        if (prev.discoveredDistricts.includes(districtId)) return prev;
        const d = districtById(districtId);
        toast.success(`Entered ${d.nameDe} (${d.nameEn})`);
        return { ...prev, discoveredDistricts: [...prev.discoveredDistricts, districtId] };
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

  const fastTravelTo = (x: number, z: number, label: string) => {
    setTeleportTarget((prev) => ({ x, z, id: (prev?.id ?? 0) + 1 }));
    setPanel("none");
    playCue("transition");
    toast.success(`Fast travelled to ${label}`);
  };

  const handleInteractNpc = useCallback(
    (npc: WorldNpc) => {
      playCue("select");
      setActiveNpc(npc);
      setNpcReplyIdx(null);
      setFreeInput("");
      setFreeReply(null);
      setActiveNpcMood("speaking");
      setPanel("npc");
      speakGerman(npc.greetingDe);
      const linked = WORLD_MISSIONS.find((m) => m.npcId === npc.id);
      if (linked) updateSave((prev) => ({ ...prev, activeMissionId: linked.id }));
    },
    [updateSave],
  );

  const handleEnterInterior = useCallback(
    (interiorId: SimulatorId, buildingId: string) => {
      playCue("transition");
      setActiveInteriorId(interiorId);
      setDrillIdx(0);
      setDrillPick(null);
      setPanel("interior");
      updateSave((prev) =>
        prev.discoveredBuildings.includes(buildingId)
          ? prev
          : { ...prev, discoveredBuildings: [...prev.discoveredBuildings, buildingId] },
      );
    },
    [updateSave],
  );

  const pickNpcPhrase = (idx: number) => {
    if (!activeNpc) return;
    const phrase = activeNpc.quickPhrases[idx];
    if (!phrase) return;
    setNpcReplyIdx(idx);
    setActiveNpcMood("success");
    setCelebrationTick((n) => n + 1);
    setXp((v) => v + 40);
    playCue("achievement");
    speakGerman(phrase.de);

    const linkedMission = WORLD_MISSIONS.find((m) => m.npcId === activeNpc.id);
    if (linkedMission && !save.completedMissions.includes(linkedMission.id)) {
      updateSave((prev) => ({
        ...prev,
        completedMissions: [...prev.completedMissions, linkedMission.id],
      }));
      setXp((v) => v + linkedMission.xpReward);
      toast.success(`Mission Passed: ${linkedMission.titleDe}! (+${linkedMission.xpReward} XP)`);
    }
  };

  const interiorEnv = simulatorById(activeInteriorId);
  const currentDrill = interiorEnv.drills[drillIdx % interiorEnv.drills.length]!;

  const answerInteriorDrill = (option: string) => {
    if (drillPick !== null) return;
    setDrillPick(option);
    if (option === currentDrill.correct) {
      setCelebrationTick((n) => n + 1);
      setXp((v) => v + 50);
      playCue("achievement");
      speakGerman(currentDrill.fullSentenceDe);
    } else {
      playCue("error");
    }
  };

  const setAvatar = (avatar: AvatarCustomization) => {
    playCue("select");
    updateSave((prev) => ({ ...prev, avatar }));
  };

  const setQualityMode = (qualityMode: WorldQualityMode) => {
    updateSave((prev) => ({ ...prev, qualityMode }));
  };

  const sceneProps: OpenWorldSceneProps = {
    initialPosition: [save.playerX, save.playerZ],
    avatar: save.avatar,
    qualityMode: save.qualityMode,
    activeNpcId: panel === "npc" && activeNpc ? activeNpc.id : null,
    activeNpcMood,
    missionBeaconAt,
    teleportTarget,
    controlsLocked: panel !== "none",
    celebrationTick,
    embeddedInUniverse: compact,
    onDistrictChange: handleDistrictChange,
    onPositionSave: handlePositionSave,
    onInteractNpc: handleInteractNpc,
    onEnterInterior: handleEnterInterior,
    onOpenMap: () => setPanel((p) => (p === "map" ? "none" : "map")),
  };

  const currentDistrict = districtById(currentDistrictId);

  return (
    <div className={cn("relative flex flex-col", compact ? "h-full" : fullscreen ? "h-full gap-3" : "w-full gap-3")}>
      {/* GTA-Style Top Command Bar (desktop-only corner pills positioned cleanly below the District badge) */}
      {compact ? (
        <div className="pointer-events-none absolute top-[122px] left-4 z-20 hidden flex-wrap items-center gap-2 md:flex">
          {onStartAcademy && (
            <button
              type="button"
              onClick={onStartAcademy}
              className="pointer-events-auto inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#10B981] to-[#059669] px-3.5 text-xs font-bold text-[#071712] shadow-md hover:opacity-95"
            >
              Start A1 Lesson →
            </button>
          )}
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "map" ? "none" : "map"))}
            className={cn(
              "pointer-events-auto inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold backdrop-blur-md transition-colors",
              panel === "map"
                ? "border-[#34D399] bg-[#10B981]/30 text-white"
                : "border-[#34D399]/25 bg-[#0A1C16]/85 text-[#D8F3E8] hover:border-[#34D399]",
            )}
          >
            <MapIcon className="size-3.5 text-[#5EEAD4]" aria-hidden />
            Map ({save.discoveredDistricts.length}/8)
          </button>
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "missions" ? "none" : "missions"))}
            className={cn(
              "pointer-events-auto inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold backdrop-blur-md transition-colors",
              panel === "missions"
                ? "border-[#EAC36F] bg-[#EAC36F]/30 text-white"
                : "border-[#34D399]/25 bg-[#0A1C16]/85 text-[#D8F3E8] hover:border-[#EAC36F]",
            )}
          >
            <FlagIcon className="size-3.5 text-[#EAC36F]" aria-hidden />
            Missions ({save.completedMissions.length}/{WORLD_MISSIONS.length})
          </button>
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "avatar" ? "none" : "avatar"))}
            className={cn(
              "pointer-events-auto inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold backdrop-blur-md transition-colors",
              panel === "avatar"
                ? "border-[#5EEAD4] bg-[#10B981]/30 text-white"
                : "border-[#34D399]/25 bg-[#0A1C16]/85 text-[#D8F3E8] hover:border-[#5EEAD4]",
            )}
          >
            <UserRoundCogIcon className="size-3.5 text-[#34D399]" aria-hidden />
            Avatar
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-sidebar px-3.5 py-2.5 text-sidebar-foreground shadow-raised sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stamp px-3 py-1 font-heading text-xs font-bold text-stamp-foreground">
              <CarFrontIcon className="size-3.5" aria-hidden />
              DEUTSCHAI WORLD · LIVE 3D
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-stamp">
              <ZapIcon className="size-3.5" aria-hidden />
              {xp} XP
            </span>
            <span className="hidden text-xs text-sidebar-muted-foreground md:inline">
              Mission: <strong className="text-sidebar-foreground">{activeMission.titleDe}</strong> (
              {currentDistrict.nameDe})
            </span>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setPanel((p) => (p === "map" ? "none" : "map"))}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                panel === "map"
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-white/10 text-sidebar-foreground hover:bg-white/20",
              )}
            >
              <MapIcon className="size-3.5" aria-hidden />
              Map ({save.discoveredDistricts.length}/8)
            </button>
            <button
              type="button"
              onClick={() => setPanel((p) => (p === "missions" ? "none" : "missions"))}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                panel === "missions"
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-white/10 text-sidebar-foreground hover:bg-white/20",
              )}
            >
              <FlagIcon className="size-3.5" aria-hidden />
              Missions ({save.completedMissions.length}/{WORLD_MISSIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setPanel((p) => (p === "avatar" ? "none" : "avatar"))}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                panel === "avatar"
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-white/10 text-sidebar-foreground hover:bg-white/20",
              )}
            >
              <UserRoundCogIcon className="size-3.5" aria-hidden />
              Avatar
            </button>
            {!fullscreen && (
              <Link
                href="/play"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stamp/50 bg-stamp/15 px-3 py-1.5 text-xs font-semibold text-stamp hover:bg-stamp hover:text-stamp-foreground"
              >
                <Maximize2Icon className="size-3.5" aria-hidden />
                Fullscreen
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Main Playable 3D Open-World Stage + Instant Interactive Mission Overlay */}
      <div className={cn("relative w-full", fullscreen || compact ? "min-h-0 flex-1" : "")}>
        <SceneHost
          load={loadOpenWorldScene}
          decorative={false}
          sceneProps={sceneProps}
          className={cn(
            "w-full overflow-hidden bg-[#0B0E14]",
            compact
              ? "size-full"
              : fullscreen
                ? "h-[calc(100dvh-7.5rem)] min-h-[520px] rounded-3xl border border-white/10 shadow-raised"
                : "h-[68vh] min-h-[460px] max-h-[720px] rounded-3xl border border-white/10 shadow-raised",
          )}
          fallback={
            <Public2DGameFallback
              discoveredCount={save.discoveredDistricts.length}
              completedMissionsCount={save.completedMissions.length}
              onTalkNpc={handleInteractNpc}
              onEnterInterior={(id, bId) => handleEnterInterior(id, bId)}
              onOpenPanel={(next) => setPanel(next)}
              onStartAcademy={onStartAcademy}
              onOpenTutor={onOpenTutor}
              onOpenDailyMission={onOpenDailyMission}
            />
          }
        />

        {/* Floating Overlay Drawer for NPC Dialogue, Interior Missions, Fast-Travel Map, Missions & Avatar */}
        {panel !== "none" && (
          <div className="absolute inset-x-3 top-15 bottom-[72px] z-20 mx-auto flex max-w-lg flex-col overflow-hidden rounded-3xl border border-[#34D399]/30 bg-card/96 text-card-foreground shadow-2xl backdrop-blur-xl sm:right-4 sm:bottom-18 sm:left-auto sm:w-[420px]">
            {/* NPC LIVE GERMAN DIALOGUE & MISSION OVERLAY */}
            {panel === "npc" && activeNpc && (
              <div className="flex h-full flex-col justify-between gap-4 overflow-y-auto p-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b pb-3">
                    <div>
                      <span className="rounded-full bg-sidebar px-2.5 py-0.5 font-heading text-[11px] font-semibold text-stamp">
                        {activeNpc.level} · {activeNpc.roleDe}
                      </span>
                      <h2 className="mt-1 font-heading text-xl font-semibold">{activeNpc.name}</h2>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close"
                      onClick={() => setPanel("none")}
                      className="rounded-full"
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </div>

                  {/* Spoken NPC Line */}
                  <div className="rounded-2xl border bg-muted/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                        {activeNpc.name} speaks German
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
                    <p className="mt-0.5 text-xs text-muted-foreground">{activeNpc.greetingEn}</p>
                  </div>

                  {/* Interactive German Response Choices */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Choose a phrase OR write your own German reply
                    </p>
                    {activeNpc.quickPhrases.map((phrase, idx) => {
                      const picked = npcReplyIdx === idx;
                      return (
                        <button
                          key={phrase.de}
                          type="button"
                          onClick={() => pickNpcPhrase(idx)}
                          className={cn(
                            "w-full cursor-pointer rounded-2xl border p-3 text-left transition-colors",
                            picked
                              ? "border-primary bg-primary/10"
                              : "bg-background hover:border-primary/50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                              {phrase.grammarTag}
                            </span>
                            {picked && (
                              <CheckCircle2Icon className="size-4 text-primary" aria-hidden />
                            )}
                          </div>
                          <p lang="de" className="mt-1 font-heading text-sm font-semibold">
                            {phrase.de}
                          </p>
                          <p className="text-xs text-muted-foreground">{phrase.en}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Free-Response German Input with Live Grammar Correction */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = freeInput.trim();
                      if (!text) return;
                      const res = analyzeGermanInput(text, "learning");
                      setFreeReply({
                        userText: text,
                        replyDe: res.replyDe,
                        explanationEn: res.feedbackEn,
                        correction: res.detectedMistake,
                      });
                      setFreeInput("");
                      setActiveNpcMood("speaking");
                      speakGerman(res.replyDe);
                      playCue(res.detectedMistake ? "select" : "correct");
                      setXp((x) => x + 45);
                      setCelebrationTick((c) => c + 1);
                      toast.success("+45 XP · German response evaluated!");
                    }}
                    className="space-y-2 rounded-2xl border border-[#4BA8FF]/30 bg-[#10141D]/85 p-3"
                  >
                    <label
                      htmlFor="npc-free-german"
                      className="block text-[11px] font-semibold text-[#58DDF5] uppercase"
                    >
                      Free-Response German (Live Mistake Check)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="npc-free-german"
                        type="text"
                        value={freeInput}
                        onChange={(e) => setFreeInput(e.target.value)}
                        placeholder="z.B. Ich hätte gern einen Kaffee, bitte."
                        className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#1A2230] px-3 py-2 text-xs text-[#F5F7FC] placeholder:text-[#9BA8BE] focus:border-[#4BA8FF] focus:outline-none"
                      />
                      <Button type="submit" size="sm" className="rounded-xl px-3">
                        Send
                      </Button>
                    </div>
                    {freeReply && (
                      <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#1A2230] p-2.5 text-xs">
                        <p className="text-[11px] text-[#9BA8BE]">
                          You: <span lang="de" className="text-[#F5F7FC]">{freeReply.userText}</span>
                        </p>
                        <p lang="de" className="font-semibold text-[#F5F7FC]">
                          {activeNpc.name}: „{freeReply.replyDe}“
                        </p>
                        {freeReply.correction && (
                          <p className="rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-[#E5C47A]">
                            Correction: {freeReply.correction}
                          </p>
                        )}
                        <p className="text-[11px] text-[#9BA8BE]">{freeReply.explanationEn}</p>
                      </div>
                    )}
                  </form>
                </div>

                <div className="flex flex-col gap-2 border-t pt-3">
                  {activeNpc.interiorId && (
                    <Button
                      type="button"
                      onClick={() =>
                        handleEnterInterior(activeNpc.interiorId!, `door-${activeNpc.interiorId}`)
                      }
                      className="w-full rounded-full"
                    >
                      <DoorOpenIcon className="size-4" aria-hidden />
                      Enter Interior & Play 3D Drill
                    </Button>
                  )}
                  <Button asChild variant="outline" className="w-full rounded-full">
                    <Link href="/sign-up">
                      <MessagesSquareIcon className="size-4" aria-hidden />
                      Save XP & Unlock Live AI Free-Chat (Free)
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            {/* PLAYABLE INTERIOR MISSION DRILL OVERLAY */}
            {panel === "interior" && (
              <div className="flex h-full flex-col justify-between gap-4 overflow-y-auto p-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b pb-3">
                    <div>
                      <span className="rounded-full bg-sidebar px-2.5 py-0.5 font-heading text-[11px] font-semibold text-stamp">
                        {interiorEnv.level} Interior Mission · {interiorEnv.titleDe}
                      </span>
                      <h2 className="mt-1 font-heading text-xl font-semibold">
                        {interiorEnv.missionTitle}
                      </h2>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close"
                      onClick={() => setPanel("none")}
                      className="rounded-full"
                    >
                      <XIcon className="size-4" />
                    </Button>
                  </div>

                  {/* Live Interactive 3D Building Interior Stage */}
                  <div className="h-44 w-full overflow-hidden rounded-2xl border border-[#4BA8FF]/30 bg-[#10141D]">
                    <SceneHost<SimulatorSceneProps>
                      load={loadSimulatorScene}
                      decorative={false}
                      sceneProps={{
                        envId: activeInteriorId,
                        selectedObjectKey: selectedInteriorObj,
                        overview: true,
                        characterMood: drillPick === currentDrill.correct ? "speaking" : "listening",
                        celebrationTick,
                        onSelectObject: (key) => {
                          setSelectedInteriorObj(key);
                          const obj = interiorEnv.objects.find((o) => o.key === key);
                          if (obj) speakGerman(`${obj.article} ${obj.noun}`);
                        },
                      }}
                      fallback={
                        <div className="flex size-full flex-col items-center justify-center bg-[#10141D] p-3 text-center">
                          <span className="text-[10px] font-semibold tracking-wider text-[#58DDF5] uppercase">
                            3D Interior · {interiorEnv.titleDe}
                          </span>
                          <p className="mt-1 text-xs text-[#9BA8BE]">{interiorEnv.missionTitle}</p>
                        </div>
                      }
                      className="size-full"
                    />
                  </div>

                  {/* Contextual Interior Vocabulary */}
                  <div className="flex flex-wrap gap-1.5">
                    {interiorEnv.objects.slice(0, 5).map((obj) => (
                      <button
                        key={obj.key}
                        type="button"
                        onClick={() => {
                          setSelectedInteriorObj(obj.key);
                          speakGerman(`${obj.article} ${obj.noun}`);
                        }}
                        className="cursor-pointer rounded-full border border-[#4BA8FF]/35 bg-[#10141D]/80 px-2.5 py-1 text-[11px] font-medium text-[#F5F7FC] hover:border-[#58DDF5]"
                      >
                        <span lang="de" className="font-semibold text-[#58DDF5]">
                          {obj.article} {obj.noun}
                        </span>{" "}
                        · {obj.english}
                      </button>
                    ))}
                  </div>

                  <div className="rounded-2xl border bg-muted/40 p-3.5">
                    <span className="text-[11px] font-semibold text-primary uppercase">
                      {currentDrill.focusTag} · Challenge {drillIdx + 1}/{interiorEnv.drills.length}
                    </span>
                    <p className="mt-1 text-xs text-muted-foreground">{currentDrill.promptEn}</p>
                    <p lang="de" className="mt-2 font-heading text-lg font-semibold">
                      {drillPick ? currentDrill.fullSentenceDe : currentDrill.sentenceDe}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {currentDrill.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={drillPick !== null}
                        onClick={() => answerInteriorDrill(opt)}
                        lang="de"
                        className={cn(
                          "cursor-pointer rounded-2xl border py-2.5 text-center font-heading text-sm font-semibold transition-colors disabled:cursor-default",
                          drillPick === null && "bg-background hover:border-primary",
                          drillPick !== null &&
                            opt === currentDrill.correct &&
                            "border-primary bg-primary text-primary-foreground",
                          drillPick === opt &&
                            opt !== currentDrill.correct &&
                            "border-destructive bg-destructive/10 text-destructive",
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>

                  {drillPick && (
                    <div className="rounded-2xl border bg-primary/8 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold">
                        {drillPick === currentDrill.correct ? (
                          <>
                            <AwardIcon className="size-4 text-primary" aria-hidden />
                            Sehr gut! (+50 XP)
                          </>
                        ) : (
                          <>
                            <XCircleIcon className="size-4 text-destructive" aria-hidden />
                            Answer: {currentDrill.correct}
                          </>
                        )}
                      </p>
                      <p className="mt-1 text-muted-foreground">{currentDrill.grammarRule}</p>
                    </div>
                  )}

                  <div className="rounded-2xl border border-stamp/40 bg-stamp/10 p-3 text-xs">
                    <p className="font-semibold text-foreground">{interiorEnv.culturalNote.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{interiorEnv.culturalNote.body}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {drillPick && (
                    <Button
                      type="button"
                      onClick={() => {
                        setDrillIdx((i) => (i + 1) % interiorEnv.drills.length);
                        setDrillPick(null);
                      }}
                      className="flex-1 rounded-full"
                    >
                      Next German Challenge →
                    </Button>
                  )}
                  <Button asChild variant="outline" className="w-full rounded-full">
                    <Link href={`/world/${interiorEnv.id}`}>
                      Open Full 3D Interior Studio (Sign In)
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            {/* FAST-TRAVEL CITY MAP */}
            {panel === "map" && (
              <div className="flex h-full flex-col gap-3 overflow-y-auto p-5">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="font-heading text-lg font-semibold">8-District Fast Travel</h2>
                    <p className="text-xs text-muted-foreground">
                      Teleport anywhere in the German city or jump straight to an NPC.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    onClick={() => setPanel("none")}
                    className="rounded-full"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </div>
                <ul className="space-y-2">
                  {WORLD_DISTRICTS.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border bg-background p-3"
                    >
                      <div className="min-w-0">
                        <p lang="de" className="truncate font-heading text-sm font-semibold">
                          {d.nameDe}{" "}
                          <span className="font-sans text-[11px] font-medium text-primary">
                            ({d.level})
                          </span>
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {d.nameEn} · {d.inspiration}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fastTravelTo(d.spawn[0], d.spawn[1], d.nameDe)}
                        className="shrink-0 rounded-full text-xs"
                      >
                        <NavigationIcon className="size-3" aria-hidden />
                        Go
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* MISSIONS PANEL */}
            {panel === "missions" && (
              <div className="flex h-full flex-col gap-3 overflow-y-auto p-5">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="font-heading text-lg font-semibold">City Missions (GPS)</h2>
                    <p className="text-xs text-muted-foreground">
                      Track any German mission to set the golden GPS beacon & radar line.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    onClick={() => setPanel("none")}
                    className="rounded-full"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </div>
                <ul className="space-y-2">
                  {WORLD_MISSIONS.map((m) => {
                    const npc = npcById(m.npcId);
                    const done = save.completedMissions.includes(m.id);
                    const active = save.activeMissionId === m.id;
                    return (
                      <li
                        key={m.id}
                        className={cn(
                          "rounded-2xl border p-3",
                          active ? "border-primary bg-primary/5" : "bg-background",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-sidebar px-2 py-0.5 font-heading text-[10px] font-semibold text-stamp">
                            {m.level} · +{m.xpReward} XP
                          </span>
                          {done && (
                            <span className="text-[11px] font-semibold text-primary">✓ Done</span>
                          )}
                        </div>
                        <p className="mt-1 font-heading text-sm font-semibold">{m.title}</p>
                        <p className="text-[11px] text-muted-foreground">{m.summary}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant={active ? "default" : "outline"}
                            onClick={() => {
                              updateSave((prev) => ({ ...prev, activeMissionId: m.id }));
                              if (npc) fastTravelTo(npc.position[0] + 2, npc.position[1] + 2.6, npc.name);
                            }}
                            className="rounded-full text-xs"
                          >
                            <CompassIcon className="size-3" aria-hidden />
                            Go to Mission
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* AVATAR & QUALITY CUSTOMIZATION PANEL */}
            {panel === "avatar" && (
              <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
                <div className="flex items-center justify-between border-b pb-3">
                  <h2 className="font-heading text-lg font-semibold">Avatar & Graphics</h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    onClick={() => setPanel("none")}
                    className="rounded-full"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    Character Preset
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.presetId}
                        type="button"
                        onClick={() => setAvatar(preset)}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-2xl border p-2.5 text-xs font-medium",
                          save.avatar.presetId === preset.presetId
                            ? "border-primary bg-primary/10"
                            : "bg-background",
                        )}
                      >
                        <span
                          className="size-6 shrink-0 rounded-full border-2"
                          style={{
                            backgroundColor: preset.coatColor,
                            borderColor: preset.accentColor,
                          }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    Coat & Car Paint
                  </p>
                  <div className="mt-2 flex gap-2">
                    {COAT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatar({ ...save.avatar, coatColor: c })}
                        className={cn(
                          "size-8 cursor-pointer rounded-full border-2",
                          save.avatar.coatColor === c ? "border-stamp ring-2 ring-stamp/50" : "border-white/30",
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    Scarf & Trim Accent
                  </p>
                  <div className="mt-2 flex gap-2">
                    {ACCENT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatar({ ...save.avatar, accentColor: c })}
                        className={cn(
                          "size-8 cursor-pointer rounded-full border-2",
                          save.avatar.accentColor === c ? "border-primary ring-2 ring-primary/40" : "border-border",
                        )}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    3D Graphics Quality
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(["high", "balanced", "performance"] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQualityMode(q)}
                        className={cn(
                          "cursor-pointer rounded-full border py-1.5 text-xs font-medium capitalize",
                          save.qualityMode === q
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background",
                        )}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Crisp Controls & Instant Quick-Jump Bar underneath the 3D Stage */}
      {!fullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-3 text-xs shadow-card">
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <SparklesIcon className="size-4 text-primary" aria-hidden />
            <span>
              <strong className="text-foreground">Play now — 100% Free:</strong> Move with{" "}
              <kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">WASD</kbd> or
              joystick · Press{" "}
              <kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">F</kbd> to drive
              your German car · Press{" "}
              <kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">E</kbd> near NPCs
              & glowing doorways.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="rounded-full">
              <Link href="/sign-up">Save Progress & Full Academy (Free)</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Public2DGameFallback({
  discoveredCount,
  completedMissionsCount,
  onTalkNpc,
  onEnterInterior,
  onOpenPanel,
  onStartAcademy,
  onOpenTutor,
  onOpenDailyMission,
}: {
  discoveredCount: number;
  completedMissionsCount: number;
  onTalkNpc: (npc: WorldNpc) => void;
  onEnterInterior: (id: SimulatorId, buildingId: string) => void;
  onOpenPanel: (panel: PublicPanel) => void;
  onStartAcademy?: () => void;
  onOpenTutor?: () => void;
  onOpenDailyMission?: () => void;
}) {
  const [levelFilter, setLevelFilter] = useState<"ALL" | "A1" | "A2" | "B1" | "B2+">("ALL");

  const filteredDistricts = WORLD_DISTRICTS.filter((d) => {
    if (levelFilter === "ALL") return true;
    if (levelFilter === "B2+") return d.level === "B2" || d.level === "C1" || d.level === "C2";
    return d.level === levelFilter;
  });

  const starterNpc = WORLD_NPCS[0]!;

  return (
    <div className="relative flex h-full flex-col overflow-y-auto bg-gradient-to-br from-[#0A1C16] via-[#133329] to-[#173C30] px-4 pt-16 pb-24 text-[#F5F7F2] md:px-6 md:pt-44 md:pb-24">
      {/* Animated Living Emerald & Gold Ambient Background Orbs */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-emerald-aurora absolute -top-24 -left-16 size-[460px] rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.28),transparent_70%)] blur-2xl" />
        <div className="animate-emerald-float absolute right-[-60px] bottom-[-40px] size-[480px] rounded-full bg-[radial-gradient(circle,rgba(234,195,111,0.22),transparent_70%)] blur-2xl" />
        <div className="animate-emerald-aurora absolute top-1/3 left-1/2 size-[380px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(94,234,212,0.16),transparent_70%)] blur-2xl" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl space-y-5">
        {/* STEP 1: CLEAR GUIDED LEARNING START CARD (Single unmistakable primary action) */}
        <section className="rounded-3xl border border-[#34D399]/35 bg-[#0B2119]/90 p-4 shadow-[0_18px_48px_rgba(3,12,9,0.55)] backdrop-blur-xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAC36F]/45 bg-[#EAC36F]/15 px-3 py-1 text-[11px] font-semibold text-[#EAC36F]">
              <SparklesIcon className="size-3.5" aria-hidden />
              Recommended First Step · A1 Beginner
            </span>
            <span className="text-xs font-medium text-[#A5C4B8]">
              100% Free · Instant Practice
            </span>
          </div>

          <h1 className="mt-3 font-heading text-2xl leading-tight font-semibold text-[#F5F7F2] sm:text-3xl">
            Willkommen! Start learning German in 3 minutes
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#A5C4B8]">
            Follow structured A1–C2 lessons, practice real German conversations with city residents,
            or ask your personal AI Tutor anytime.
          </p>

          {/* Primary + Secondary Action Buttons (All >= 44px thumb-friendly targets) */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (onStartAcademy) onStartAcademy();
                else onTalkNpc(starterNpc);
              }}
              className="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#059669] px-5 text-sm font-bold text-[#071712] shadow-[0_10px_28px_rgba(16,185,129,0.35)] transition-transform active:scale-[0.99] sm:flex-none"
            >
              Start A1 Lesson 1 →
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenDailyMission) onOpenDailyMission();
                else onTalkNpc(starterNpc);
              }}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#EAC36F]/45 bg-[#EAC36F]/15 px-4 text-sm font-semibold text-[#EAC36F] hover:bg-[#EAC36F]/25 sm:flex-none"
            >
              <FlagIcon className="size-4" aria-hidden />
              Café Mission (+100 XP)
            </button>

            {onOpenTutor && (
              <button
                type="button"
                onClick={onOpenTutor}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#34D399]/35 bg-[#132E25] px-4 text-sm font-semibold text-[#D8F3E8] hover:border-[#5EEAD4] sm:flex-none"
              >
                <MessagesSquareIcon className="size-4 text-[#5EEAD4]" aria-hidden />
                Ask AI Tutor
              </button>
            )}
          </div>

          {/* Tidy Mobile City Controls (Replaces the overlapping floating pill bar) */}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#34D399]/15 pt-3.5 md:hidden">
            <button
              type="button"
              onClick={() => onOpenPanel("map")}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#34D399]/25 bg-[#0A1C16] px-2 text-[11px] font-semibold whitespace-nowrap text-[#D8F3E8]"
            >
              <MapIcon className="size-3.5 shrink-0 text-[#5EEAD4]" aria-hidden />
              <span>Map ({discoveredCount}/8)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel("missions")}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#34D399]/25 bg-[#0A1C16] px-2 text-[11px] font-semibold whitespace-nowrap text-[#D8F3E8]"
            >
              <FlagIcon className="size-3.5 shrink-0 text-[#EAC36F]" aria-hidden />
              <span>Quests ({completedMissionsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel("avatar")}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#34D399]/25 bg-[#0A1C16] px-2 text-[11px] font-semibold whitespace-nowrap text-[#D8F3E8]"
            >
              <UserRoundCogIcon className="size-3.5 shrink-0 text-[#34D399]" aria-hidden />
              <span>Avatar</span>
            </button>
          </div>
        </section>

        {/* STEP 2: REAL-WORLD GERMAN DISTRICTS WITH LEVEL FILTER */}
        <section className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold text-[#F5F7F2]">
                Practice in Real German Locations
              </h2>
              <p className="text-xs text-[#A5C4B8]">
                Filter by your CEFR level, talk to a local resident, or step inside to drill phrases.
              </p>
            </div>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(["ALL", "A1", "A2", "B1", "B2+"] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={cn(
                    "min-h-10 shrink-0 cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors",
                    levelFilter === lvl
                      ? "border-[#34D399] bg-[#10B981] text-[#071712]"
                      : "border-[#34D399]/25 bg-[#0C221A]/85 text-[#A5C4B8] hover:text-white",
                  )}
                >
                  {lvl === "ALL" ? "All Levels" : lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredDistricts.map((d) => {
              const npc = WORLD_NPCS.find((n) => n.districtId === d.id);
              const b = WORLD_BUILDINGS.find((x) => x.districtId === d.id && x.interiorId);
              return (
                <div
                  key={d.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#34D399]/25 bg-[#0C221A]/88 p-4 backdrop-blur-md transition-all hover:border-[#EAC36F]/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#EAC36F]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#EAC36F]">
                        {d.level}
                      </span>
                      <span className="text-[11px] text-[#5EEAD4]">{d.nameEn}</span>
                    </div>
                    <p lang="de" className="mt-2 font-heading text-base font-semibold text-[#F5F7F2]">
                      {d.nameDe}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A5C4B8]">{d.inspiration}</p>
                  </div>

                  <div className="mt-3.5 grid gap-2">
                    {npc && (
                      <button
                        type="button"
                        onClick={() => onTalkNpc(npc)}
                        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#34D399]/35 bg-[#132E25] px-3 text-xs font-semibold text-[#D8F3E8] hover:border-[#5EEAD4] hover:bg-[#173C30]"
                      >
                        <MessagesSquareIcon className="size-3.5 text-[#5EEAD4]" aria-hidden />
                        Talk to {npc.name}
                      </button>
                    )}
                    {b?.interiorId && (
                      <button
                        type="button"
                        onClick={() => b.interiorId && onEnterInterior(b.interiorId, b.id)}
                        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EAC36F] to-[#D99B38] px-3 text-xs font-bold text-[#0A1C16] hover:opacity-95"
                      >
                        <DoorOpenIcon className="size-3.5" aria-hidden />
                        Enter {b.nameEn}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
