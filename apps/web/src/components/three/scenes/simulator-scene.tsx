"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  ClapperboardIcon,
  CompassIcon,
  Maximize2Icon,
  Minimize2Icon,
  RotateCcwIcon,
  UserRoundIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  MathUtils,
  Vector3,
  type Group,
  type Mesh,
  type PerspectiveCamera,
  type PointLight,
} from "three";

import {
  simulatorById,
  type CharacterMood,
  type SimulatorId,
  type SimulatorObject,
} from "@/lib/simulators";
import { startSoundscape, stopSoundscape } from "@/lib/soundscape";
import { cn } from "@/lib/utils";

import { RoomDustMotes, SelectionHalo, WarmSteam } from "../architecture/ambient-fx";
import {
  CelebrationBurst3D,
  VolumetricSunbeams,
  type SunbeamSpec,
} from "../architecture/cinematic-fx";
import type { Vec3 } from "../architecture/geometry";
import { archPalette } from "../architecture/palette";
import { TutorCharacter3D } from "../architecture/tutor-character";
import { qualitySettings } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * Playable 3D Simulator Scene (Cinematic Upgrade): renders any of the five immersive German
 * learning environments (Café, Railway Station, Supermarket, University, Office) with ACES
 * filmic tone mapping, procedural studio PBR reflections, volumetric sunlit window beams,
 * 4 cinematic camera presets (Room, Tutor, Object, Cinema Orbit), optional Theater Mode,
 * synthesized ambient European soundscape, 3D celebration bursts, and animated AI character.
 */

export type SimulatorCameraMode = "room" | "object" | "tutor" | "cinema";

export interface SimulatorSceneProps {
  envId: SimulatorId;
  selectedObjectKey: string | null;
  overview: boolean;
  characterMood: CharacterMood;
  onSelectObject: (key: string) => void;
  /** Optional: masks the selected object's German label during 3D active-recall drills. */
  maskSelectedLabel?: boolean;
  /** Incremented whenever the learner completes a drill or objective to fire a 3D burst. */
  celebrationTick?: number;
  /** Optional Theater Mode state + toggle callback for full-width widescreen cinema stage. */
  theater?: boolean;
  onToggleTheater?: () => void;
}

const OVERVIEW_CAM: { position: Vec3; target: Vec3 } = {
  position: [3.7, 3.85, 6.2],
  target: [-0.15, 0.95, -0.55],
};

const WINDOW_SUNBEAMS: SunbeamSpec[] = [
  {
    position: [-2.15, 1.55, 0.35],
    rotation: [0.14, 0, -0.68],
    radiusTop: 0.42,
    radiusBottom: 1.55,
    length: 4.9,
    opacity: 0.14,
  },
  {
    position: [-1.45, 1.35, -0.55],
    rotation: [0.08, 0, -0.64],
    radiusTop: 0.32,
    radiusBottom: 1.15,
    length: 4.5,
    opacity: 0.1,
  },
];

function tutorViewpoint(charPos: Vec3, rotationY: number): { position: Vec3; target: Vec3 } {
  const forwardX = Math.sin(rotationY);
  const forwardZ = Math.cos(rotationY);
  return {
    position: [charPos[0] + forwardX * 2.45 + 0.35, charPos[1] + 1.82, charPos[2] + forwardZ * 2.45],
    target: [charPos[0], charPos[1] + 1.38, charPos[2]],
  };
}

function objectViewpoint(obj: SimulatorObject | undefined): { position: Vec3; target: Vec3 } {
  if (!obj) return OVERVIEW_CAM;
  const target: Vec3 = [obj.at[0], obj.at[1] + obj.height * 0.52, obj.at[2]];
  const dir = new Vector3(
    OVERVIEW_CAM.position[0] - OVERVIEW_CAM.target[0],
    OVERVIEW_CAM.position[1] - OVERVIEW_CAM.target[1],
    OVERVIEW_CAM.position[2] - OVERVIEW_CAM.target[2],
  ).normalize();
  const dist = MathUtils.clamp(1.65 + obj.radius * 2.1 + obj.height * 0.9, 1.8, 6.2);
  return {
    position: [
      target[0] + dir.x * dist,
      Math.max(1.2, target[1] + dir.y * dist),
      target[2] + dir.z * dist,
    ],
    target,
  };
}

const MOOD_BADGE: Record<CharacterMood, string> = {
  idle: "Ready to speak German",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking German",
  success: "Sehr gut!",
  encouragement: "Helpful tip ready",
};

