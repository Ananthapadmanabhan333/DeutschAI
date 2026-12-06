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
import { archPalette } from "./palette";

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

/** Meadow with a road down the middle, below the town (`road={0}` for none). */
export function Ground({ radius = 40, road = 12 }: { radius?: number; road?: number }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial color={archPalette.ground} roughness={1} />
      </mesh>
      {road > 0 && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]} receiveShadow>
          <planeGeometry args={[road, 1.9]} />
          <meshStandardMaterial color={archPalette.road} roughness={1} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Sky light plus one sun. "day" is soft and high; "evening" is low, warm and dimmer, so the
 * lit windows carry the scene. Only the high quality level casts shadows.
 */
export function TownLights({
  mood = "day",
  shadows = false,
  sun,
}: {
  mood?: "day" | "evening";
  shadows?: boolean;
  /** Where the sun shines from, if not the mood's default. */
  sun?: Vec3;
}) {
  const evening = mood === "evening";
  return (
    <>
      <hemisphereLight
        args={[
          evening ? "#F6E2C2" : "#FFFFFF",
          evening ? "#56705F" : "#B7C4B9",
          evening ? 1.25 : 1.6,
        ]}
      />
      <directionalLight
        position={sun ?? (evening ? [-12, 5, 6] : [8, 14, 10])}
        intensity={evening ? 1.7 : 2.2}
        color={evening ? "#F2B880" : "#FFF6E6"}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0005}
      />
    </>
  );
}
