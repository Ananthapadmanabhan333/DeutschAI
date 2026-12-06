"use client";

import { useEffect, useMemo } from "react";

import {
  buildChurch,
  buildHouse,
  buildPlacements,
  buildStation,
  buildTree,
  layoutTown,
  type Built,
  type ChurchOptions,
  type HouseOptions,
  type StationOptions,
  type TownOptions,
  type TreeOptions,
} from "./geometry";
import { archPalette } from "./palette";

type Vec3 = [number, number, number];

interface Placed {
  position?: Vec3;
  rotationY?: number;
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
  shadows = false,
}: Placed & { built: Built }) {
  return (
    <group position={position} rotation-y={rotationY}>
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

/** A whole street, church and trees as two draw calls. */
export function Town({ position, rotationY, shadows, ...options }: Placed & TownOptions) {
  const built = useBuilt(buildTown, options);
  return <Structure built={built} position={position} rotationY={rotationY} shadows={shadows} />;
}

/** Meadow with a road down the middle, below the town. */
export function Ground({ radius = 40, road = 12 }: { radius?: number; road?: number }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial color={archPalette.ground} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]} receiveShadow>
        <planeGeometry args={[road, 1.9]} />
        <meshStandardMaterial color={archPalette.road} roughness={1} />
      </mesh>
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
}: {
  mood?: "day" | "evening";
  shadows?: boolean;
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
        position={evening ? [-12, 5, 6] : [8, 14, 10]}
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