export default function SimulatorScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  envId,
  selectedObjectKey,
  overview,
  characterMood,
  onSelectObject,
  maskSelectedLabel = false,
  celebrationTick = 0,
  theater = false,
  onToggleTheater,
}: SceneProps & SimulatorSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const orbitRef = useRef({ yaw: 0, pitch: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 });
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [cameraOverride, setCameraOverride] = useState<"tutor" | "cinema" | null>(null);
  const [soundscapeOn, setSoundscapeOn] = useState(false);
  const viewKey = `${envId}:${selectedObjectKey ?? ""}:${overview ? "1" : "0"}:${cameraOverride ?? "auto"}`;
  const [orbitedKey, setOrbitedKey] = useState<string | null>(null);
  const orbited = orbitedKey === viewKey;

  const env = useMemo(() => simulatorById(envId), [envId]);
  const selectedObj = env.objects.find((o) => o.key === selectedObjectKey);
  const motion = !reducedMotion;

  const cameraMode: SimulatorCameraMode =
    cameraOverride ?? (overview ? "room" : "object");

  // Cleanly stop procedural soundscape on environment unmount or switch
  useEffect(() => {
    if (soundscapeOn) {
      startSoundscape(envId);
    }
    return () => {
      stopSoundscape();
    };
  }, [envId, soundscapeOn]);

  const toggleSoundscape = () => {
    setSoundscapeOn((prev) => {
      if (prev) {
        stopSoundscape();
        return false;
      }
      return startSoundscape(envId);
    });
  };

  useEffect(() => {
    orbitRef.current.yaw = 0;
    orbitRef.current.pitch = 0;
    orbitRef.current.zoom = 1;
  }, [viewKey]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest("button")) return;
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
    };
    const onMove = (event: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = event.clientX - orbitRef.current.lastX;
      const dy = event.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
      orbitRef.current.yaw = MathUtils.clamp(orbitRef.current.yaw + dx * 0.006, -0.85, 0.85);
      orbitRef.current.pitch = MathUtils.clamp(orbitRef.current.pitch + dy * 0.004, -0.25, 0.35);
      setOrbitedKey(viewKey);
    };
    const onUp = () => {
      orbitRef.current.dragging = false;
    };
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 1) return;
      event.preventDefault();
      orbitRef.current.zoom = MathUtils.clamp(
        orbitRef.current.zoom + event.deltaY * 0.0008,
        0.72,
        1.35,
      );
      setOrbitedKey(viewKey);
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [viewKey]);

  const resetOrbit = () => {
    orbitRef.current.yaw = 0;
    orbitRef.current.pitch = 0;
    orbitRef.current.zoom = 1;
    setOrbitedKey(null);
  };

  const shadows = qualitySettings[quality].shadows;

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.06}
        camera={{ position: OVERVIEW_CAM.position, fov: 46, near: 0.05, far: 120 }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={["#10211B"]} />
        <fog attach="fog" args={["#132620", 12, 28]} />
        <hemisphereLight args={["#FFF5E4", "#6B6458", 1.35]} />
        <directionalLight
          position={[4.5, 6.8, 5.5]}
          intensity={1.95}
          color="#FFF1DC"
          castShadow={shadows}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-4.5, 4, -3.5]} intensity={0.62} color="#8AC0AC" />

        {/* Architectural Room Shell */}
        <EnvironmentShell envId={envId} shadows={shadows} motion={motion} />

        {/* Volumetric golden sunbeams streaming from the tall European window */}
        {quality !== "low" && (
          <VolumetricSunbeams
            beams={WINDOW_SUNBEAMS}
            color={envId === "station" ? "#E4ECFF" : "#FFE2AC"}
            motion={motion}
          />
        )}

        {/* Real-time animated 3D AI Character */}
        <TutorCharacter3D
          position={env.character.position}
          rotationY={env.character.rotationY}
          coatColor={env.character.coatColor}
          accentColor={env.character.accentColor}
          mood={characterMood}
          motion={motion}
        />

        {/* Real-time 3D golden celebration particles on drill/objective mastery */}
        <CelebrationBurst3D
          origin={
            selectedObj && !overview
              ? [selectedObj.at[0], selectedObj.at[1] + selectedObj.height + 0.15, selectedObj.at[2]]
              : [env.character.position[0], 1.55, env.character.position[2]]
          }
          trigger={celebrationTick}
          motion={motion}
        />

        {/* Interactive German vocabulary objects */}
        {env.objects.map((obj) => (
          <InteractiveProp
            key={obj.key}
            envId={envId}
            obj={obj}
            state={
              obj.key === selectedObjectKey
                ? "selected"
                : obj.key === hoveredKey
                  ? "hovered"
                  : "idle"
            }
            motion={motion}
            shadows={shadows}
            onHover={setHoveredKey}
            onSelect={onSelectObject}
          />
        ))}

        {selectedObj && (
          <>
            <SelectionHalo
              position={selectedObj.at}
              radius={Math.min(1.2, selectedObj.radius)}
              motion={motion}
            />
            <SpotlightTracker obj={selectedObj} motion={motion} />
          </>
        )}

        <RoomDustMotes
          count={quality === "low" ? 12 : 24}
          spread={[6, 2.6, 5]}
          center={[0, 1.5, 0]}
          motion={motion}
        />

        <SimulatorCameraRig
          mode={cameraMode}
          targetObj={overview ? undefined : selectedObj}
          characterPos={env.character.position}
          characterRotY={env.character.rotationY}
          orbit={orbitRef}
          reducedMotion={reducedMotion}
        />
        <PropLabelTracker
          objects={env.objects}
          selectedKey={selectedObjectKey}
          hoveredKey={hoveredKey}
          elements={labelElements}
        />
      </SceneCanvas>

      {/* Subtle cinema lens vignette framing */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 58%, rgba(7, 18, 14, 0.42) 100%)",
        }}
        aria-hidden
      />

      {/* Gender-coded German object badges */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {env.objects.map((obj, index) => {
          const isSelected = obj.key === selectedObjectKey;
          const isHovered = obj.key === hoveredKey;
          const isMasked = maskSelectedLabel && isSelected;
          const articleColor =
            obj.article === "der"
              ? "text-sky-300"
              : obj.article === "die"
                ? "text-amber-300"
                : "text-emerald-300";
          return (
            <div
              key={obj.key}
              ref={(el) => {
                labelElements.current[index] = el;
              }}
              className="absolute top-0 left-0 opacity-0 transition-opacity duration-200"
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setCameraOverride(null);
                  onSelectObject(obj.key);
                }}
                className={cn(
                  "pointer-events-auto -translate-x-1/2 -translate-y-full cursor-pointer rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap shadow-raised backdrop-blur-md transition-transform hover:scale-105 sm:px-3 sm:py-1 sm:text-xs",
                  isSelected
                    ? "border-stamp bg-stamp font-semibold text-stamp-foreground"
                    : isHovered
                      ? "border-stamp/70 bg-sidebar text-sidebar-foreground"
                      : "border-white/15 bg-sidebar/80 text-sidebar-foreground/95",
                )}
              >
                {isMasked ? (
                  <span className="font-semibold tracking-wide">? · Was ist das?</span>
                ) : (
                  <span lang="de">
                    <span className={cn("font-semibold", !isSelected && articleColor)}>
                      {obj.article}
                    </span>{" "}
                    {obj.noun}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Top HUD: AI Character presence + Cinema controls (always single aligned row on mobile) */}
      <div
        className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5 sm:inset-x-3 sm:top-3 sm:gap-2"
        aria-hidden
      >
        <div className="inline-flex min-w-0 max-w-[54%] items-center gap-1.5 rounded-full border border-white/15 bg-sidebar/82 px-2.5 py-1 text-[11px] text-sidebar-foreground shadow-raised backdrop-blur-md sm:max-w-none sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              characterMood === "speaking" || characterMood === "thinking"
                ? "animate-pulse bg-stamp"
                : characterMood === "listening"
                  ? "animate-pulse bg-sky-300"
                  : characterMood === "success"
                    ? "bg-emerald-300"
                    : "bg-sidebar-muted-foreground",
            )}
          />
          <span className="truncate font-semibold">{env.character.name}</span>
          <span className="hidden truncate text-sidebar-muted-foreground sm:inline">
            · {MOOD_BADGE[characterMood]}
          </span>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setCameraOverride((m) => (m === "tutor" ? null : "tutor"))}
            title="Focus on AI Tutor"
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:px-2.5",
              cameraMode === "tutor"
                ? "border-stamp bg-stamp text-stamp-foreground"
                : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
            )}
          >
            <UserRoundIcon className="size-3" />
            <span className="max-sm:hidden">Tutor cam</span>
          </button>
          {motion && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setCameraOverride((m) => (m === "cinema" ? null : "cinema"))}
              title="Toggle Cinema orbit"
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:px-2.5",
                cameraMode === "cinema"
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
              )}
            >
              <ClapperboardIcon className="size-3" />
              <span className="max-sm:hidden">Cinema</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={toggleSoundscape}
            title={soundscapeOn ? "Mute room ambience" : "Play European room ambience"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:px-2.5",
              soundscapeOn
                ? "border-stamp bg-stamp text-stamp-foreground"
                : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
            )}
          >
            {soundscapeOn ? <Volume2Icon className="size-3" /> : <VolumeXIcon className="size-3" />}
            <span className="max-sm:hidden">{soundscapeOn ? "Ambience" : "Mute"}</span>
          </button>
          {onToggleTheater && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onToggleTheater}
              title={theater ? "Exit Theater Mode" : "Expand 3D Theater Mode"}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors max-lg:hidden",
                theater
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
              )}
            >
              {theater ? <Minimize2Icon className="size-3" /> : <Maximize2Icon className="size-3" />}
              Theater
            </button>
          )}
        </div>
      </div>

      {/* Bottom HUD: drag/zoom hint & reset */}
      <div
        className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2 sm:inset-x-3 sm:bottom-3"
        aria-hidden
      >
        <span className="rounded-full border border-white/12 bg-sidebar/75 px-3 py-1 text-[11px] font-medium text-sidebar-foreground/90 backdrop-blur-md">
          <span lang="de" className="text-stamp">
            {env.titleDe}
          </span>{" "}
          · {env.level}
        </span>

        <div className="pointer-events-auto">
          {orbited ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={resetOrbit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-sidebar/85 px-3 py-1.5 text-[11px] font-medium text-sidebar-foreground shadow-raised backdrop-blur-md hover:bg-sidebar"
            >
              <RotateCcwIcon className="size-3" />
              Reset angle
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-sidebar/65 px-3 py-1.5 text-[11px] text-sidebar-foreground/85 backdrop-blur-md max-sm:hidden">
              <CompassIcon className="size-3 text-stamp" />
              Click objects · Drag to orbit
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Architectural floor, walls, counters, and ambient furnishings for each environment. */
function EnvironmentShell({
  envId,
  shadows,
  motion,
}: {
  envId: SimulatorId;
  shadows: boolean;
  motion: boolean;
}) {
  const floorColor =
    envId === "station"
      ? "#A9A59B"
      : envId === "office"
        ? "#D7D2C6"
        : envId === "supermarket"
          ? "#E4DDD0"
          : "#B98B5E";
  const wallColor =
    envId === "cafe"
      ? "#EFE5D4"
      : envId === "office"
        ? "#E6EBE7"
        : envId === "university"
          ? "#EAE0CE"
          : "#E5DFD2";
  const accentWall =
    envId === "cafe"
      ? "#1D4739"
      : envId === "station"
        ? "#2D3B45"
        : envId === "university"
          ? "#2A4A3E"
          : "#23493C";

  return (
    <group>
      {/* Floor slab */}
      <mesh position={[0, -0.06, 0]} receiveShadow={shadows}>
        <boxGeometry args={[7.4, 0.12, 6.2]} />
        <meshStandardMaterial color={floorColor} flatShading roughness={0.9} />
      </mesh>
      {/* Back architectural wall */}
      <mesh position={[0, 1.65, -3.0]} receiveShadow={shadows}>
        <boxGeometry args={[7.4, 3.4, 0.16]} />
        <meshStandardMaterial color={wallColor} flatShading roughness={0.92} />
      </mesh>
      {/* Left architectural wall */}
      <mesh position={[-3.62, 1.65, 0]} receiveShadow={shadows}>
        <boxGeometry args={[0.16, 3.4, 6.2]} />
        <meshStandardMaterial color={accentWall} flatShading roughness={0.9} />
      </mesh>
      {/* Tall sunlit European window on left wall */}
      <mesh position={[-3.52, 1.85, 0.4]}>
        <boxGeometry args={[0.05, 1.5, 1.8]} />
        <meshBasicMaterial color="#F2EBD9" toneMapped={false} />
      </mesh>

      {/* Environment-specific signature architectural fixtures */}
      {envId === "cafe" && (
        <group>
          {/* Marble-topped espresso counter */}
          <mesh position={[-1.1, 0.52, -2.0]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[3.4, 1.04, 0.85]} />
            <meshStandardMaterial color="#173C30" flatShading roughness={0.82} />
          </mesh>
          <mesh position={[-1.1, 1.05, -2.0]} receiveShadow={shadows}>
            <boxGeometry args={[3.52, 0.06, 0.94]} />
            <meshStandardMaterial color="#F5EFE3" flatShading roughness={0.5} />
          </mesh>
          {/* Round oak bistro table & chairs */}
          <mesh position={[1.05, 0.74, 0.75]} castShadow={shadows} receiveShadow={shadows}>
            <cylinderGeometry args={[0.72, 0.72, 0.06, 20]} />
            <meshStandardMaterial color="#9C6E48" flatShading roughness={0.78} />
          </mesh>
          <mesh position={[1.05, 0.37, 0.75]} castShadow={shadows}>
            <cylinderGeometry args={[0.08, 0.24, 0.74, 10]} />
            <meshStandardMaterial color="#2A3531" flatShading roughness={0.8} />
          </mesh>
          {/* Warm glowing pendant lamps */}
          {[-1.1, 1.05].map((x) => (
            <group key={x} position={[x, 2.55, x > 0 ? 0.75 : -1.9]}>
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />
                <meshStandardMaterial color="#2A3531" />
              </mesh>
              <mesh>
                <coneGeometry args={[0.22, 0.2, 12]} />
                <meshStandardMaterial color="#D7B56D" flatShading roughness={0.45} metalness={0.25} />
              </mesh>
              <mesh position={[0, -0.09, 0]}>
                <icosahedronGeometry args={[0.07, 0]} />
                <meshBasicMaterial color="#FFE7AE" toneMapped={false} />
              </mesh>
            </group>
          ))}
          <WarmSteam
            origins={[
              [-2.05, 1.62, -2.05],
              [0.9, 1.02, 0.7],
            ]}
            motion={motion}
          />
        </group>
      )}

      {envId === "station" && (
        <group>
          {/* Platform yellow safety tactile strip */}
          <mesh position={[0, 0.008, -1.65]}>
            <boxGeometry args={[7.2, 0.01, 0.14]} />
            <meshBasicMaterial color="#F2C230" toneMapped={false} />
          </mesh>
          {/* Steel station canopy beams */}
          {[-2.4, 0.4, 2.8].map((x) => (
            <mesh key={x} position={[x, 1.65, -1.55]} castShadow={shadows}>
              <boxGeometry args={[0.14, 3.3, 0.14]} />
              <meshStandardMaterial color="#3A494C" flatShading roughness={0.75} />
            </mesh>
          ))}
          {/* Platform wooden bench */}
          <mesh position={[-0.6, 0.42, 1.2]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[1.6, 0.08, 0.48]} />
            <meshStandardMaterial color="#A7774F" flatShading roughness={0.85} />
          </mesh>
        </group>
      )}

      {envId === "supermarket" && (
        <group>
          {/* Wooden produce display island */}
          <mesh position={[1.0, 0.42, -1.65]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[2.2, 0.84, 0.85]} />
            <meshStandardMaterial color="#B07F55" flatShading roughness={0.85} />
          </mesh>
          {/* Refrigerated dairy wall cabinet */}
          <mesh position={[2.5, 1.05, -0.45]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[0.75, 2.1, 1.9]} />
            <meshStandardMaterial color="#DCE7DB" flatShading roughness={0.7} />
          </mesh>
        </group>
      )}

      {envId === "university" && (
        <group>
          {/* Student seminar oak desk */}
          <mesh position={[0.8, 0.74, 0.8]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[2.1, 0.07, 0.85]} />
            <meshStandardMaterial color="#9C6E48" flatShading roughness={0.8} />
          </mesh>
          {[-0.1, 1.7].map((x) => (
            <mesh key={x} position={[x, 0.37, 0.8]} castShadow={shadows}>
              <boxGeometry args={[0.08, 0.74, 0.75]} />
              <meshStandardMaterial color="#4A3527" flatShading roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {envId === "office" && (
        <group>
          {/* Executive accent glass wall strip */}
          <mesh position={[0.2, 1.65, -2.9]}>
            <boxGeometry args={[4.4, 2.4, 0.04]} />
            <meshStandardMaterial color="#173C30" flatShading roughness={0.65} />
          </mesh>
        </group>
      )}

      {envId === "clinic" && (
        <group>
          {/* Clinical consultation desk */}
          <mesh position={[-0.65, 0.44, -0.4]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[1.6, 0.88, 0.72]} />
            <meshStandardMaterial color="#F2EEE6" roughness={0.55} />
          </mesh>
          {/* Architectural terracotta clinic emblem cross on back wall */}
          <mesh position={[-2.1, 2.35, -2.9]}>
            <boxGeometry args={[0.16, 0.56, 0.04]} />
            <meshBasicMaterial color="#B85C38" toneMapped={false} />
          </mesh>
          <mesh position={[-2.1, 2.35, -2.9]}>
            <boxGeometry args={[0.56, 0.16, 0.04]} />
            <meshBasicMaterial color="#B85C38" toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Individual clickable 3D vocabulary prop with custom sculptural silhouette & animation. */
function InteractiveProp({
  envId,
  obj,
  state,
  motion,
  shadows,
  onHover,
  onSelect,
}: {
  envId: SimulatorId;
  obj: SimulatorObject;
  state: "selected" | "hovered" | "idle";
  motion: boolean;
  shadows: boolean;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}) {
  const groupRef = useRef<Group>(null);
  const leftDoorRef = useRef<Mesh>(null);
  const rightDoorRef = useRef<Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [state, invalidate]);

  useFrame((clockState, delta) => {
    const step = Math.min(delta, 0.1);
    if (groupRef.current) {
      const isSmall = obj.radius < 0.35;
      const lift =
        motion && isSmall
          ? state === "selected"
            ? 0.07 + Math.sin(clockState.clock.elapsedTime * 2.6) * 0.018
            : state === "hovered"
              ? 0.04
              : 0
          : 0;
      groupRef.current.position.y = motion
        ? MathUtils.damp(groupRef.current.position.y, obj.at[1] + lift, 8, step)
        : obj.at[1];
      if (motion && isSmall && state === "selected") {
        groupRef.current.rotation.y += step * 0.65;
      } else {
        groupRef.current.rotation.y = MathUtils.damp(groupRef.current.rotation.y, 0, 6, step);
      }
    }
    // Signature detail: Railway Station train doors slide open when selected or hovered!
    if (leftDoorRef.current && rightDoorRef.current) {
      const open = state === "selected" || state === "hovered";
      const targetOffset = open ? 0.34 : 0;
      leftDoorRef.current.position.x = motion
        ? MathUtils.damp(leftDoorRef.current.position.x, -0.22 - targetOffset, 7, step)
        : -0.22 - targetOffset;
      rightDoorRef.current.position.x = motion
        ? MathUtils.damp(rightDoorRef.current.position.x, 0.22 + targetOffset, 7, step)
        : 0.22 + targetOffset;
    }
  });

  const emissiveIntensity = state === "selected" ? 0.38 : state === "hovered" ? 0.16 : 0;
  const cursor = (event: ThreeEvent<PointerEvent>, value: string) =>
    (event.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", value);

  return (
    <group
      ref={groupRef}
      position={obj.at}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(obj.key);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        cursor(e, "pointer");
        onHover(obj.key);
      }}
      onPointerOut={(e) => {
        cursor(e, "");
        onHover(null);
      }}
    >
      <PropGeometry
        envId={envId}
        propKey={obj.key}
        emissiveIntensity={emissiveIntensity}
        shadows={shadows}
        leftDoorRef={leftDoorRef}
        rightDoorRef={rightDoorRef}
      />
    </group>
  );
}

function PropGeometry({
  envId,
  propKey,
  emissiveIntensity,
  shadows,
  leftDoorRef,
  rightDoorRef,
}: {
  envId: SimulatorId;
  propKey: string;
  emissiveIntensity: number;
  shadows: boolean;
  leftDoorRef: RefObject<Mesh | null>;
  rightDoorRef: RefObject<Mesh | null>;
}) {
  const em = archPalette.light;
  const mat = (color: string, roughness = 0.78, metalness = 0.05) => (
    <meshStandardMaterial
      color={color}
      flatShading
      roughness={roughness}
      metalness={metalness}
      emissive={em}
      emissiveIntensity={emissiveIntensity}
    />
  );

  // Railway Station interactive sliding-door Regionalbahn train
  if (envId === "station" && propKey === "train") {
    return (
      <group>
        {/* Main red/ivory German Regionalbahn body */}
        <mesh position={[0, 0.78, 0]} castShadow={shadows}>
          <boxGeometry args={[3.1, 1.32, 1.05]} />
          {mat("#B85C38", 0.65, 0.12)}
        </mesh>
        {/* Dark roof */}
        <mesh position={[0, 1.48, 0]}>
          <boxGeometry args={[3.04, 0.12, 0.98]} />
          {mat("#384340", 0.8)}
        </mesh>
        {/* Glowing warm cabin interior behind sliding doors */}
        <mesh position={[0, 0.76, 0.51]}>
          <boxGeometry args={[0.85, 0.98, 0.04]} />
          <meshBasicMaterial color="#FFE5A8" toneMapped={false} />
        </mesh>
        {/* Sliding doors */}
        <mesh ref={leftDoorRef} position={[-0.22, 0.76, 0.54]}>
          <boxGeometry args={[0.42, 1.02, 0.04]} />
          {mat("#F5EFE3", 0.6)}
        </mesh>
        <mesh ref={rightDoorRef} position={[0.22, 0.76, 0.54]}>
          <boxGeometry args={[0.42, 1.02, 0.04]} />
          {mat("#F5EFE3", 0.6)}
        </mesh>
        {/* Illuminated passenger windows */}
        {[-1.05, 1.05].map((x) => (
          <mesh key={x} position={[x, 0.95, 0.54]}>
            <boxGeometry args={[0.68, 0.42, 0.03]} />
            <meshBasicMaterial color="#FFE7AE" toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
  }

  switch (propKey) {
    case "coffee":
      return (
        <group>
          <mesh position={[0, 0.015, 0]}>{/* saucer */}
            <cylinderGeometry args={[0.12, 0.09, 0.02, 14]} />
            {mat("#F7F2E9", 0.4)}
          </mesh>
          <mesh position={[0, 0.09, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.075, 0.06, 0.13, 14]} />
            {mat("#F7F2E9", 0.4)}
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.065, 0.065, 0.015, 12]} />
            {mat("#4A2E1E", 0.35)}
          </mesh>
        </group>
      );
    case "croissant":
      return (
        <group>
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.14, 0.11, 0.02, 14]} />
            {mat("#F7F2E9", 0.45)}
          </mesh>
          <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0.4]} castShadow={shadows}>
            <torusGeometry args={[0.07, 0.035, 8, 12, Math.PI * 1.25]} />
            {mat("#C98A42", 0.78)}
          </mesh>
        </group>
      );
    case "menu":
    case "folder":
      return (
        <mesh position={[0, 0.11, 0]} rotation={[-0.25, 0.2, 0]} castShadow={shadows}>
          <boxGeometry args={[0.2, 0.25, 0.025]} />
          {mat(propKey === "menu" ? "#173C30" : "#B85C38", 0.75)}
        </mesh>
      );
    case "cake":
      return (
        <group>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.22, 0.18, 0.04, 16]} />
            {mat("#F7F2E9", 0.4)}
          </mesh>
          <mesh position={[0, 0.13, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.17, 0.17, 0.16, 14]} />
            {mat("#EEDBC0", 0.8)}
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <icosahedronGeometry args={[0.035, 0]} />
            {mat("#C0392B", 0.45)}
          </mesh>
        </group>
      );
    case "espresso":
      return (
        <group>
          <mesh position={[0, 0.26, 0]} castShadow={shadows}>
            <boxGeometry args={[0.62, 0.52, 0.44]} />
            {mat("#9EA7A3", 0.35, 0.45)}
          </mesh>
          <mesh position={[0, 0.42, 0.23]}>
            <boxGeometry args={[0.48, 0.12, 0.03]} />
            <meshBasicMaterial color="#FFE3A1" toneMapped={false} />
          </mesh>
        </group>
      );
    case "water":
    case "milk":
      return (
        <mesh position={[0, 0.14, 0]} castShadow={shadows}>
          <cylinderGeometry args={[0.055, 0.065, 0.28, 12]} />
          {mat(propKey === "water" ? "#BFD9E2" : "#3B6EA5", 0.35)}
        </mesh>
      );
    case "ticket_machine":
      return (
        <group>
          <mesh position={[0, 0.88, 0]} castShadow={shadows}>
            <boxGeometry args={[0.68, 1.76, 0.46]} />
            {mat("#B85C38", 0.7)}
          </mesh>
          <mesh position={[0, 1.24, 0.24]}>
            <boxGeometry args={[0.46, 0.42, 0.02]} />
            <meshBasicMaterial color="#FFE5A8" toneMapped={false} />
          </mesh>
        </group>
      );
    case "board":
    case "screen":
      return (
        <group>
          <mesh castShadow={shadows}>
            <boxGeometry args={[2.1, 0.95, 0.08]} />
            {mat(propKey === "screen" ? "#1E2D28" : "#173C30", 0.6)}
          </mesh>
          <mesh position={[0, 0.08, 0.05]}>
            <boxGeometry args={[1.82, 0.14, 0.02]} />
            <meshBasicMaterial color="#F4CC7B" toneMapped={false} />
          </mesh>
          <mesh position={[-0.25, -0.18, 0.05]}>
            <boxGeometry args={[1.3, 0.1, 0.02]} />
            <meshBasicMaterial color="#DCE7DB" toneMapped={false} />
          </mesh>
        </group>
      );
    case "suitcase":
      return (
        <group>
          <mesh position={[0, 0.28, 0]} castShadow={shadows}>
            <boxGeometry args={[0.48, 0.54, 0.24]} />
            {mat("#8E5A2B", 0.78)}
          </mesh>
          <mesh position={[0, 0.59, 0]}>
            <boxGeometry args={[0.18, 0.08, 0.05]} />
            {mat("#2A3531", 0.8)}
          </mesh>
        </group>
      );
    case "clock":
      return (
        <group>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.08, 18]} />
            {mat("#2A3531", 0.7)}
          </mesh>
          <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.21, 0.21, 0.02, 18]} />
            <meshBasicMaterial color="#FFF4D6" toneMapped={false} />
          </mesh>
        </group>
      );
    case "apple":
      return (
        <mesh position={[0, 0.1, 0]} castShadow={shadows}>
          <icosahedronGeometry args={[0.1, 1]} />
          {mat("#C0392B", 0.55)}
        </mesh>
      );
    case "bread":
      return (
        <mesh position={[0, 0.1, 0]} scale={[1.35, 0.75, 0.9]} castShadow={shadows}>
          <icosahedronGeometry args={[0.14, 1]} />
          {mat("#B27B3E", 0.85)}
        </mesh>
      );
    case "cart":
      return (
        <group>
          <mesh position={[0, 0.56, 0]} castShadow={shadows}>
            <boxGeometry args={[0.72, 0.42, 0.52]} />
            {mat("#9EA7A3", 0.45, 0.35)}
          </mesh>
          <mesh position={[-0.38, 0.8, 0]}>
            <boxGeometry args={[0.05, 0.06, 0.52]} />
            {mat("#B85C38", 0.7)}
          </mesh>
        </group>
      );
    case "checkout":
      return (
        <group>
          <mesh position={[0, 0.46, 0]} castShadow={shadows}>
            <boxGeometry args={[1.35, 0.92, 0.75]} />
            {mat("#173C30", 0.8)}
          </mesh>
          <mesh position={[0.2, 0.94, 0]}>
            <boxGeometry args={[0.72, 0.04, 0.44]} />
            {mat("#2A3531", 0.85)}
          </mesh>
        </group>
      );
    case "lectern":
      return (
        <mesh position={[0, 0.56, 0]} castShadow={shadows}>
          <boxGeometry args={[0.62, 1.12, 0.48]} />
          {mat("#7F5A3D", 0.82)}
        </mesh>
      );
    case "bookshelf":
      return (
        <group>
          <mesh position={[0, 1.0, 0]} castShadow={shadows}>
            <boxGeometry args={[0.45, 2.0, 1.25]} />
            {mat("#7F5A3D", 0.85)}
          </mesh>
          {[0.55, 1.05, 1.55].map((y) => (
            <mesh key={y} position={[0.18, y, 0]}>
              <boxGeometry args={[0.14, 0.26, 1.0]} />
              {mat(y === 1.05 ? "#B85C38" : "#173C30", 0.8)}
            </mesh>
          ))}
        </group>
      );
    case "book":
      return (
        <mesh position={[0, 0.04, 0]} castShadow={shadows}>
          <boxGeometry args={[0.26, 0.07, 0.34]} />
          {mat("#173C30", 0.75)}
        </mesh>
      );
    case "laptop":
      return (
        <group>
          <mesh position={[0, 0.015, 0]} castShadow={shadows}>
            <boxGeometry args={[0.38, 0.025, 0.26]} />
            {mat("#9EA7A3", 0.35, 0.4)}
          </mesh>
          <mesh position={[0, 0.14, -0.12]} rotation={[-0.22, 0, 0]}>
            <boxGeometry args={[0.38, 0.25, 0.02]} />
            {mat("#2A3531", 0.4, 0.3)}
          </mesh>
          <mesh position={[0, 0.14, -0.105]} rotation={[-0.22, 0, 0]}>
            <boxGeometry args={[0.34, 0.21, 0.008]} />
            <meshBasicMaterial color="#DCE7DB" toneMapped={false} />
          </mesh>
        </group>
      );
    case "desk":
      return (
        <group>
          <mesh position={[0, 0.74, 0]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[2.1, 0.07, 1.15]} />
            {mat("#A7774F", 0.72)}
          </mesh>
          {[-0.85, 0.85].map((x) => (
            <mesh key={x} position={[x, 0.37, 0]} castShadow={shadows}>
              <boxGeometry args={[0.08, 0.74, 0.95]} />
              {mat("#2A3531", 0.8)}
            </mesh>
          ))}
        </group>
      );
      case "plant":
        return (
          <group>
            <mesh position={[0, 0.22, 0]} castShadow={shadows}>
              <cylinderGeometry args={[0.22, 0.16, 0.44, 10]} />
              {mat("#B85C38", 0.85)}
            </mesh>
            <mesh position={[0, 0.78, 0]} castShadow={shadows}>
              <icosahedronGeometry args={[0.36, 1]} />
              {mat("#2F5D4A", 0.82)}
            </mesh>
          </group>
        );
      case "monitor":
        return (
          <group>
            <mesh position={[0, 0.28, 0]} castShadow={shadows}>
              <boxGeometry args={[0.68, 0.46, 0.08]} />
              {mat("#24312D", 0.45, 0.2)}
            </mesh>
            <mesh position={[0, 0.28, 0.046]}>
              <boxGeometry args={[0.58, 0.36, 0.01]} />
              <meshBasicMaterial color="#102B23" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.3, 0.055]}>
              <boxGeometry args={[0.46, 0.035, 0.01]} />
              <meshBasicMaterial color="#7FCB9C" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.04, 0.08, 0.14, 8]} />
              {mat("#8F9894", 0.4, 0.4)}
            </mesh>
          </group>
        );
      case "bed":
        return (
          <group>
            <mesh position={[0, 0.36, 0]} castShadow={shadows} receiveShadow={shadows}>
              <boxGeometry args={[1.15, 0.24, 1.95]} />
              {mat("#F7F2E9", 0.75)}
            </mesh>
            <mesh position={[0, 0.54, -0.68]} castShadow={shadows}>
              <boxGeometry args={[0.82, 0.16, 0.36]} />
              {mat("#DCE7DB", 0.82)}
            </mesh>
            <mesh position={[0, 0.15, 0]} castShadow={shadows}>
              <boxGeometry args={[1.05, 0.24, 1.85]} />
              {mat("#2C3B36", 0.6, 0.25)}
            </mesh>
          </group>
        );
      case "chart":
        return (
          <group>
            <mesh position={[0, 0.04, 0]} castShadow={shadows}>
              <boxGeometry args={[0.3, 0.06, 0.38]} />
              {mat("#173C30", 0.7)}
            </mesh>
            <mesh position={[0, 0.08, 0]}>
              <boxGeometry args={[0.24, 0.02, 0.3]} />
              {mat("#F7F2E9", 0.85)}
            </mesh>
          </group>
        );
      case "medicine":
        return (
          <group>
            <mesh position={[0, 0.42, 0]} castShadow={shadows}>
              <boxGeometry args={[0.76, 0.84, 0.36]} />
              {mat("#ECE6DA", 0.6)}
            </mesh>
            <mesh position={[0, 0.44, 0.19]}>
              <boxGeometry args={[0.1, 0.3, 0.02]} />
              <meshBasicMaterial color="#2F5D4A" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.44, 0.19]}>
              <boxGeometry args={[0.3, 0.1, 0.02]} />
              <meshBasicMaterial color="#2F5D4A" toneMapped={false} />
            </mesh>
          </group>
        );
      case "prescription":
        return (
          <mesh position={[0, 0.02, 0]} castShadow={shadows}>
            <boxGeometry args={[0.26, 0.03, 0.18]} />
            {mat("#F4D4C6", 0.78)}
          </mesh>
        );
    default:
      return (
        <mesh position={[0, 0.15, 0]} castShadow={shadows}>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          {mat("#D7B56D")}
        </mesh>
      );
  }
}

