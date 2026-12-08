"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { CompassIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera, type PointLight } from "three";

import type { RoomId } from "@/lib/vocab-rooms";
import { cn } from "@/lib/utils";

import {
  RoomDustMotes,
  SelectionHalo,
  SoaringBirds,
  SunCorona,
  WarmSteam,
} from "../architecture/ambient-fx";
import type { Built, Vec3 } from "../architecture/geometry";
import { Clouds, Ground, Range, Sky, Structure, TownLights } from "../architecture/kit";
import { archPalette } from "../architecture/palette";
import { pieceCentre, roomLayouts } from "../architecture/room-layout";
import { buildRoomObject, buildRoomShell } from "../architecture/rooms";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The vocabulary rooms (animation stage 7+): a kitchen, a restaurant and a city square, each
 * object a German noun from the dictionary. Supports smooth drag-to-orbit inspection,
 * scroll-wheel zoom, a dynamic spotlight over the active object, and gender-coded article
 * badges (`der` / `die` / `das`).
 *
 * A working scene (`decorative={false}`): the word list beside it does everything the room
 * does, so the room is hidden from screen readers.
 */

export interface RoomSceneObject {
  key: string;
  /** The word with its article, from the dictionary: "der Kühlschrank". */
  label: string;
}

export interface RoomSceneProps {
  room: RoomId;
  objects: RoomSceneObject[];
  chosen: string | null;
  /** Show the whole room rather than the chosen object. */
  overview: boolean;
  onSelect: (key: string) => void;
}

/** Where the camera stands and looks for an object, or for the whole room (`null`). */
export function roomViewpoint(room: RoomId, key: string | null): { position: Vec3; target: Vec3 } {
  const layout = roomLayouts[room];
  const spot = key ? layout.pieces[key] : undefined;
  if (!spot) return layout.overview;
  const target = pieceCentre(spot);
  // Come in along the overview's line of sight, so the camera stays on the room's open side.
  const { position: from, target: to } = layout.overview;
  const direction = new Vector3(from[0] - to[0], from[1] - to[1], from[2] - to[2]).normalize();
  const distance = MathUtils.clamp(1.3 + spot.radius * 2.4 + spot.height * 1.3, 1.3, 11);
  return {
    position: [
      target[0] + direction.x * distance,
      target[1] + direction.y * distance,
      target[2] + direction.z * distance,
    ],
    target,
  };
}

/** Vertical field of view: about 64° across, kept between 42° and 70°. */
export function roomFieldOfView(aspect: number): number {
  const across = MathUtils.degToRad(64);
  const vertical = MathUtils.radToDeg(2 * Math.atan(Math.tan(across / 2) / aspect));
  return MathUtils.clamp(vertical, 42, 70);
}

function articleBadgeStyle(label: string): string {
  if (label.startsWith("der ")) return "text-sky-200";
  if (label.startsWith("die ")) return "text-amber-200";
  if (label.startsWith("das ")) return "text-emerald-200";
  return "";
}

