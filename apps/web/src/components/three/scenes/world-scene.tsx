"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  CheckIcon,
  ClapperboardIcon,
  CompassIcon,
  LockIcon,
  MapPinIcon,
  MoonIcon,
  RotateCcwIcon,
  SunIcon,
  SunriseIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";

import { startSoundscape, stopSoundscape } from "@/lib/soundscape";
import { cn } from "@/lib/utils";

import {
  CompletionCrown,
  GoldenFireflies,
  JourneyTrain,
  PathParticles,
  ShootingStar,
  SoaringBirds,
  SunCorona,
  TwilightStars,
  WaypointBeacon,
} from "../architecture/ambient-fx";
import { AlpineMistLayer, VolumetricSunbeams, type SunbeamSpec } from "../architecture/cinematic-fx";
import {
  buildDistrict,
  buildMapPaths,
  districtSites,
  HILL_HEIGHT,
  HILL_SITE,
  pathPoints,
  type MapLevel,
} from "../architecture/districts";
import type { Built, Vec3 } from "../architecture/geometry";
import { Ground, Hill, Range, Sky, Structure, TownLights } from "../architecture/kit";
import { sceneMoods, type SceneMood } from "../architecture/palette";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The learning map (animation stage 5+): five districts from the A1 village to the C1
 * university, joined by a path and animated regional train. Supports interactive drag-to-orbit,
 * scroll-wheel zoom, time-of-day atmosphere switching, celebratory sparks over completed
 * districts, and smooth camera gliding to the chosen district.
 *
 * A working scene (`decorative={false}`): the district list beside it does everything the map
 * does, so the map is hidden from screen readers.
 */

import type { DistrictHotspot } from "@/lib/world";

export interface MapDistrict {
  level: MapLevel;
  article: string;
  noun: string;
  english: string;
  state: "done" | "open" | "locked";
  hotspots?: readonly DistrictHotspot[];
}

export interface WorldSceneProps {
  districts: MapDistrict[];
  /** The chosen district, or "all" for the whole map. */
  view: MapLevel | "all";
  onSelect: (level: MapLevel) => void;
}

const SUN: Vec3 = [14, 9, 18];
/** Where the camera stands from each district: over open ground, not over a neighbour. */
const OFFSETS: Record<MapLevel, Vec3> = {
  A1: [-9, 9.5, 12.5],
  A2: [4, 9.5, 13],
  B1: [3, 9.5, 14],
  B2: [11, 11.5, 13],
  C1: [-4, 9, 13.5],
};

const MOOD_LIST: { id: SceneMood; icon: typeof SunIcon; label: string }[] = [
  { id: "evening", icon: SunriseIcon, label: "Abendrot" },
  { id: "night", icon: MoonIcon, label: "Nacht" },
  { id: "dawn", icon: SunIcon, label: "Morgen" },
];

const WORLD_TOUR_LEVELS: readonly MapLevel[] = ["A1", "A2", "B1", "B2", "C1"];

const WORLD_SUNBEAMS: SunbeamSpec[] = [
  {
    position: [HILL_SITE[0] - 2.5, HILL_HEIGHT + 9, HILL_SITE[2] + 1.5],
    rotation: [0.18, 0, -0.4],
    radiusTop: 2.2,
    radiusBottom: 6.8,
    length: 22,
    opacity: 0.1,
  },
];

/** Where the camera stands and looks for a district, or for the whole map. */
export function viewpoint(view: MapLevel | "all"): { position: Vec3; target: Vec3 } {
  // High enough to see over every roof; no clouds here, they would sit in the way.
  if (view === "all") return { position: [-22, 36, 34], target: [2, 0, -7] };
  const [x, y, z] = districtSites[view].centre;
  const [dx, dy, dz] = OFFSETS[view];
  return { position: [x + dx, y + dy, z + dz], target: [x, y + 1.4, z] };
}

/** Vertical field of view: about 60° across, kept between 40° and 64°. */
export function mapFieldOfView(aspect: number): number {
  const across = MathUtils.degToRad(60);
  const vertical = MathUtils.radToDeg(2 * Math.atan(Math.tan(across / 2) / aspect));
  return MathUtils.clamp(vertical, 40, 64);
}