function SpotlightTracker({ obj, motion }: { obj: SimulatorObject; motion: boolean }) {
  const lightRef = useRef<PointLight>(null);
  useFrame((_, delta) => {
    if (!lightRef.current) return;
    const gx = obj.at[0];
    const gy = obj.at[1] + obj.height + 0.95;
    const gz = obj.at[2] + 0.4;
    if (!motion) {
      lightRef.current.position.set(gx, gy, gz);
      return;
    }
    const step = Math.min(delta, 0.1);
    lightRef.current.position.x = MathUtils.damp(lightRef.current.position.x, gx, 6, step);
    lightRef.current.position.y = MathUtils.damp(lightRef.current.position.y, gy, 6, step);
    lightRef.current.position.z = MathUtils.damp(lightRef.current.position.z, gz, 6, step);
  });
  return (
    <pointLight
      ref={lightRef}
      position={[obj.at[0], obj.at[1] + obj.height + 0.95, obj.at[2] + 0.4]}
      intensity={1.5}
      distance={5}
      color="#FFE3A1"
    />
  );
}

const _pos = new Vector3();
const _target = new Vector3();
const _goalPos = new Vector3();
const _goalTarget = new Vector3();
const _offset = new Vector3();

function SimulatorCameraRig({
  mode,
  targetObj,
  characterPos,
  characterRotY,
  orbit,
  reducedMotion,
}: {
  mode: SimulatorCameraMode;
  targetObj: SimulatorObject | undefined;
  characterPos: Vec3;
  characterRotY: number;
  orbit: RefObject<{ yaw: number; pitch: number; zoom: number }>;
  reducedMotion: boolean;
}) {
  const started = useRef(false);
  const easedOrbit = useRef({ yaw: 0, pitch: 0, zoom: 1 });

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const t = state.clock.elapsedTime;
    const step = Math.min(delta, 0.1);

    let goal: { position: Vec3; target: Vec3 };
    if (mode === "tutor") {
      goal = tutorViewpoint(characterPos, characterRotY);
    } else if (mode === "cinema" && !reducedMotion) {
      // Smooth cinema crane arc sweeping effortlessly across the entire German interior
      const sweep = Math.sin(t * 0.24) * 0.62;
      const dist = 6.4 + Math.cos(t * 0.19) * 0.65;
      goal = {
        position: [
          Math.sin(sweep + 0.55) * dist,
          3.15 + Math.sin(t * 0.31) * 0.55,
          Math.cos(sweep + 0.55) * dist,
        ],
        target: [-0.25, 1.05, -0.65],
      };
    } else {
      goal = objectViewpoint(targetObj);
    }

    easedOrbit.current.yaw = reducedMotion
      ? orbit.current.yaw
      : MathUtils.damp(easedOrbit.current.yaw, orbit.current.yaw, 6, step);
    easedOrbit.current.pitch = reducedMotion
      ? orbit.current.pitch
      : MathUtils.damp(easedOrbit.current.pitch, orbit.current.pitch, 6, step);
    easedOrbit.current.zoom = reducedMotion
      ? orbit.current.zoom
      : MathUtils.damp(easedOrbit.current.zoom, orbit.current.zoom, 6, step);

    _goalTarget.set(...goal.target);
    _offset.set(
      goal.position[0] - goal.target[0],
      goal.position[1] - goal.target[1],
      goal.position[2] - goal.target[2],
    );
    const cosY = Math.cos(easedOrbit.current.yaw);
    const sinY = Math.sin(easedOrbit.current.yaw);
    const rx = _offset.x * cosY - _offset.z * sinY;
    const rz = _offset.x * sinY + _offset.z * cosY;
    const ry = Math.max(0.65, _offset.y + easedOrbit.current.pitch * 3.5);
    _offset.set(rx, ry, rz).multiplyScalar(easedOrbit.current.zoom);
    _goalPos.copy(_goalTarget).add(_offset);

    if (!started.current || reducedMotion) {
      _pos.copy(_goalPos);
      _target.copy(_goalTarget);
      started.current = true;
    } else {
      _pos.lerp(_goalPos, 1 - Math.exp(-3.0 * step));
      _target.lerp(_goalTarget, 1 - Math.exp(-3.4 * step));
    }
    camera.position.copy(_pos);
    camera.lookAt(_target);
  });
  return null;
}

const _anchor = new Vector3();

function PropLabelTracker({
  objects,
  selectedKey,
  hoveredKey,
  elements,
}: {
  objects: readonly SimulatorObject[];
  selectedKey: string | null;
  hoveredKey: string | null;
  elements: RefObject<(HTMLDivElement | null)[]>;
}) {
  useFrame((state) => {
    const { width, height } = state.size;
    objects.forEach((obj, idx) => {
      const el = elements.current[idx];
      if (!el) return;
      _anchor.set(obj.at[0], obj.at[1] + obj.height + 0.18, obj.at[2]).project(state.camera);
      const x = ((_anchor.x + 1) / 2) * width;
      const y = ((1 - _anchor.y) / 2) * height;
      const emphasized = obj.key === selectedKey || obj.key === hoveredKey;
      const inFrame = _anchor.z < 1 && x > 28 && x < width - 28 && y > 44 && y < height - 48;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = inFrame ? (emphasized ? "1" : "0.78") : "0";
      el.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