export default function RoomScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  room,
  objects,
  chosen,
  overview,
  onSelect,
}: SceneProps & RoomSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const orbitRef = useRef({ yaw: 0, pitch: 0, zoom: 1, dragging: false, lastX: 0, lastY: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const viewKey = `${room}:${chosen ?? ""}:${overview ? "1" : "0"}`;
  const [orbitedKey, setOrbitedKey] = useState<string | null>(null);
  const orbited = orbitedKey === viewKey;

  // Recenter smoothly whenever room, chosen object, or overview mode changes.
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
      orbitRef.current.yaw = MathUtils.clamp(orbitRef.current.yaw + dx * 0.006, -0.82, 0.82);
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

  const label = (key: string | null) => objects.find((o) => o.key === key) ?? null;
  const shown = [label(chosen), hovered !== chosen ? label(hovered) : null];

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.05}
        camera={{ position: roomLayouts[room].overview.position, fov: 50, near: 0.05, far: 200 }}
        onReady={onReady}
        onError={onError}
      >
        {/* A new room starts from its own overview. */}
        <RoomContent
          key={room}
          room={room}
          quality={quality}
          objects={objects}
          chosen={chosen}
          hovered={hovered}
          motion={!reducedMotion}
          onHover={setHovered}
          onSelect={onSelect}
        />
        <CameraRig
          key={`camera-${room}`}
          room={room}
          focus={overview ? null : chosen}
          orbit={orbitRef}
          reducedMotion={reducedMotion}
        />
        <LabelTracker room={room} keys={shown.map((o) => o?.key ?? null)} elements={labels} />
      </SceneCanvas>

      {/* Gender-tinted floating German noun labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {shown.map((object, index) => {
          const parts = object ? object.label.split(" ") : [];
          const hasArticle =
            parts.length > 1 && ["der", "die", "das"].includes(parts[0]!.toLowerCase());
          return (
            <div
              key={index}
              ref={(element) => {
                labels.current[index] = element;
              }}
              className="absolute top-0 left-0 opacity-0"
            >
              {object && (
                <div
                  lang="de"
                  className={cn(
                    "-translate-x-1/2 -translate-y-full rounded-full border px-2.5 py-1 text-xs whitespace-nowrap shadow-raised backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-sm",
                    index === 0
                      ? "border-stamp bg-stamp font-semibold text-stamp-foreground"
                      : "border-white/15 bg-sidebar/88 text-sidebar-foreground",
                  )}
                >
                  {hasArticle && index !== 0 ? (
                    <>
                      <span className={cn("font-semibold", articleBadgeStyle(object.label))}>
                        {parts[0]}
                      </span>{" "}
                      {parts.slice(1).join(" ")}
                    </>
                  ) : (
                    object.label
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle 3D orbit & gender key HUD */}
      <div
        className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2"
        aria-hidden
      >
        <div className="flex items-center gap-2 rounded-full border border-white/12 bg-sidebar/72 px-3 py-1 text-[11px] text-sidebar-foreground/85 backdrop-blur-md max-sm:hidden">
          <span className="font-semibold text-sky-300">der</span>
          <span className="opacity-40">·</span>
          <span className="font-semibold text-amber-300">die</span>
          <span className="opacity-40">·</span>
          <span className="font-semibold text-emerald-300">das</span>
        </div>

        <div className="pointer-events-auto">
          {orbited ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={resetOrbit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-sidebar/82 px-3 py-1.5 text-[11px] font-medium text-sidebar-foreground shadow-raised backdrop-blur-md hover:bg-sidebar"
            >
              <RotateCcwIcon className="size-3" />
              Reset angle
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-sidebar/65 px-3 py-1.5 text-[11px] text-sidebar-foreground/85 backdrop-blur-md max-sm:hidden">
              <CompassIcon className="size-3 text-stamp" />
              Drag to inspect · Scroll to zoom
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function RoomContent({
  room,
  quality,
  objects,
  chosen,
  hovered,
  motion,
  onHover,
  onSelect,
}: {
  room: RoomId;
  quality: Quality;
  objects: RoomSceneObject[];
  chosen: string | null;
  hovered: string | null;
  motion: boolean;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}) {
  const { shadows, detail } = qualitySettings[quality];
  const shell = useMemo(() => buildRoomShell(room, detail), [room, detail]);
  useDispose(shell);
  const chosenSpot = chosen ? roomLayouts[room].pieces[chosen] : undefined;
  return (
    <>
      {room === "city" ? (
        <>
          <fog attach="fog" args={[archPalette.haze, 36, 115]} />
          <Sky radius={110} sun={[12, 10, 14]} />
          <SunCorona direction={[12, 10, 14]} distance={78} radius={3.6} motion={motion} />
          <TownLights mood="day" shadows={shadows} sun={[8, 12, 10]} />
          <Range near={70} far={90} count={detail < 0.5 ? 12 : 18} />
          <Clouds count={detail < 0.5 ? 4 : 6} />
          <SoaringBirds count={detail < 0.5 ? 3 : 6} center={[1, 9.5, -4]} radius={10} motion={motion} />
          <Ground radius={100} road={0} />
        </>
      ) : (
        <>
          <color attach="background" args={["#1D2B26"]} />
          <hemisphereLight args={["#FFF4E2", "#9D907B", 1.55]} />
          <directionalLight
            position={[4, 6.2, 5.2]}
            intensity={1.75}
            color="#FFF1DC"
            castShadow={shadows}
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-5.5}
            shadow-camera-right={5.5}
            shadow-camera-top={5.5}
            shadow-camera-bottom={-5.5}
            shadow-bias={-0.0004}
          />
          {/* Subtle cool architectural rim light for crisp furniture contours */}
          <directionalLight position={[-4.5, 3.8, -3.5]} intensity={0.45} color="#A6C8B8" />
          <RoomDustMotes count={detail < 0.5 ? 12 : 26} motion={motion} />
          {room === "kitchen" && <WarmSteam origins={[[-2.55, 0.96, -0.3]]} motion={motion} />}
          {room === "restaurant" && (
            <WarmSteam
              origins={[
                [-1.8, 1.13, -2.15],
                [-1.25, 1.22, -2.15],
              ]}
              motion={motion}
            />
          )}
        </>
      )}
      <Structure built={shell} shadows={shadows} />
      {chosenSpot && (
        <>
          <SelectionHalo position={chosenSpot.at} radius={chosenSpot.radius} motion={motion} />
          <FocusSpotlight target={chosenSpot.at} height={chosenSpot.height} motion={motion} />
        </>
      )}
      {objects.map((object) => (
        <Piece
          key={object.key}
          room={room}
          objectKey={object.key}
          lit={object.key === chosen ? "chosen" : object.key === hovered ? "hovered" : null}
          motion={motion}
          shadows={shadows}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

/** Dynamic warm museum key-light that glides smoothly above whichever object is selected. */
function FocusSpotlight({
  target,
  height,
  motion,
}: {
  target: Vec3;
  height: number;
  motion: boolean;
}) {
  const lightRef = useRef<PointLight>(null);
  useFrame((_, delta) => {
    if (!lightRef.current) return;
    const gx = target[0];
    const gy = target[1] + height + 0.9;
    const gz = target[2] + 0.35;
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
      position={[target[0], target[1] + height + 0.9, target[2] + 0.35]}
      intensity={1.35}
      distance={4.5}
      color="#FFE2A3"
    />
  );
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

const GOLD = archPalette.light;

/** One object: its own mesh, so it can glow when chosen and take its own clicks. */
function Piece({
  room,
  objectKey,
  lit,
  motion,
  shadows,
  onHover,
  onSelect,
}: {
  room: RoomId;
  objectKey: string;
  lit: "chosen" | "hovered" | null;
  motion: boolean;
  shadows: boolean;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}) {
  const built = useMemo(() => buildRoomObject(room, objectKey), [room, objectKey]);
  useDispose(built);
  const spot = roomLayouts[room].pieces[objectKey]!;
  const groupRef = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [lit, invalidate]);
  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const baseY = spot.at[1];
    const isSmallProp = spot.radius < 0.35;
    const hoverLift =
      motion && isSmallProp
        ? lit === "chosen"
          ? 0.05 + Math.sin(state.clock.elapsedTime * 2.4) * 0.014
          : lit === "hovered"
            ? 0.032
            : 0
        : 0;
    const targetY = baseY + hoverLift;
    groupRef.current.position.y = motion
      ? MathUtils.damp(groupRef.current.position.y, targetY, 8, Math.min(delta, 0.1))
      : baseY;
  });
  const cursor = (event: ThreeEvent<PointerEvent>, value: string) =>
    (event.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", value);
  return (
    <group
      ref={groupRef}
      position={spot.at}
      rotation-y={spot.rotationY ?? 0}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(objectKey);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        cursor(event, "pointer");
        onHover(objectKey);
      }}
      onPointerOut={(event) => {
        cursor(event, "");
        onHover(null);
      }}
    >
      <mesh geometry={built.body} castShadow={shadows} receiveShadow={shadows}>
        <meshStandardMaterial
          vertexColors
          flatShading
          roughness={0.82}
          metalness={0.04}
          emissive={GOLD}
          emissiveIntensity={lit === "chosen" ? 0.42 : lit === "hovered" ? 0.18 : 0}
        />
      </mesh>
      {built.glow && (
        <mesh geometry={built.glow}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      )}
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
 * Glides the camera to the chosen object or whole room, seamlessly blending interactive
 * drag-orbit and zoom. Under reduced motion it cuts cleanly.
 */
function CameraRig({
  room,
  focus,
  orbit,
  reducedMotion,
}: {
  room: RoomId;
  focus: string | null;
  orbit: RefObject<{ yaw: number; pitch: number; zoom: number }>;
  reducedMotion: boolean;
}) {
  const started = useRef(false);
  const easedOrbit = useRef({ yaw: 0, pitch: 0, zoom: 1 });
  const settling = useRef(2);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    settling.current = 2;
    invalidate();
  }, [focus, invalidate]);

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const goal = roomViewpoint(room, focus);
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
    const ry = Math.max(0.55, pose.offset.y + easedOrbit.current.pitch * 3.5);
    pose.offset.set(rx, ry, rz).multiplyScalar(easedOrbit.current.zoom);
    pose.goalPosition.copy(pose.goalTarget).add(pose.offset);

    if (!started.current) {
      const all = roomViewpoint(room, null);
      pose.position.set(...all.position);
      pose.target.set(...all.target);
      started.current = true;
    }
    if (reducedMotion) {
      pose.position.copy(pose.goalPosition);
      pose.target.copy(pose.goalTarget);
    } else {
      pose.position.lerp(pose.goalPosition, 1 - Math.exp(-2.8 * step));
      pose.target.lerp(pose.goalTarget, 1 - Math.exp(-3.2 * step));
    }
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);

    const fov = roomFieldOfView(state.size.width / Math.max(state.size.height, 1));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const moving =
      pose.position.distanceToSquared(pose.goalPosition) > 1e-5 ||
      pose.target.distanceToSquared(pose.goalTarget) > 1e-5;
    if (moving) {
      settling.current = 2;
      state.invalidate();
    } else if (settling.current > 0) {
      settling.current -= 1;
      state.invalidate();
    }
  });
  return null;
}

const anchor = new Vector3();

/** Keeps each word label over its object; hidden when off frame or behind the camera. */
function LabelTracker({
  room,
  keys,
  elements,
}: {
  room: RoomId;
  keys: (string | null)[];
  elements: RefObject<(HTMLDivElement | null)[]>;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const signature = keys.join();
  useEffect(() => invalidate(), [signature, invalidate]);
  useFrame((state) => {
    const { width, height } = state.size;
    keys.forEach((key, index) => {
      const element = elements.current[index];
      if (!element) return;
      const spot = key ? roomLayouts[room].pieces[key] : undefined;
      if (!spot) {
        element.style.opacity = "0";
        return;
      }
      const [x, y, z] = spot.at;
      anchor.set(x, y + spot.height + 0.06, z).project(state.camera);
      const left = ((anchor.x + 1) / 2) * width;
      const top = ((1 - anchor.y) / 2) * height;
      const inFrame = anchor.z < 1 && left > 24 && left < width - 24 && top > 36 && top < height - 42;
      element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
    });
  });
  return null;
}