export default function WorldScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  districts,
  view,
  onSelect,
}: SceneProps & WorldSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const hotspotElements = useRef<(HTMLDivElement | null)[]>([]);
  const orbitRef = useRef({ yaw: 0, pitch: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 });
  const [mood, setMood] = useState<SceneMood>("evening");
  const [orbitedView, setOrbitedView] = useState<string | null>(null);
  const [touring, setTouring] = useState(false);
  const [ambienceOn, setAmbienceOn] = useState(false);
  const orbited = orbitedView === view;

  useEffect(() => {
    return () => {
      stopSoundscape();
    };
  }, []);

  // Guided CEFR flythrough tour gliding from A1 Village to C1 University
  useEffect(() => {
    if (!touring || reducedMotion) return;
    let idx = view === "all" ? 0 : Math.max(0, WORLD_TOUR_LEVELS.indexOf(view));
    const timer = window.setInterval(() => {
      idx = (idx + 1) % WORLD_TOUR_LEVELS.length;
      const nextLevel = WORLD_TOUR_LEVELS[idx];
      if (nextLevel) onSelect(nextLevel);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [touring, reducedMotion, view, onSelect]);

  const toggleTour = () => {
    setTouring((prev) => {
      const next = !prev;
      if (next && view === "all") {
        onSelect("A1");
      }
      return next;
    });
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

  const activeDistrict = view === "all" ? null : districts.find((d) => d.level === view) ?? null;
  const activeHotspots = useMemo(
    () =>
      activeDistrict && activeDistrict.hotspots
        ? activeDistrict.hotspots.map((spot) => {
            const c = districtSites[activeDistrict.level].centre;
            return {
              ...spot,
              worldPos: [
                c[0] + spot.offset[0],
                c[1] + spot.offset[1],
                c[2] + spot.offset[2],
              ] as Vec3,
            };
          })
        : [],
    [activeDistrict],
  );

  // Reset user orbit offset whenever the learner selects a new district or toggles overview.
  useEffect(() => {
    orbitRef.current.yaw = 0;
    orbitRef.current.pitch = 0;
    orbitRef.current.zoom = 1;
  }, [view]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest("button,[data-map-pill]")) return;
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
      orbitRef.current.yaw = MathUtils.clamp(orbitRef.current.yaw + dx * 0.006, -1.65, 1.65);
      orbitRef.current.pitch = MathUtils.clamp(orbitRef.current.pitch + dy * 0.004, -0.35, 0.45);
      setOrbitedView(view);
    };
    const onUp = () => {
      orbitRef.current.dragging = false;
    };
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 1) return;
      event.preventDefault();
      orbitRef.current.zoom = MathUtils.clamp(
        orbitRef.current.zoom + event.deltaY * 0.0008,
        0.65,
        1.45,
      );
      setOrbitedView(view);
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
  }, [view]);

  const resetOrbit = () => {
    orbitRef.current.yaw = 0;
    orbitRef.current.pitch = 0;
    orbitRef.current.zoom = 1;
    setOrbitedView(null);
  };

  const start = viewpoint("all").position;
  const motion = !reducedMotion;

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.05}
        camera={{ position: start, fov: 50, near: 0.1, far: 240 }}
        onReady={onReady}
        onError={onError}
      >
        <Landscape quality={quality} mood={mood} motion={motion} />
        <PathParticles
          points={pathPoints}
          count={quality === "low" ? 16 : 30}
          motion={motion}
        />
        <JourneyTrain points={pathPoints} motion={motion} />
        <GoldenFireflies
          count={Math.round((quality === "low" ? 14 : 30) * sceneMoods[mood].fireflyBoost)}
          center={[2, 2.8, -6]}
          spread={[38, 4.2, 34]}
          size={0.11}
          seed={211}
          motion={motion}
        />
        {districts.map((district) => (
          <group key={district.level}>
            <DistrictModel
              district={district}
              quality={quality}
              mood={mood}
              onSelect={onSelect}
            />
            {district.state === "done" && (
              <CompletionCrown
                position={districtSites[district.level].centre}
                radius={district.level === "C1" ? 4.2 : 5.4}
                motion={motion}
              />
            )}
          </group>
        ))}
        {view !== "all" && (
          <WaypointBeacon
            position={districtSites[view].centre}
            radius={view === "C1" ? 5 : 6.4}
            motion={motion}
          />
        )}
        {activeHotspots.map((spot) => (
          <mesh key={spot.id} position={spot.worldPos}>
            <octahedronGeometry args={[0.32, 0]} />
            <meshBasicMaterial color="#FFE49E" toneMapped={false} />
          </mesh>
        ))}
        <CameraRig view={view} orbit={orbitRef} reducedMotion={reducedMotion} />
        <LabelTracker districts={districts} elements={labelElements} />
        <HotspotTracker hotspots={activeHotspots} elements={hotspotElements} motion={motion} />
      </SceneCanvas>

      {/* Subtle cinema lens vignette framing */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 60%, rgba(7, 18, 14, 0.36) 100%)",
        }}
        aria-hidden
      />

      {/* District labels synced to 3D markers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {districts.map((district, index) => {
          const chosen = view === district.level;
          return (
            <div
              key={district.level}
              ref={(element) => {
                labelElements.current[index] = element;
              }}
              className="absolute top-0 left-0 opacity-0 transition-opacity duration-300"
            >
              <div
                data-map-pill
                // Pointer only: the district list beside the map is the keyboard route.
                tabIndex={-1}
                onClick={() => onSelect(district.level)}
                className={cn(
                  "pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm shadow-raised backdrop-blur-md transition-all hover:scale-105",
                  chosen
                    ? "border-stamp bg-stamp text-stamp-foreground"
                    : "border-white/15 bg-sidebar/85 text-sidebar-foreground hover:bg-sidebar",
                  district.state === "locked" &&
                    !chosen &&
                    "border-white/10 bg-sidebar/60 text-sidebar-muted-foreground",
                )}
              >
                <span className="font-heading font-semibold">{district.level}</span>
                <span lang="de" className="max-sm:hidden">
                  {district.article} {district.noun}
                </span>
                {district.state === "locked" && <LockIcon className="size-3.5" />}
                {district.state === "done" && <CheckIcon className="size-3.5" />}
              </div>
            </div>
          );
        })}

        {/* Interactive 3D learning location hotspots when focused on a district */}
        {activeHotspots.map((spot, index) => (
          <div
            key={spot.id}
            ref={(el) => {
              hotspotElements.current[index] = el;
            }}
            className="absolute top-0 left-0 opacity-0 transition-opacity duration-200"
          >
            <Link
              href={spot.href}
              data-map-pill
              tabIndex={-1}
              className="pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-full border border-stamp/70 bg-sidebar/90 px-2.5 py-1 text-xs font-medium text-sidebar-foreground shadow-raised backdrop-blur-md transition-transform hover:scale-105 hover:bg-sidebar"
            >
              <MapPinIcon className="size-3 text-stamp" />
              <span lang="de">{spot.nameDe}</span>
            </Link>
          </div>
        ))}
      </div>

      {/* Atmosphere switcher & interactive orbit HUD */}
      <div
        className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-1.5 sm:inset-x-3 sm:bottom-3 sm:gap-2"
        aria-hidden
      >
        <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/15 bg-sidebar/75 p-0.5 shadow-raised backdrop-blur-md sm:gap-1 sm:p-1">
          {MOOD_LIST.map(({ id, icon: Icon, label }) => {
            const activeMood = mood === id;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={() => setMood(id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5",
                  activeMood
                    ? "bg-stamp text-stamp-foreground shadow-sm"
                    : "text-sidebar-foreground/80 hover:bg-white/10 hover:text-sidebar-foreground",
                )}
              >
                <Icon className="size-3" />
                <span className="max-sm:hidden">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          {motion && (
            <button
              type="button"
              tabIndex={-1}
              onClick={toggleTour}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:gap-1.5 sm:px-3",
                touring
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
              )}
            >
              <ClapperboardIcon className="size-3" />
              <span>{touring ? "Stop" : "Tour"}</span>
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={toggleAmbience}
            title={ambienceOn ? "Mute alpine ambience" : "Play alpine dusk ambience"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:px-2.5",
              ambienceOn
                ? "border-stamp bg-stamp text-stamp-foreground"
                : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
            )}
          >
            {ambienceOn ? <Volume2Icon className="size-3" /> : <VolumeXIcon className="size-3" />}
          </button>
          {orbited ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={resetOrbit}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-sidebar/82 px-2.5 py-1.5 text-[11px] font-medium text-sidebar-foreground shadow-raised backdrop-blur-md hover:bg-sidebar sm:gap-1.5 sm:px-3"
            >
              <RotateCcwIcon className="size-3" />
              <span className="max-sm:hidden">Reset</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-sidebar/65 px-3 py-1.5 text-[11px] text-sidebar-foreground/85 backdrop-blur-md max-md:hidden">
              <CompassIcon className="size-3 text-stamp" />
              Drag to orbit · Scroll to zoom
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Landscape({
  quality,
  mood,
  motion,
}: {
  quality: Quality;
  mood: SceneMood;
  motion: boolean;
}) {
  const { shadows, detail } = qualitySettings[quality];
  const cfg = sceneMoods[mood];
  return (
    <>
      <fog attach="fog" args={[cfg.fog, 42, 138]} />
      <Sky radius={125} sun={SUN} colors={cfg.sky} />
      <SunCorona
        direction={SUN}
        distance={92}
        coreColor={cfg.sunCore}
        haloColor={cfg.sunColor}
        radius={mood === "night" ? 3.2 : 4.8}
        motion={motion}
      />
      <TownLights mood={mood} sun={SUN} shadows={shadows} />
      {quality !== "low" && (
        <>
          <AlpineMistLayer
            position={[2, 0.75, -8]}
            size={[92, 68]}
            color={mood === "night" ? "#264B40" : "#EFE0C6"}
            opacity={mood === "night" ? 0.16 : 0.22}
            motion={motion}
          />
          <VolumetricSunbeams
            beams={WORLD_SUNBEAMS}
            color={mood === "night" ? "#B8D6F0" : "#FFE0A8"}
            motion={motion}
          />
        </>
      )}
      <Range near={64} far={82} count={detail < 0.5 ? 12 : 18} />
      <Ground radius={92} road={0} mood={mood} />
      <Paths />
      <Hill
        position={HILL_SITE}
        height={HILL_HEIGHT}
        top={5.6}
        radius={10}
        trees={Math.round(12 * detail)}
      />
      {mood !== "night" && (
        <SoaringBirds
          count={detail < 0.5 ? 4 : 7}
          center={[HILL_SITE[0], HILL_HEIGHT + 9.5, HILL_SITE[2]]}
          radius={12}
          seed={523}
          motion={motion}
        />
      )}
      <TwilightStars
        count={detail < 0.5 ? 28 : 56}
        radius={105}
        opacity={cfg.starOpacity}
        motion={motion}
      />
      <ShootingStar
        radius={86}
        period={mood === "night" ? 7 : 12}
        visible={mood !== "dawn"}
        motion={motion}
      />
    </>
  );
}

function Paths() {
  const built = useMemo(() => buildMapPaths(), []);
  useDispose(built);
  return <Structure built={built} />;
}

function useDispose(built: Built) {
  useEffect(
    () => () => {
      built.body.dispose();
      built.glow?.dispose();
    },
    [built],
  );
}

function DistrictModel({
  district,
  quality,
  mood,
  onSelect,
}: {
  district: MapDistrict;
  quality: Quality;
  mood: SceneMood;
  onSelect: (level: MapLevel) => void;
}) {
  const locked = district.state === "locked";
  const detail = qualitySettings[quality].detail;
  const litShare = mood === "night" ? 0.82 : mood === "dawn" ? 0.16 : 0.38;
  const built = useMemo(
    () => buildDistrict({ level: district.level, detail, litShare, locked }),
    [district.level, detail, litShare, locked],
  );
  useDispose(built);
  const site = districtSites[district.level];
  const pointer = (cursor: string) => (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    (event.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", cursor);
  };
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        onSelect(district.level);
      }}
      onPointerOver={pointer("pointer")}
      onPointerOut={pointer("")}
    >
      <Structure
        built={built}
        position={site.centre}
        rotationY={site.rotationY}
        shadows={qualitySettings[quality].shadows}
      />
    </group>
  );
}

const pose = {
  position: new Vector3(),
  target: new Vector3(),
  goalPosition: new Vector3(),
  goalTarget: new Vector3(),
  offset: new Vector3(),
};

/**
 * Glides the camera to the chosen view, blends interactive drag-orbit and zoom smoothly,
 * and asks for frames until it settles. Under reduced motion it cuts directly.
 */
function CameraRig({
  view,
  orbit,
  reducedMotion,
}: {
  view: MapLevel | "all";
  orbit: RefObject<{ yaw: number; pitch: number; zoom: number }>;
  reducedMotion: boolean;
}) {
  const started = useRef(false);
  const easedOrbit = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [view, invalidate]);

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const goal = viewpoint(view);
    const step = Math.min(delta, 0.1);

    easedOrbit.current.yaw = reducedMotion
      ? orbit.current.yaw
      : MathUtils.damp(easedOrbit.current.yaw, orbit.current.yaw, 6, step);
    easedOrbit.current.pitch = reducedMotion
      ? orbit.current.pitch
      : MathUtils.damp(easedOrbit.current.pitch, orbit.current.pitch, 6, step);
    easedOrbit.current.zoom = reducedMotion
      ? orbit.current.zoom
      : MathUtils.damp(easedOrbit.current.zoom, orbit.current.zoom, 6, step);

    pose.goalTarget.set(...goal.target);
    pose.offset.set(
      goal.position[0] - goal.target[0],
      goal.position[1] - goal.target[1],
      goal.position[2] - goal.target[2],
    );
    const cosY = Math.cos(easedOrbit.current.yaw);
    const sinY = Math.sin(easedOrbit.current.yaw);
    const rx = pose.offset.x * cosY - pose.offset.z * sinY;
    const rz = pose.offset.x * sinY + pose.offset.z * cosY;
    const ry = Math.max(4.5, pose.offset.y + easedOrbit.current.pitch * 18);
    pose.offset.set(rx, ry, rz).multiplyScalar(easedOrbit.current.zoom);
    pose.goalPosition.copy(pose.goalTarget).add(pose.offset);

    if (!started.current) {
      const all = viewpoint("all");
      pose.position.set(...all.position);
      pose.target.set(...all.target);
      started.current = true;
    }
    if (reducedMotion) {
      pose.position.copy(pose.goalPosition);
      pose.target.copy(pose.goalTarget);
    } else {
      pose.position.lerp(pose.goalPosition, 1 - Math.exp(-2.6 * step));
      pose.target.lerp(pose.goalTarget, 1 - Math.exp(-3.0 * step));
    }
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);

    const fov = mapFieldOfView(state.size.width / Math.max(state.size.height, 1));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const moving =
      pose.position.distanceToSquared(pose.goalPosition) > 1e-4 ||
      pose.target.distanceToSquared(pose.goalTarget) > 1e-4;
    if (moving) state.invalidate();
  });
  return null;
}

