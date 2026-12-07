"use client";

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera } from "three";

import type { RoomId } from "@/lib/vocab-rooms";
import { cn } from "@/lib/utils";

import { RoomDustMotes, SelectionHalo, WarmSteam } from "../architecture/ambient-fx";
import type { Built, Vec3 } from "../architecture/geometry";
import { Ground, Range, Sky, Structure, TownLights } from "../architecture/kit";
import { archPalette } from "../architecture/palette";
import { pieceCentre, roomLayouts } from "../architecture/room-layout";
import { buildRoomObject, buildRoomShell } from "../architecture/rooms";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The vocabulary rooms (animation stage 7): a kitchen, a restaurant and a city square, each
 * object a German noun from the dictionary. The page owns the choice: the chosen object glows
 * gold and carries its word, the camera glides to it (cuts under reduced motion), and
 * clicking an object chooses it. Only objects whose word is published are passed in.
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
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const label = (key: string | null) => objects.find((o) => o.key === key) ?? null;
  const shown = [label(chosen), hovered !== chosen ? label(hovered) : null];
  return (
    <div className="absolute inset-0">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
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
          reducedMotion={reducedMotion}
        />
        <LabelTracker room={room} keys={shown.map((o) => o?.key ?? null)} elements={labels} />
      </SceneCanvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {shown.map((object, index) => (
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
                  "-translate-x-1/2 -translate-y-full rounded-full px-3 py-1.5 text-sm whitespace-nowrap shadow-raised",
                  index === 0
                    ? "bg-stamp font-medium text-stamp-foreground"
                    : "bg-sidebar/85 text-sidebar-foreground",
                )}
              >
                {object.label}
              </div>
            )}
          </div>
        ))}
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
          <fog attach="fog" args={[archPalette.haze, 35, 110]} />
          <Sky radius={110} sun={[12, 10, 14]} />
          <TownLights mood="day" shadows={shadows} sun={[8, 12, 10]} />
          <Range near={70} far={90} count={detail < 0.5 ? 12 : 18} />
          <Ground radius={100} road={0} />
        </>
      ) : (
        <>
          <color attach="background" args={["#24302B"]} />
          <hemisphereLight args={["#FFF4E2", "#A89A82", 1.6]} />
          <directionalLight
            position={[4, 6, 5]}
            intensity={1.7}
            color="#FFF1DC"
            castShadow={shadows}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={5}
            shadow-camera-bottom={-5}
            shadow-bias={-0.0005}
          />
          <RoomDustMotes count={detail < 0.5 ? 12 : 24} motion={motion} />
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
        <SelectionHalo position={chosenSpot.at} radius={chosenSpot.radius} motion={motion} />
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
          ? 0.045 + Math.sin(state.clock.elapsedTime * 2.4) * 0.014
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
          roughness={0.85}
          metalness={0}
          emissive={GOLD}
          emissiveIntensity={lit === "chosen" ? 0.38 : lit === "hovered" ? 0.16 : 0}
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
};

/**
 * Glides the camera to the chosen object, or back over the whole room, damped, asking for
 * frames until it arrives (the canvas only renders on demand). Under reduced motion it cuts.
 */
function CameraRig({
  room,
  focus,
  reducedMotion,
}: {
  room: RoomId;
  focus: string | null;
  reducedMotion: boolean;
}) {
  const started = useRef(false);
  // Frames still to draw after the camera stops, so the labels (which may update before the
  // camera in a frame) catch up with where it ended.
  const settling = useRef(2);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    settling.current = 2;
    invalidate();
  }, [focus, invalidate]);
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const goal = roomViewpoint(room, focus);
    pose.goalPosition.set(...goal.position);
    pose.goalTarget.set(...goal.target);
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
      const step = Math.min(delta, 0.1);
      pose.position.lerp(pose.goalPosition, 1 - Math.exp(-2.6 * step));
      pose.target.lerp(pose.goalTarget, 1 - Math.exp(-3 * step));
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
      const inFrame = anchor.z < 1 && left > 24 && left < width - 24 && top > 36 && top < height;
      element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
    });
  });
  return null;
}
