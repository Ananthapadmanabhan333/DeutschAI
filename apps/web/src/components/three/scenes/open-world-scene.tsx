"use client";

import { useFrame } from "@react-three/fiber";
import {
  ArrowUpIcon,
  CarFrontIcon,
  CloudRainIcon,
  CompassIcon,
  DoorOpenIcon,
  FootprintsIcon,
  MapIcon,
  MessagesSquareIcon,
  MoonIcon,
  SnowflakeIcon,
  SunIcon,
  SunriseIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";

import {
  WORLD_BUILDINGS,
  WORLD_DISTRICTS,
  WORLD_HALF_EXTENT,
  WORLD_NPCS,
  districtAtPoint,
  type AvatarCustomization,
  type DistrictId,
  type WeatherMode,
  type WorldBuilding,
  type WorldNpc,
  type WorldQualityMode,
} from "@/lib/open-world";
import type { CharacterMood, SimulatorId } from "@/lib/simulators";
import { startSoundscape, stopSoundscape } from "@/lib/soundscape";
import { cn } from "@/lib/utils";

import { CelebrationBurst3D } from "../architecture/cinematic-fx";
import type { SceneMood } from "../architecture/palette";
import { CinemaPostProcessing } from "../cinema-postprocessing";
import { CityWorld } from "../open-world/city-world";
import { CameraManager, GameEngine } from "@/lib/universe/game-engine";
import {
  PlayerAvatar3D,
  type MobileControlInput,
  type PlayerTransformState,
} from "../open-world/player-avatar";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * DeutschAI Open-World 3D Scene:
 * Third-person explorable 8-district German city with spring-damped follow camera, mouse/touch
 * orbit, scroll zoom, proximity NPC & interior portal detector, rotating GTA-inspired SVG
 * radar minimap, mobile virtual thumb joystick + action buttons, day/night & weather cycle,
 * and 3D celebration bursts.
 */

export interface OpenWorldSceneProps {
  initialPosition: [number, number];
  avatar: AvatarCustomization;
  qualityMode: WorldQualityMode;
  activeNpcId: string | null;
  activeNpcMood: CharacterMood;
  missionBeaconAt: [number, number] | null;
  teleportTarget: { x: number; z: number; id: number } | null;
  controlsLocked: boolean;
  celebrationTick: number;
  /** When embedded inside UniversePlayground (Home `/`), offset HUD safely clear of top & bottom nav bars. */
  embeddedInUniverse?: boolean;
  onDistrictChange: (districtId: DistrictId) => void;
  onPositionSave: (x: number, z: number) => void;
  onInteractNpc: (npc: WorldNpc) => void;
  onEnterInterior: (interiorId: SimulatorId, buildingId: string) => void;
  onOpenMap: () => void;
}

type NearbyTarget =
  | { kind: "npc"; npc: WorldNpc; distance: number }
  | { kind: "door"; building: WorldBuilding; interiorId: SimulatorId; distance: number }
  | null;

const MOOD_BTNS: { id: SceneMood; icon: typeof SunIcon; label: string }[] = [
  { id: "evening", icon: SunriseIcon, label: "Dusk" },
  { id: "night", icon: MoonIcon, label: "Night" },
  { id: "dawn", icon: SunIcon, label: "Dawn" },
];

const WEATHER_BTNS: { id: WeatherMode; icon: typeof SunIcon; label: string }[] = [
  { id: "clear", icon: SunIcon, label: "Clear" },
  { id: "rain", icon: CloudRainIcon, label: "Rain" },
  { id: "snow", icon: SnowflakeIcon, label: "Snow" },
];

function effectiveQuality(deviceQuality: Quality, mode: WorldQualityMode): Quality {
  if (mode === "performance") return "low";
  if (mode === "high") return "high";
  return deviceQuality === "low" ? "low" : "medium";
}

export default function OpenWorldScene({
  quality: deviceQuality,
  active,
  reducedMotion,
  onReady,
  onError,
  initialPosition,
  avatar,
  qualityMode,
  activeNpcId,
  activeNpcMood,
  missionBeaconAt,
  teleportTarget,
  controlsLocked,
  celebrationTick,
  embeddedInUniverse = false,
  onDistrictChange,
  onPositionSave,
  onInteractNpc,
  onEnterInterior,
  onOpenMap,
}: SceneProps & OpenWorldSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const npcLabelEls = useRef<(HTMLDivElement | null)[]>([]);
  const portalLabelEls = useRef<(HTMLDivElement | null)[]>([]);

  const playerRef = useRef<PlayerTransformState>({
    x: initialPosition[0],
    y: 0,
    z: initialPosition[1],
    vy: 0,
    heading: Math.PI,
    speed: 0,
    grounded: true,
    driving: false,
  });
  const cameraYawRef = useRef(0);
  const cameraPitchRef = useRef(0.32);
  const cameraDistRef = useRef(8.6);
  const dragRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });
  const mobileInputRef = useRef<MobileControlInput>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpRequested: false,
  });
  const teleportRef = useRef<[number, number] | null>(null);
  const lastTeleportIdRef = useRef<number>(-1);

  const [mood, setMood] = useState<SceneMood>("evening");
  const [weather, setWeather] = useState<WeatherMode>("clear");
  const [ambienceOn, setAmbienceOn] = useState(false);
  const [driving, setDriving] = useState(false);
  const [introActive, setIntroActive] = useState(() => !reducedMotion && !GameEngine.hasSeenIntro());
  const introElapsedRef = useRef(0);
  const [nearby, setNearby] = useState<NearbyTarget>(null);
  const [radarState, setRadarState] = useState({
    x: initialPosition[0],
    z: initialPosition[1],
    heading: Math.PI,
    speedKmh: 0,
    districtId: districtAtPoint(initialPosition[0], initialPosition[1]).id as DistrictId,
  });

  const quality = effectiveQuality(deviceQuality, qualityMode);
  const settings = qualitySettings[quality];
  const motion = !reducedMotion;

  const portalBuildings = WORLD_BUILDINGS.filter((b) => Boolean(b.doorAt && b.interiorId));
  const activeNpc = activeNpcId ? WORLD_NPCS.find((n) => n.id === activeNpcId) ?? null : null;

  // Apply fast-travel teleport requests cleanly
  useEffect(() => {
    if (teleportTarget && teleportTarget.id !== lastTeleportIdRef.current) {
      lastTeleportIdRef.current = teleportTarget.id;
      teleportRef.current = [teleportTarget.x, teleportTarget.z];
    }
  }, [teleportTarget]);

  // Cleanly stop European ambient soundscape on unmount
  useEffect(() => {
    return () => {
      stopSoundscape();
    };
  }, []);

  // Mouse / touch camera orbit & scroll zoom on canvas
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest("button,[data-hud-control]")) return;
      if (dragRef.current.active) return;
      dragRef.current.active = true;
      dragRef.current.pointerId = e.pointerId;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      cameraYawRef.current -= dx * 0.0075;
      cameraPitchRef.current = MathUtils.clamp(cameraPitchRef.current + dy * 0.005, 0.14, 0.78);
    };
    const onUp = (e: PointerEvent) => {
      if (dragRef.current.pointerId !== e.pointerId) return;
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      cameraDistRef.current = MathUtils.clamp(cameraDistRef.current + e.deltaY * 0.008, 4.5, 16);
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
  }, []);

  // Keyboard `E` to interact with nearby NPC / enter building portal, `M` for city map
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (controlsLocked) return;
      if (
        introActive &&
        (e.code === "Space" ||
          e.code === "Enter" ||
          e.code === "KeyW" ||
          e.code === "KeyA" ||
          e.code === "KeyS" ||
          e.code === "KeyD" ||
          e.code.startsWith("Arrow"))
      ) {
        GameEngine.markIntroSeen();
        setIntroActive(false);
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          return;
        }
      }
      if (e.code === "KeyE") {
        if (nearby?.kind === "npc") {
          setDriving(false);
          onInteractNpc(nearby.npc);
        } else if (nearby?.kind === "door") {
          setDriving(false);
          onEnterInterior(nearby.interiorId, nearby.building.id);
        }
      } else if (e.code === "KeyF") {
        setDriving((d) => !d);
      } else if (e.code === "KeyM") {
        onOpenMap();
      } else if (e.code === "KeyC") {
        // Recenter camera smoothly behind player
        cameraYawRef.current = playerRef.current.heading + Math.PI;
        cameraPitchRef.current = 0.32;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controlsLocked, introActive, nearby, onInteractNpc, onEnterInterior, onOpenMap]);

  const triggerNearbyInteraction = () => {
    if (nearby?.kind === "npc") {
      onInteractNpc(nearby.npc);
    } else if (nearby?.kind === "door") {
      onEnterInterior(nearby.interiorId, nearby.building.id);
    }
  };

  const toggleAmbience = () => {
    setAmbienceOn((prev) => {
      if (prev) {
        stopSoundscape();
        return false;
      }
      return startSoundscape("town");
    });
  };

  const currentDistrict =
    WORLD_DISTRICTS.find((d) => d.id === radarState.districtId) ?? WORLD_DISTRICTS[0]!;

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.06}
        camera={{ position: [initialPosition[0], 4.5, initialPosition[1] + 9], fov: 50, near: 0.1, far: 260 }}
        onReady={onReady}
        onError={onError}
      >
        <CityWorld
          mood={mood}
          weather={weather}
          detail={settings.detail}
          shadows={settings.shadows}
          motion={motion}
          activeNpcId={activeNpcId}
          activeNpcMood={activeNpcMood}
          missionBeaconAt={missionBeaconAt}
          playerRef={playerRef}
          onSelectNpc={(id) => {
            const found = WORLD_NPCS.find((n) => n.id === id);
            if (found) onInteractNpc(found);
          }}
          onEnterInterior={(interiorId) => {
            const b = WORLD_BUILDINGS.find((x) => x.interiorId === interiorId);
            if (b && b.interiorId) onEnterInterior(b.interiorId, b.id);
          }}
        />

        <PlayerAvatar3D
          avatar={avatar}
          playerRef={playerRef}
          cameraYawRef={cameraYawRef}
          mobileInputRef={mobileInputRef}
          teleportRef={teleportRef}
          controlsLocked={controlsLocked}
          talking={Boolean(activeNpcId)}
          driving={driving}
          motion={motion}
          shadows={settings.shadows}
        />

        <CelebrationBurst3D
          origin={[radarState.x, 1.8, radarState.z]}
          trigger={celebrationTick}
          motion={motion}
        />

        <ThirdPersonCameraRig
          playerRef={playerRef}
          cameraYawRef={cameraYawRef}
          cameraPitchRef={cameraPitchRef}
          cameraDistRef={cameraDistRef}
          dragRef={dragRef}
          driving={driving}
          focusNpc={activeNpc}
          reducedMotion={reducedMotion}
          introActive={introActive}
          introElapsedRef={introElapsedRef}
          onIntroComplete={() => {
            GameEngine.markIntroSeen();
            setIntroActive(false);
          }}
        />

        {quality === "high" && !reducedMotion && <CinemaPostProcessing bloom vignette />}

        <WorldTelemetryTracker
          playerRef={playerRef}
          portalBuildings={portalBuildings}
          npcLabelEls={npcLabelEls}
          portalLabelEls={portalLabelEls}
          onTelemetry={(nextX, nextZ, heading, speedKmh, distId, nextNearby) => {
            setRadarState({ x: nextX, z: nextZ, heading, speedKmh, districtId: distId });
            setNearby(nextNearby);
          }}
          onDistrictChange={onDistrictChange}
          onPositionSave={onPositionSave}
        />
      </SceneCanvas>

      {/* Brief Emerald-Gold Aerial-to-Street Intro Overlay (safely clear of nav bars; skips on any input) */}
      {introActive && (
        <div
          onClick={() => {
            GameEngine.markIntroSeen();
            setIntroActive(false);
          }}
          className={cn(
            "pointer-events-auto absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#071611]/70 via-transparent to-[#071611]/85 px-4 sm:px-8",
            embeddedInUniverse ? "pt-16 pb-20 md:pt-18 md:pb-20" : "py-5 sm:py-8",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#5EEAD4] uppercase">
                DeutschAI · German Open World
              </p>
              <p className="mt-1 font-heading text-2xl font-semibold text-[#F5F7F2] sm:text-4xl">
                Willkommen in Berlin
              </p>
              <p className="mt-0.5 text-xs text-[#EAC36F]">
                8 German Districts · 10 AI Residents · 6 CEFR Academy Buildings
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                GameEngine.markIntroSeen();
                setIntroActive(false);
              }}
              className="pointer-events-auto min-h-10 shrink-0 cursor-pointer rounded-full border border-[#34D399]/55 bg-[#0A1C16]/90 px-4 text-xs font-semibold text-[#F5F7F2] backdrop-blur-md transition-colors hover:bg-[#10B981]/30"
            >
              Skip Intro
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-[0.14em] text-[#A5C4B8] uppercase">
            <span>Descending to Altstadt &amp; Zentrum…</span>
            <span className="hidden sm:inline">WASD Move · F Drive · E Talk · C Recenter</span>
          </div>
        </div>
      )}

      {/* Subtle cinema lens vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 62%, rgba(7, 18, 14, 0.38) 100%)",
        }}
        aria-hidden
      />

      {/* 3D-projected floating NPC & Interior Entrance Badges */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {WORLD_NPCS.map((npc, idx) => (
          <div
            key={npc.id}
            ref={(el) => {
              npcLabelEls.current[idx] = el;
            }}
            className="absolute top-0 left-0 opacity-0 transition-opacity duration-150"
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onInteractNpc(npc)}
              className="pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-sidebar/88 px-2.5 py-1 text-[11px] whitespace-nowrap text-sidebar-foreground shadow-raised backdrop-blur-md hover:border-stamp"
            >
              <span className="font-heading font-semibold text-stamp">{npc.level}</span>
              <span className="font-semibold">{npc.name}</span>
              <span lang="de" className="text-sidebar-muted-foreground max-sm:hidden">
                · {npc.roleDe}
              </span>
            </button>
          </div>
        ))}

        {portalBuildings.map((b, idx) => (
          <div
            key={b.id}
            ref={(el) => {
              portalLabelEls.current[idx] = el;
            }}
            className="absolute top-0 left-0 opacity-0 transition-opacity duration-150"
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={() => b.interiorId && onEnterInterior(b.interiorId, b.id)}
              className="pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1 rounded-full border border-stamp bg-stamp px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-stamp-foreground shadow-raised"
            >
              <DoorOpenIcon className="size-3" />
              <span lang="de">{b.nameDe}</span>
            </button>
          </div>
        ))}
      </div>

      {/* TOP HUD: Current District Banner (left) + Atmosphere / Weather / Sound (right) — safely below top nav */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-3 flex items-start justify-between gap-2 sm:inset-x-4",
          embeddedInUniverse ? "top-15 sm:top-16" : "top-2.5 sm:top-3.5",
        )}
        aria-hidden
      >
        <div className="rounded-2xl border border-[#34D399]/30 bg-[#0A1C16]/88 px-3 py-1.5 text-[#F5F7F2] shadow-raised backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: currentDistrict.accentColor }}
            />
            <span lang="de" className="font-heading text-xs font-semibold sm:text-sm">
              {currentDistrict.nameDe}
            </span>
            <span className="rounded-full bg-[#EAC36F]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#EAC36F]">
              {currentDistrict.level}
            </span>
          </div>
          <p className="text-[10px] text-[#A5C4B8] max-sm:hidden">
            {currentDistrict.nameEn} · {currentDistrict.inspiration}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center justify-end gap-1.5">
          {/* Compact Single-Tap Time & Weather Cycle on Mobile; Full Selector on Desktop */}
          <button
            type="button"
            tabIndex={-1}
            title="Cycle time of day"
            onClick={() => {
              const order: SceneMood[] = ["evening", "night", "dawn"];
              setMood(order[(order.indexOf(mood) + 1) % order.length]!);
            }}
            className="grid size-10 cursor-pointer place-items-center rounded-full border border-[#34D399]/30 bg-[#0A1C16]/88 text-[#EAC36F] backdrop-blur-md sm:hidden"
          >
            {mood === "night" ? (
              <MoonIcon className="size-4" />
            ) : mood === "dawn" ? (
              <SunIcon className="size-4" />
            ) : (
              <SunriseIcon className="size-4" />
            )}
          </button>
          <button
            type="button"
            tabIndex={-1}
            title="Cycle weather"
            onClick={() => {
              const order: WeatherMode[] = ["clear", "rain", "snow"];
              setWeather(order[(order.indexOf(weather) + 1) % order.length]!);
            }}
            className="grid size-10 cursor-pointer place-items-center rounded-full border border-[#34D399]/30 bg-[#0A1C16]/88 text-[#5EEAD4] backdrop-blur-md sm:hidden"
          >
            {weather === "rain" ? (
              <CloudRainIcon className="size-4" />
            ) : weather === "snow" ? (
              <SnowflakeIcon className="size-4" />
            ) : (
              <SunIcon className="size-4" />
            )}
          </button>

          {/* Desktop Day/Night cycle */}
          <div className="hidden items-center gap-0.5 rounded-full border border-[#34D399]/25 bg-[#0A1C16]/88 p-1 backdrop-blur-md sm:flex">
            {MOOD_BTNS.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                title={label}
                onClick={() => setMood(id)}
                className={cn(
                  "inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors",
                  mood === id
                    ? "bg-[#EAC36F] text-[#0A1C16]"
                    : "text-[#A5C4B8] hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>

          {/* Desktop Weather cycle */}
          <div className="hidden items-center gap-0.5 rounded-full border border-[#34D399]/25 bg-[#0A1C16]/88 p-1 backdrop-blur-md sm:flex">
            {WEATHER_BTNS.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                title={label}
                onClick={() => setWeather(id)}
                className={cn(
                  "inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors",
                  weather === id
                    ? "bg-[#10B981] text-[#071712]"
                    : "text-[#A5C4B8] hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={toggleAmbience}
            title={ambienceOn ? "Mute city ambience" : "Play German city ambience"}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-full border backdrop-blur-md transition-colors sm:size-9",
              ambienceOn
                ? "border-[#EAC36F] bg-[#EAC36F] text-[#0A1C16]"
                : "border-[#34D399]/30 bg-[#0A1C16]/88 text-[#D8F3E8] hover:border-[#34D399]",
            )}
          >
            {ambienceOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
          </button>
        </div>
      </div>

      {/* CENTER-BOTTOM PROXIMITY INTERACTION PROMPT ("Press E or Tap") — always above joystick & bottom nav */}
      {nearby && !controlsLocked && (
        <div
          className={cn(
            "pointer-events-auto absolute left-1/2 z-10 -translate-x-1/2",
            embeddedInUniverse ? "bottom-[204px] md:bottom-[84px]" : "bottom-28 sm:bottom-6",
          )}
        >
          <button
            type="button"
            onClick={triggerNearbyInteraction}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#EAC36F] bg-[#0A1C16]/94 px-4 text-xs font-semibold text-[#F5F7F2] shadow-raised backdrop-blur-md transition-transform hover:scale-105 sm:text-sm"
          >
            <span className="grid size-6 place-items-center rounded-full bg-[#EAC36F] font-heading text-xs font-bold text-[#0A1C16]">
              E
            </span>
            {nearby.kind === "npc" ? (
              <>
                <MessagesSquareIcon className="size-4 text-[#5EEAD4]" aria-hidden />
                <span>
                  Talk to <strong>{nearby.npc.name}</strong>{" "}
                  <span lang="de" className="text-[#A5C4B8] max-sm:hidden">
                    ({nearby.npc.roleDe})
                  </span>
                </span>
              </>
            ) : (
              <>
                <DoorOpenIcon className="size-4 text-[#EAC36F]" aria-hidden />
                <span>
                  Enter <strong lang="de">{nearby.building.nameDe}</strong>
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {/* BOTTOM-LEFT: Circular Radar Minimap (desktop) + Responsive Mobile Virtual Joystick (safely above bottom nav!) */}
      <div
        data-hud-control
        className={cn(
          "pointer-events-auto absolute left-3 z-10 flex items-end gap-2.5",
          embeddedInUniverse ? "bottom-[76px] md:bottom-[74px]" : "bottom-3",
        )}
      >
        <RadarMinimap
          playerX={radarState.x}
          playerZ={radarState.z}
          heading={radarState.heading}
          missionBeaconAt={missionBeaconAt}
          onClick={onOpenMap}
        />
        <MobileVirtualJoystick
          mobileInputRef={mobileInputRef}
          onFirstTouch={() => {
            if (introActive) {
              GameEngine.markIntroSeen();
              setIntroActive(false);
            }
          }}
        />
      </div>

      {/* BOTTOM-RIGHT: Drive/Walk Toggle + Recenter + Jump + Map + Clean Controls Hint (safely above bottom nav!) */}
      <div
        data-hud-control
        className={cn(
          "pointer-events-auto absolute right-3 z-10 flex flex-col items-end gap-2",
          embeddedInUniverse ? "bottom-[76px] md:bottom-[74px]" : "bottom-3",
        )}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Recenter camera behind character"
            title="Recenter Camera (C)"
            onClick={() => {
              cameraYawRef.current = playerRef.current.heading + Math.PI;
              cameraPitchRef.current = 0.32;
            }}
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-[#34D399]/30 bg-[#0A1C16]/88 text-[#5EEAD4] shadow-raised backdrop-blur-md hover:border-[#34D399] active:scale-95 sm:size-10"
          >
            <CompassIcon className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => setDriving((d) => !d)}
            title="Toggle Drive German Car / Walk (F)"
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-raised backdrop-blur-md transition-colors sm:min-h-10",
              driving
                ? "border-[#EAC36F] bg-[#EAC36F] text-[#0A1C16]"
                : "border-[#34D399]/35 bg-[#0A1C16]/90 text-[#F5F7F2] hover:border-[#EAC36F]",
            )}
          >
            {driving ? <CarFrontIcon className="size-4" /> : <FootprintsIcon className="size-4 text-[#5EEAD4]" />}
            <span>
              {driving ? `${radarState.speedKmh} km/h` : "Drive"}
            </span>
          </button>

          {/* Touch action buttons for mobile/tablet players */}
          <div className="flex items-center gap-1.5 lg:hidden">
            {!driving && (
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  mobileInputRef.current.jumpRequested = true;
                }}
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-[#34D399]/35 bg-[#0A1C16]/90 text-[#F5F7F2] shadow-raised backdrop-blur-md active:scale-95"
              >
                <ArrowUpIcon className="size-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="Open City Map"
              onClick={onOpenMap}
              className="grid size-11 cursor-pointer place-items-center rounded-full border border-[#EAC36F]/60 bg-[#0A1C16]/90 text-[#EAC36F] shadow-raised backdrop-blur-md active:scale-95"
            >
              <MapIcon className="size-4" />
            </button>
          </div>
        </div>

        <div className="hidden items-center gap-1.5 rounded-full border border-[#34D399]/25 bg-[#0A1C16]/84 px-3 py-1.5 text-[11px] text-[#D8F3E8] backdrop-blur-md lg:inline-flex">
          <CompassIcon className="size-3.5 text-[#EAC36F]" />
          <span>WASD Move · Drag Orbit · F Drive · E Talk · C Recenter</span>
        </div>
      </div>
    </div>
  );
}

/** Smooth spring-damped third-person follow camera with NPC conversation framing. */
const _camGoalPos = new Vector3();
const _camGoalLook = new Vector3();
const _camPos = new Vector3();
const _camLook = new Vector3();

function shortestYawDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function ThirdPersonCameraRig({
  playerRef,
  cameraYawRef,
  cameraPitchRef,
  cameraDistRef,
  dragRef,
  driving,
  focusNpc,
  reducedMotion,
  introActive,
  introElapsedRef,
  onIntroComplete,
}: {
  playerRef: RefObject<PlayerTransformState>;
  cameraYawRef: RefObject<number>;
  cameraPitchRef: RefObject<number>;
  cameraDistRef: RefObject<number>;
  dragRef: RefObject<{ active: boolean; lastX: number; lastY: number }>;
  driving: boolean;
  focusNpc: WorldNpc | null;
  reducedMotion: boolean;
  introActive: boolean;
  introElapsedRef: RefObject<number>;
  onIntroComplete: () => void;
}) {
  const initialized = useRef(false);

  useFrame((state, rawDelta) => {
    const camera = state.camera as PerspectiveCamera;
    const dt = Math.min(rawDelta, 0.08);
    const p = playerRef.current;

    // Brief aerial-to-street descent into third-person view (2.2s)
    if (introActive && !reducedMotion) {
      introElapsedRef.current += dt;
      const t = Math.min(1, introElapsedRef.current / 2.2);
      const sample = CameraManager.sampleIntroCurve(t, p.x, p.z);
      _camPos.set(sample.pos[0], sample.pos[1], sample.pos[2]);
      _camLook.set(sample.lookAt[0], sample.lookAt[1], sample.lookAt[2]);
      camera.position.copy(_camPos);
      camera.lookAt(_camLook);
      initialized.current = true;
      if (t >= 1) onIntroComplete();
      return;
    }

    // Gentle GTA-style auto-follow camera alignment behind player while walking or driving
    if (!focusNpc && !dragRef.current.active && p.speed > 1.2) {
      const behindYaw = p.heading + Math.PI;
      const followRate = driving ? 2.4 : 0.95;
      cameraYawRef.current += shortestYawDelta(cameraYawRef.current, behindYaw) * Math.min(1, dt * followRate);
    }

    // Optional Gamepad right-stick camera orbit
    if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
      const pad = navigator.getGamepads()[0];
      if (pad) {
        const rx = pad.axes[2] ?? 0;
        const ry = pad.axes[3] ?? 0;
        if (Math.abs(rx) > 0.2) cameraYawRef.current -= rx * dt * 2.2;
        if (Math.abs(ry) > 0.2) {
          cameraPitchRef.current = MathUtils.clamp(cameraPitchRef.current + ry * dt * 1.4, 0.14, 0.78);
        }
      }
    }

    if (focusNpc) {
      // Smooth over-the-shoulder dialogue framing between player and NPC
      const midX = (p.x + focusNpc.position[0]) * 0.5;
      const midZ = (p.z + focusNpc.position[1]) * 0.5;
      const dx = p.x - focusNpc.position[0];
      const dz = p.z - focusNpc.position[1];
      const len = Math.max(0.5, Math.hypot(dx, dz));
      const nx = dx / len;
      const nz = dz / len;
      _camGoalLook.set(midX, 1.35, midZ);
      _camGoalPos.set(midX + nx * 3.6 - nz * 2.1, 2.35, midZ + nz * 3.6 + nx * 2.1);
    } else {
      const yaw = cameraYawRef.current;
      const pitch = cameraPitchRef.current;
      const dist = cameraDistRef.current * (driving ? 1.32 : 1);
      const horiz = Math.cos(pitch) * dist;
      const vert = Math.sin(pitch) * dist;

      _camGoalLook.set(p.x, p.y + 1.45, p.z);
      _camGoalPos.set(
        p.x + Math.sin(yaw) * horiz,
        Math.max(1.3, p.y + 1.45 + vert),
        p.z + Math.cos(yaw) * horiz,
      );
    }

    if (!initialized.current || reducedMotion) {
      _camPos.copy(_camGoalPos);
      _camLook.copy(_camGoalLook);
      initialized.current = true;
    } else {
      _camPos.lerp(_camGoalPos, 1 - Math.exp(-7.5 * dt));
      _camLook.lerp(_camGoalLook, 1 - Math.exp(-9.0 * dt));
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
  });

  return null;
}

/** Projects NPC/portal labels into screen space & emits throttled proximity + radar telemetry. */
const _proj = new Vector3();

function WorldTelemetryTracker({
  playerRef,
  portalBuildings,
  npcLabelEls,
  portalLabelEls,
  onTelemetry,
  onDistrictChange,
  onPositionSave,
}: {
  playerRef: RefObject<PlayerTransformState>;
  portalBuildings: readonly WorldBuilding[];
  npcLabelEls: RefObject<(HTMLDivElement | null)[]>;
  portalLabelEls: RefObject<(HTMLDivElement | null)[]>;
  onTelemetry: (
    x: number,
    z: number,
    heading: number,
    speedKmh: number,
    districtId: DistrictId,
    nearby: NearbyTarget,
  ) => void;
  onDistrictChange: (districtId: DistrictId) => void;
  onPositionSave: (x: number, z: number) => void;
}) {
  const lastUiSync = useRef(0);
  const lastSaveSync = useRef(0);
  const lastDistrict = useRef<DistrictId | null>(null);

  useFrame((state) => {
    const p = playerRef.current;
    const { width, height } = state.size;
    const now = state.clock.elapsedTime;

    // Project nearby NPC labels
    WORLD_NPCS.forEach((npc, idx) => {
      const el = npcLabelEls.current[idx];
      if (!el) return;
      const dist = Math.hypot(p.x - npc.position[0], p.z - npc.position[1]);
      if (dist > 28) {
        el.style.opacity = "0";
        el.style.visibility = "hidden";
        return;
      }
      _proj.set(npc.position[0], 2.15, npc.position[1]).project(state.camera);
      const sx = ((_proj.x + 1) / 2) * width;
      const sy = ((1 - _proj.y) / 2) * height;
      const visible = _proj.z < 1 && sx > 24 && sx < width - 24 && sy > 48 && sy < height - 48;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      el.style.opacity = visible ? "1" : "0";
      el.style.visibility = visible ? "" : "hidden";
    });

    // Project nearby enterable building portal labels
    portalBuildings.forEach((b, idx) => {
      const el = portalLabelEls.current[idx];
      if (!el || !b.doorAt) return;
      const dist = Math.hypot(p.x - b.doorAt[0], p.z - b.doorAt[1]);
      if (dist > 24) {
        el.style.opacity = "0";
        el.style.visibility = "hidden";
        return;
      }
      _proj.set(b.doorAt[0], 2.1, b.doorAt[1]).project(state.camera);
      const sx = ((_proj.x + 1) / 2) * width;
      const sy = ((1 - _proj.y) / 2) * height;
      const visible = _proj.z < 1 && sx > 24 && sx < width - 24 && sy > 48 && sy < height - 48;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      el.style.opacity = visible ? "1" : "0";
      el.style.visibility = visible ? "" : "hidden";
    });

    // Throttled 8Hz HUD radar & proximity sensor sync
    if (now - lastUiSync.current >= 0.12) {
      lastUiSync.current = now;
      const district = districtAtPoint(p.x, p.z);
      if (district.id !== lastDistrict.current) {
        lastDistrict.current = district.id;
        onDistrictChange(district.id);
      }

      let closest: NearbyTarget = null;
      for (const npc of WORLD_NPCS) {
        const d = Math.hypot(p.x - npc.position[0], p.z - npc.position[1]);
        if (d < 4.5 && (!closest || d < closest.distance)) {
          closest = { kind: "npc", npc, distance: d };
        }
      }
      for (const b of portalBuildings) {
        if (!b.doorAt || !b.interiorId) continue;
        const d = Math.hypot(p.x - b.doorAt[0], p.z - b.doorAt[1]);
        if (d < 3.6 && (!closest || d < closest.distance)) {
          closest = { kind: "door", building: b, interiorId: b.interiorId, distance: d };
        }
      }

      onTelemetry(p.x, p.z, p.heading, Math.round(p.speed * 3.6), district.id, closest);
    }

    // Periodic save-state position sync (every 2.5s)
    if (now - lastSaveSync.current >= 2.5) {
      lastSaveSync.current = now;
      onPositionSave(Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10);
    }
  });

  return null;
}

/** GTA-inspired circular SVG Radar Minimap showing districts, portals, NPCs, GPS & heading. */
function RadarMinimap({
  playerX,
  playerZ,
  heading,
  missionBeaconAt,
  onClick,
}: {
  playerX: number;
  playerZ: number;
  heading: number;
  missionBeaconAt: [number, number] | null;
  onClick: () => void;
}) {
  const mapCoord = (v: number) => 50 + (v / WORLD_HALF_EXTENT) * 44;
  const px = mapCoord(playerX);
  const pz = mapCoord(playerZ);
  const deg = (heading * 180) / Math.PI;

  return (
    <button
      type="button"
      onClick={onClick}
      title="Open Full German City Map & Fast Travel (M)"
      className="group relative hidden size-28 cursor-pointer overflow-hidden rounded-full border-2 border-stamp/75 bg-[#0D211B]/92 shadow-raised backdrop-blur-md transition-transform hover:scale-105 sm:block"
    >
      <svg viewBox="0 0 100 100" className="size-full">
        {/* Boulevard road lines */}
        <line x1="50" y1="6" x2="50" y2="94" stroke="#365348" strokeWidth="3.2" />
        <line x1="6" y1="50" x2="94" y2="50" stroke="#365348" strokeWidth="3.2" />
        <rect
          x="35.5"
          y="35.5"
          width="29"
          height="29"
          fill="none"
          stroke="#2E4A40"
          strokeWidth="2"
        />

        {/* Building footprints */}
        {WORLD_BUILDINGS.map((b) => (
          <rect
            key={b.id}
            x={mapCoord(b.position[0] - b.size[0] / 2)}
            y={mapCoord(b.position[1] - b.size[2] / 2)}
            width={(b.size[0] / WORLD_HALF_EXTENT) * 44}
            height={(b.size[2] / WORLD_HALF_EXTENT) * 44}
            rx="1"
            fill={b.interiorId ? "#D7B56D" : "#49695E"}
            opacity={b.interiorId ? 0.9 : 0.65}
          />
        ))}

        {/* NPC markers */}
        {WORLD_NPCS.map((npc) => (
          <circle
            key={npc.id}
            cx={mapCoord(npc.position[0])}
            cy={mapCoord(npc.position[1])}
            r="1.9"
            fill="#88E0B4"
          />
        ))}

        {/* Active Mission GPS Route Line & Pulsing Beacon */}
        {missionBeaconAt && (
          <>
            <line
              x1={px}
              y1={pz}
              x2={mapCoord(missionBeaconAt[0])}
              y2={mapCoord(missionBeaconAt[1])}
              stroke="#FFE3A1"
              strokeWidth="1.4"
              strokeDasharray="2.5 2.5"
              opacity="0.85"
            />
            <circle
              cx={mapCoord(missionBeaconAt[0])}
              cy={mapCoord(missionBeaconAt[1])}
              r="4.2"
              fill="none"
              stroke="#FFE3A1"
              strokeWidth="1.8"
            />
          </>
        )}

        {/* Live player position & heading triangle */}
        <g transform={`translate(${px.toFixed(1)}, ${pz.toFixed(1)}) rotate(${(-deg + 180).toFixed(1)})`}>
          <polygon points="0,-4.5 3.2,3.5 0,1.8 -3.2,3.5" fill="#FFF7E6" />
        </g>
      </svg>
      <span className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-sidebar/90 px-1.5 text-[9px] font-bold text-stamp">
        N
      </span>
    </button>
  );
}

/** Touch-friendly translucent thumb joystick for mobile & tablet open-world navigation. */
function MobileVirtualJoystick({
  mobileInputRef,
  onFirstTouch,
}: {
  mobileInputRef: RefObject<MobileControlInput>;
  onFirstTouch?: () => void;
}) {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const pointerIdRef = useRef<number | null>(null);
  const maxRadius = 38;

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    mobileInputRef.current.moveX = dx / maxRadius;
    mobileInputRef.current.moveY = dy / maxRadius;
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    mobileInputRef.current.moveX = 0;
    mobileInputRef.current.moveY = 0;
  };

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Movement joystick"
      onPointerDown={(e) => {
        e.stopPropagation();
        onFirstTouch?.();
        pointerIdRef.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={reset}
      className="relative grid size-28 touch-none place-items-center rounded-full border-2 border-[#34D399]/45 bg-[#0A1C16]/78 shadow-raised backdrop-blur-md lg:hidden"
    >
      <span aria-hidden className="pointer-events-none absolute top-2 text-[9px] text-[#5EEAD4]/70">
        ▲
      </span>
      <span aria-hidden className="pointer-events-none absolute bottom-2 text-[9px] text-[#5EEAD4]/70">
        ▼
      </span>
      <span aria-hidden className="pointer-events-none absolute left-2 text-[9px] text-[#5EEAD4]/70">
        ◄
      </span>
      <span aria-hidden className="pointer-events-none absolute right-2 text-[9px] text-[#5EEAD4]/70">
        ►
      </span>
      <div className="size-11 rounded-full border border-[#34D399]/25" />
      <div
        className={cn(
          "absolute size-11 rounded-full border-2 border-[#EAC36F] bg-gradient-to-br from-[#10B981] to-[#059669] shadow-lg transition-transform duration-75",
          knob.active && "scale-105",
        )}
        style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
      />
    </div>
  );
}