const anchor = new Vector3();

/** Keeps each label over its district; hidden when off frame or behind the camera. */
function LabelTracker({
  districts,
  elements,
}: {
  districts: MapDistrict[];
  elements: RefObject<(HTMLDivElement | null)[]>;
}) {
  useFrame((state) => {
    const { width, height } = state.size;
    districts.forEach((district, index) => {
      const element = elements.current[index];
      if (!element) return;
      anchor.set(...districtSites[district.level].label).project(state.camera);
      const x = ((anchor.x + 1) / 2) * width;
      const y = ((1 - anchor.y) / 2) * height;
      const inFrame = anchor.z < 1 && x > 24 && x < width - 24 && y > 40 && y < height - 48;
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
      // Hidden, not just transparent, so a label out of frame can't be clicked.
      element.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}

const spotAnchor = new Vector3();

/** Tracks interactive learning location hotspot pins inside the active district. */
function HotspotTracker({
  hotspots,
  elements,
  motion,
}: {
  hotspots: { id: string; worldPos: Vec3 }[];
  elements: RefObject<(HTMLDivElement | null)[]>;
  motion: boolean;
}) {
  useFrame((state) => {
    const { width, height } = state.size;
    const t = motion ? state.clock.elapsedTime : 0;
    hotspots.forEach((spot, index) => {
      const el = elements.current[index];
      if (!el) return;
      const bob = motion ? Math.sin(t * 1.8 + index * 2.1) * 0.16 : 0;
      spotAnchor
        .set(spot.worldPos[0], spot.worldPos[1] + 0.55 + bob, spot.worldPos[2])
        .project(state.camera);
      const x = ((spotAnchor.x + 1) / 2) * width;
      const y = ((1 - spotAnchor.y) / 2) * height;
      const inFrame = spotAnchor.z < 1 && x > 32 && x < width - 32 && y > 44 && y < height - 52;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = inFrame ? "1" : "0";
      el.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
