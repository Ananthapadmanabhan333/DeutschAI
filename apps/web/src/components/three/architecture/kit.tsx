"use client";

import { useEffect, useMemo } from "react";
import { BackSide } from "three";

import {
  buildCastle,
  buildChurch,
  buildHouse,
  buildPlacements,
  buildStation,
  buildTree,
  layoutTown,
  type Built,
  type CastleOptions,
  type ChurchOptions,
  type HouseOptions,
  type StationOptions,
  type TownOptions,
  type TreeOptions,
} from "./geometry";
import {
  buildClouds,
  buildHill,
  buildRange,
  buildSky,
  type CloudOptions,
  type HillOptions,
  type RangeOptions,
  type SkyOptions,
} from "./landscape";
import { archPalette, sceneMoods, type SceneMood } from "./palette";

type Vec3 = [number, number, number];

interface Placed {
  position?: Vec3;
  rotationY?: number;
  scale?: number;
  /** Cast and receive shadows (the high quality level only). */
  shadows?: boolean;
}

/**
 * Builds once per set of options and frees the GPU buffers when the options change or the
 * component unmounts. Fiber disposes what JSX creates, but these geometries are passed in
 * as props, so they are disposed here. `build` must be a module-level builder.
 */
function useBuilt<T>(build: (options: T) => Built, options: T): Built {
  const key = JSON.stringify(options);
  const built = useMemo(() => build(JSON.parse(key) as T), [build, key]);
  useEffect(
    () => () => {
      built.body.dispose();
      built.glow?.dispose();
    },
    [built],
  );
  return built;
}

const buildTown = (options: TownOptions) => buildPlacements(layoutTown(options));

/** Draws a built structure: lit surfaces, plus unlit light (windows, clocks) if it has any. */
export function Structure({
  built,
  position,
  rotationY = 0,
  scale = 1,
  shadows = false,
}: Placed & { built: Built }) {
  return (
    <group position={position} rotation-y={rotationY} scale={scale}>
      <mesh geometry={built.body} castShadow={shadows} receiveShadow={shadows}>
        <meshStandardMaterial vertexColors flatShading roughness={0.92} metalness={0} />
      </mesh>
      {built.glow && (
        <mesh geometry={built.glow}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export function House({ position, rotationY, shadows, ...options }: Placed & HouseOptions) {
  const built = useBuilt(buildHouse, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

export function Church({ position, rotationY, shadows, ...options }: Placed & ChurchOptions) {
  const built = useBuilt(buildChurch, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

export function Station({ position, rotationY, shadows, ...options }: Placed & StationOptions) {
  const built = useBuilt(buildStation, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

export function Tree({ position, rotationY, shadows, ...options }: Placed & TreeOptions) {
  const built = useBuilt(buildTree, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

/** A hilltop castle (Burg). Usually scaled up a little to read from the town below. */
export function Castle({
  position,
  rotationY,
  scale,
  shadows,
  ...options
}: Placed & CastleOptions) {
  const built = useBuilt(buildCastle, options);
  return (
    <Structure
      built={built}
      position={position}
      rotationY={rotationY}
      scale={scale}
      shadows={shadows}
    />
  );
}

/** A flat-topped hill with trees on its flanks: one draw call. */
export function Hill({ position, rotationY, shadows, ...options }: Placed & HillOptions) {
  const built = useBuilt(buildHill, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

/** Distant mountains all round: one draw call, softened by the scene's fog. */
export function Range(options: RangeOptions) {
  const built = useBuilt(buildRange, options);
  return <Structure built={built} />;
}

/** Faceted like everything else, with a warm glow so their undersides never go muddy. */
export function Clouds(options: CloudOptions) {
  const built = useBuilt(buildClouds, options);
  return (
    <mesh geometry={built.body}>
      <meshStandardMaterial
        vertexColors
        flatShading
        roughness={1}
        emissive="#B89474"
        emissiveIntensity={0.7}
      />
    </mesh>
  );
}

/** The sky dome: drawn from inside, unlit and unfogged, behind everything else. */
export function Sky(options: SkyOptions) {
  const built = useBuilt(buildSky, options);
  return (
    <mesh geometry={built.body} renderOrder={-1}>
      <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

/** A whole street, church and trees as two draw calls. */
export function Town({ position, rotationY, shadows, ...options }: Placed & TownOptions) {
  const built = useBuilt(buildTown, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

/** Meadow with a sculpted cobblestone road down the middle, below the town (`road={0}` for none). */
export function Ground({
  radius = 40,
  road = 12,
  mood = "evening",
}: {
  radius?: number;
  road?: number;
  mood?: "day" | SceneMood;
}) {
  const groundColor =
    mood === "night" ? "#3A5448" : mood === "dawn" ? "#C5D5C0" : archPalette.ground;
  const ringColor =
    mood === "night" ? "#2E463B" : mood === "dawn" ? "#B3C7AE" : archPalette.groundDark;
  const roadColor = mood === "night" ? "#5B6059" : archPalette.road;
  const curbColor = mood === "night" ? "#454A45" : archPalette.stone;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[radius, 56]} />
        <meshStandardMaterial color={groundColor} roughness={0.96} />
      </mesh>
      {/* Subtle architectural contour ring for visual depth across the valley */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]} receiveShadow>
        <ringGeometry args={[radius * 0.28, radius * 0.56, 56]} />
        <meshStandardMaterial color={ringColor} transparent opacity={0.28} roughness={1} />
      </mesh>
      {road > 0 && (
        <group>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]} receiveShadow>
            <planeGeometry args={[road, 2.15]} />
            <meshStandardMaterial color={curbColor} roughness={0.95} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.009, 0]} receiveShadow>
            <planeGeometry args={[road, 1.82]} />
            <meshStandardMaterial color={roadColor} roughness={0.92} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * 3-point architectural lighting: sky/ground hemisphere bounce, key sun/moon with optional
 * soft shadows, and a crisp counter-rim fill that separates rooftops from the twilight haze.
 */
export function TownLights({
  mood = "day",
  shadows = false,
  sun,
}: {
  mood?: "day" | SceneMood;
  shadows?: boolean;
  /** Where the sun shines from, if not the mood's default. */
  sun?: Vec3;
}) {
  if (mood === "day") {
    return (
      <>
        <hemisphereLight args={["#FFFFFF", "#B7C4B9", 1.6]} />
        <directionalLight
          position={sun ?? [8, 14, 10]}
          intensity={2.2}
          color="#FFF6E6"
          castShadow={shadows}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-10, 6, -12]} intensity={0.45} color="#C7DFD3" />
      </>
    );
  }
  const cfg = sceneMoods[mood];
  const sunPos = sun ?? ([-12, 5, 6] as Vec3);
  return (
    <>
      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />
      <directionalLight
        position={sunPos}
        intensity={cfg.sunIntensity}
        color={cfg.sunColor}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
      />
      {/* Counter-rim light carves sculptural architectural silhouettes */}
      <directionalLight
        position={[-sunPos[0] * 0.85, Math.max(6, sunPos[1] * 0.9), -sunPos[2] * 0.85]}
        intensity={cfg.rimIntensity}
        color={cfg.rimColor}
      />
    </>
  );
}
