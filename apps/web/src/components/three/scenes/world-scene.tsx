"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { CheckIcon, LockIcon } from "lucide-react";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { MathUtils, Vector3, type PerspectiveCamera } from "three";

import { cn } from "@/lib/utils";

import {
  GoldenFireflies,
  JourneyTrain,
  PathParticles,
  WaypointBeacon,
} from "../architecture/ambient-fx";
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
import { archPalette } from "../architecture/palette";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The learning map (animation stage 5): five districts from the A1 village to the C1
 * university, joined by a path. The page owns the selection; the camera glides to the chosen
 * district (cuts under reduced motion), a ring marks it, and clicking a district or its label
 * chooses it. Districts not yet open stand faded in the haze.
 *
 * A working scene (`decorative={false}`): the district list beside it does everything the map
 * does, so the map is hidden from screen readers.
 */

export interface MapDistrict {
  level: MapLevel;
  article: string;
  noun: string;
  english: string;
  state: "done" | "open" | "locked";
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
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const start = viewpoint("all").position;
  return (
    <div className="absolute inset-0">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        camera={{ position: start, fov: 50, near: 0.1, far: 220 }}
        onReady={onReady}
        onError={onError}
      >
        <Landscape quality={quality} />
        <PathParticles
          points={pathPoints}
          count={quality === "low" ? 16 : 28}
          motion={!reducedMotion}
        />
        <JourneyTrain points={pathPoints} motion={!reducedMotion} />
        <GoldenFireflies
          count={quality === "low" ? 14 : 30}
          center={[2, 2.8, -6]}
          spread={[38, 4.2, 34]}
          size={0.11}
          seed={211}
          motion={!reducedMotion}
        />
        {districts.map((district) => (
          <DistrictModel
            key={district.level}
            district={district}
            quality={quality}
            onSelect={onSelect}
          />
        ))}
        {view !== "all" && (
          <WaypointBeacon
            position={districtSites[view].centre}
            radius={view === "C1" ? 5 : 6.4}
            motion={!reducedMotion}
          />
        )}
        <CameraRig view={view} reducedMotion={reducedMotion} />
        <LabelTracker districts={districts} elements={labelElements} />
      </SceneCanvas>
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
                // Pointer only: the district list beside the map is the keyboard route.
                tabIndex={-1}
                onClick={() => onSelect(district.level)}
                className={cn(
                  "pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm shadow-raised transition-colors",
                  chosen
                    ? "bg-stamp text-stamp-foreground"
                    : "bg-sidebar/85 text-sidebar-foreground hover:bg-sidebar",
                  district.state === "locked" &&
                    !chosen &&
                    "bg-sidebar/60 text-sidebar-muted-foreground",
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
      </div>
    </div>
  );
}

function Landscape({ quality }: { quality: Quality }) {
  const { shadows, detail } = qualitySettings[quality];
  return (
    <>
      <fog attach="fog" args={[archPalette.haze, 40, 130]} />
      <Sky radius={120} sun={SUN} />
      <TownLights mood="evening" sun={SUN} shadows={shadows} />
      <Range near={64} far={82} count={detail < 0.5 ? 12 : 18} />
      <Ground radius={90} road={0} />
      <Paths />
      <Hill
        position={HILL_SITE}
        height={HILL_HEIGHT}
        top={5.6}
        radius={10}
        trees={Math.round(12 * detail)}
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
  onSelect,
}: {
  district: MapDistrict;
  quality: Quality;
  onSelect: (level: MapLevel) => void;
}) {
  const locked = district.state === "locked";
  const detail = qualitySettings[quality].detail;
  const built = useMemo(
    () => buildDistrict({ level: district.level, detail, locked }),
    [district.level, detail, locked],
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
};

/**
 * Glides the camera to the chosen view, damped, and keeps asking for frames until it
 * arrives (the canvas only renders on demand). Under reduced motion it cuts.
 */
function CameraRig({ view, reducedMotion }: { view: MapLevel | "all"; reducedMotion: boolean }) {
  const started = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [view, invalidate]);
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const goal = viewpoint(view);
    pose.goalPosition.set(...goal.position);
    pose.goalTarget.set(...goal.target);
    if (!started.current) {
      // First frame: start from the whole map, so the first glide shows where things are.
      const all = viewpoint("all");
      pose.position.set(...all.position);
      pose.target.set(...all.target);
      started.current = true;
    }
    if (reducedMotion) {
      pose.position.copy(pose.goalPosition);
      pose.target.copy(pose.goalTarget);
    } else {
      const step = Math.min(delta, 0.1);
      pose.position.lerp(pose.goalPosition, 1 - Math.exp(-2.4 * step));
      pose.target.lerp(pose.goalTarget, 1 - Math.exp(-2.8 * step));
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
      const inFrame = anchor.z < 1 && x > 24 && x < width - 24 && y > 40 && y < height - 8;
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
      // Hidden, not just transparent, so a label out of frame can't be clicked.
      element.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
