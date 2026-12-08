"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  Vector3,
  type Group,
  type PerspectiveCamera,
} from "three";

import {
  ChimneySmoke,
  GoldenFireflies,
  ShimmeringWater,
  ShootingStar,
  SoaringBirds,
  StreetLanterns,
  SunCorona,
  TwilightStars,
} from "../architecture/ambient-fx";
import { AlpineMistLayer } from "../architecture/cinematic-fx";
import {
  buildHouse,
  buildTree,
  gableRoof,
  onWall,
  Parts,
  slots,
  type Built,
  type Vec3,
} from "../architecture/geometry";
import { Range, Sky, Structure, TownLights } from "../architecture/kit";
import { archPalette, sceneMoods } from "../architecture/palette";
import { between, pick, seeded } from "../architecture/random";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * Procedural 3D architectural showcases for Auth (`cathedral`: Berliner Dom on the River
 * Spree) and Onboarding (`valley`: Monschau half-timbered river valley & stone arch bridge).
 * Replaces multi-megabyte static photographs with live, lightweight, zero-texture 3D scenes.
 */

export type ShowcaseVariant = "cathedral" | "valley";

export interface LandmarkShowcaseSceneProps {
  variant: ShowcaseVariant;
}

/** Procedural Berliner Dom: classical colonnade, twin bell turrets, ribbed copper-sage cupola. */
export function buildCathedral(): Built {
  const parts = new Parts();
  const stoneLight = "#E6DCC8";
  const stoneMid = "#CFC3AE";
  const stoneBase = "#9A9387";
  const copper = archPalette.spire;
  const copperDark = "#477363";
  const gold = archPalette.light;

  // Raised granite Spree embankment terrace + podium steps
  parts.box([16, 0.7, 7.6], stoneBase, [0, 0.35, -0.4]);
  parts.box([16.3, 0.14, 7.9], stoneMid, [0, 0.72, -0.4]);
  parts.box([9.8, 0.32, 5.8], stoneMid, [0, 0.92, -0.6]);

  const baseY = 1.08;
  // Main cathedral nave body
  const nave = { width: 8.8, depth: 4.8 };
  const naveParts = new Parts();
  const naveH = 2.55;
  naveParts.box([nave.width, naveH, nave.depth], stoneLight, [0, naveH / 2, 0]);
  naveParts.box([nave.width + 0.25, 0.24, nave.depth + 0.25], stoneMid, [0, naveH + 0.12, 0]);

  // Glowing arched windows along front & sides
  slots(nave.width - 1.2, 1.05).forEach((u) => {
    onWall(naveParts, nave, "front", u, 1.35, [0.42, 1.15, 0.05], gold, { target: "glow" });
  });
  for (const face of ["left", "right"] as const) {
    slots(nave.depth - 0.8, 1.1).forEach((u) => {
      onWall(naveParts, nave, face, u, 1.35, [0.42, 1.1, 0.05], gold, { target: "glow" });
    });
  }
  parts.include(naveParts.finish(), [0, baseY, -0.8]);

  // Classical front portico columns & pediment
  const porticoZ = 1.95;
  slots(4.4, 0.85).forEach((x) => {
    parts.add(new CylinderGeometry(0.11, 0.13, 2.3, 10), stoneLight, [x, baseY + 1.15, porticoZ]);
    parts.box([0.32, 0.12, 0.32], stoneMid, [x, baseY + 0.06, porticoZ]);
    parts.box([0.34, 0.14, 0.34], stoneMid, [x, baseY + 2.34, porticoZ]);
  });
  const pediment = new Parts();
  gableRoof(pediment, {
    width: 1.6,
    depth: 5.0,
    base: 0,
    rise: 0.95,
    roof: copperDark,
    wall: stoneLight,
  });
  parts.include(pediment.finish(), [0, baseY + 2.45, 1.35], Math.PI / 2);

  // Central octagonal drum & grand copper-sage dome
  const drumY = baseY + naveH + 0.24;
  parts.add(new CylinderGeometry(1.95, 2.08, 1.15, 14), stoneLight, [0, drumY + 0.58, -0.75]);
  // Ring of glowing drum clerestory windows
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    parts.box(
      [0.24, 0.62, 0.14],
      gold,
      [Math.sin(a) * 1.98, drumY + 0.58, -0.75 + Math.cos(a) * 1.98],
      [0, a, 0],
      "glow",
    );
  }
  const domeY = drumY + 1.12;
  const dome = new SphereGeometry(1.92, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 1.24, 1);
  parts.add(dome, copper, [0, domeY, -0.75]);
  // Lantern cupola & golden finial cross
  parts.add(new CylinderGeometry(0.36, 0.42, 0.72, 10), stoneLight, [0, domeY + 2.55, -0.75]);
  parts.add(new CylinderGeometry(0.28, 0.28, 0.44, 8), gold, [0, domeY + 2.55, -0.75], undefined, "glow");
  parts.add(new ConeGeometry(0.45, 0.75, 10), gold, [0, domeY + 3.25, -0.75]);
  parts.box([0.07, 0.75, 0.07], gold, [0, domeY + 3.85, -0.75], undefined, "glow");
  parts.box([0.42, 0.07, 0.07], gold, [0, domeY + 3.96, -0.75], undefined, "glow");

  // Four corner bell turrets with copper cupolas
  const corners: [number, number][] = [
    [-3.85, 1.0],
    [3.85, 1.0],
    [-3.85, -2.5],
    [3.85, -2.5],
  ];
  for (const [cx, cz] of corners) {
    parts.box([1.35, 3.6, 1.35], stoneMid, [cx, baseY + 1.8, cz]);
    parts.box([0.36, 0.9, 1.42], gold, [cx, baseY + 2.75, cz], undefined, "glow");
    parts.box([1.42, 0.9, 0.36], gold, [cx, baseY + 2.75, cz], undefined, "glow");
    const cap = new SphereGeometry(0.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, 1.35, 1);
    parts.add(cap, copperDark, [cx, baseY + 3.6, cz]);
    parts.add(new ConeGeometry(0.16, 0.62, 6), gold, [cx, baseY + 4.82, cz]);
  }

  return parts.finish();
}

/** Procedural Monschau valley: curved embankments, stone arch bridge, Fachwerkhäuser & pines. */
export function buildValley(detail: number): Built {
  const parts = new Parts();
  const random = seeded(91);

  // Left and right sloped embankments framing the river channel (z from -2.4 to +2.4 is water)
  parts.box([28, 1.2, 11], archPalette.hill, [0, 0.6, -8.2]);
  parts.box([28, 1.0, 9], archPalette.groundDark, [0, 0.5, 7.6]);
  // Stone riverbank retaining walls
  parts.box([28, 1.25, 0.5], archPalette.stoneDark, [0, 0.62, -2.75]);
  parts.box([28, 1.05, 0.5], archPalette.stoneDark, [0, 0.52, 3.1]);

  // Multi-arch stone bridge spanning the river at x = -0.8
  const bx = -0.8;
  parts.box([2.3, 0.34, 6.8], archPalette.stone, [bx, 1.45, 0.2]);
  parts.box([0.16, 0.42, 6.8], archPalette.stoneDark, [bx - 1.08, 1.8, 0.2]);
  parts.box([0.16, 0.42, 6.8], archPalette.stoneDark, [bx + 1.08, 1.8, 0.2]);
  // Bridge piers rising cleanly from the riverbed (y = 0)
  for (const pz of [-2.2, 0.2, 2.6]) {
    parts.box([2.4, 1.55, 0.72], archPalette.stoneDark, [bx, 0.775, pz]);
  }

  // Half-timbered houses perched along the far embankment facing the river
  const houseSpots: [number, number, number, number][] = [
    [-6.6, 1.2, -4.3, 2],
    [-4.1, 1.2, -4.1, 3],
    [1.8, 1.2, -4.1, 3],
    [4.4, 1.2, -4.3, 2],
    [6.8, 1.2, -4.5, 2],
    [-5.2, 1.2, -7.2, 3],
    [3.2, 1.2, -7.0, 3],
  ];
  houseSpots.forEach(([x, y, z, storeys], i) => {
    parts.include(
      buildHouse({
        width: between(random, 1.6, 2.1),
        depth: between(random, 1.35, 1.7),
        storeys,
        wall: pick(random, archPalette.walls),
        roof: pick(random, archPalette.roofs),
        timbered: true,
        litShare: 0.72,
        seed: 300 + i * 17,
      }),
      [x, y, z],
      between(random, -0.14, 0.14),
    );
  });

  // Hillside pines & broadleaf trees
  const treeCount = Math.round(18 * Math.max(0.4, detail));
  for (let i = 0; i < treeCount; i++) {
    const farSide = i < treeCount * 0.7;
    const x = between(random, -10.5, 10.5);
    const z = farSide ? between(random, -11.5, -5.8) : between(random, 4.2, 9.2);
    parts.include(
      buildTree({
        kind: random() < 0.7 ? "conifer" : "round",
        height: between(random, 1.2, 2.3),
        foliage: pick(random, archPalette.foliage),
      }),
      [x, farSide ? 1.2 : 1.0, z],
      random() * Math.PI,
    );
  }

  return parts.finish();
}

export default function LandmarkShowcaseScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  variant,
}: SceneProps & LandmarkShowcaseSceneProps) {
  const motion = !reducedMotion;
  const startPos: Vec3 = variant === "cathedral" ? [-4.2, 5.2, 13.8] : [-8.4, 4.8, 10.6];

  return (
    <div className="absolute inset-0">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.08}
        camera={{ position: startPos, fov: 44, near: 0.1, far: 160 }}
        onReady={onReady}
        onError={onError}
      >
        {variant === "cathedral" ? (
          <CathedralWorld quality={quality} motion={motion} />
        ) : (
          <ValleyWorld quality={quality} motion={motion} />
        )}
        <ShowcaseCameraRig variant={variant} motion={motion} />
      </SceneCanvas>
    </div>
  );
}

function CathedralWorld({ quality, motion }: { quality: Quality; motion: boolean }) {
  const { shadows, detail } = qualitySettings[quality];
  const mood = sceneMoods.night;
  const cathedral = useMemo(() => buildCathedral(), []);
  useEffect(
    () => () => {
      cathedral.body.dispose();
      cathedral.glow?.dispose();
    },
    [cathedral],
  );

  return (
    <>
      <fog attach="fog" args={[mood.fog, 16, 62]} />
      <Sky radius={85} sun={[10, 9, -14]} colors={mood.sky} />
      <SunCorona
        direction={[8, 9, -15]}
        distance={50}
        coreColor={mood.sunCore}
        haloColor={mood.sunColor}
        radius={2.3}
        motion={motion}
      />
      <TownLights mood="night" sun={[10, 12, 12]} shadows={shadows} />
      <pointLight position={[0, 3.8, 4.5]} intensity={1.4} color="#F6CC7E" distance={16} />
      <Structure built={cathedral} position={[0, 0, -2.5]} shadows={shadows} />
      <StreetLanterns
        positions={[
          [-6.2, 0.78, 0.85],
          [-2.8, 0.78, 0.85],
          [2.8, 0.78, 0.85],
          [6.2, 0.78, 0.85],
        ]}
        glowBoost={1.25}
      />
      <ShimmeringWater
        size={[48, 22]}
        position={[0, 0.05, 11.2]}
        color="#123028"
        shimmerCount={detail < 0.5 ? 16 : 30}
        motion={motion}
      />
      {quality !== "low" && (
        <AlpineMistLayer
          position={[0, 0.42, 4.5]}
          size={[42, 24]}
          color="#244B3F"
          opacity={0.2}
          motion={motion}
        />
      )}
      <SpreeBoat motion={motion} />
      <TwilightStars count={detail < 0.5 ? 28 : 54} radius={58} opacity={0.95} motion={motion} />
      <ShootingStar radius={48} period={7.5} motion={motion} />
      <GoldenFireflies
        count={detail < 0.5 ? 12 : 24}
        center={[0, 2.2, 3.2]}
        spread={[14, 3.2, 8]}
        size={0.075}
        seed={611}
        motion={motion}
      />
    </>
  );
}

/** Illuminated Berlin Spree excursion boat gliding softly across the foreground water. */
function SpreeBoat({ motion }: { motion: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = motion ? state.clock.elapsedTime : 2.4;
    const x = ((t * 0.65 + 12) % 24) - 12;
    const bob = motion ? Math.sin(t * 2.1) * 0.04 : 0;
    ref.current.position.set(x, 0.16 + bob, 6.2);
    ref.current.rotation.z = motion ? Math.sin(t * 1.5) * 0.025 : 0;
  });

  return (
    <group ref={ref} position={[-2, 0.16, 6.2]}>
      {/* Hull */}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[2.5, 0.24, 0.72]} />
        <meshStandardMaterial color="#1D3E33" flatShading roughness={0.75} />
      </mesh>
      {/* Deck cabin */}
      <mesh position={[-0.1, 0.34, 0]}>
        <boxGeometry args={[1.65, 0.24, 0.58]} />
        <meshStandardMaterial color="#F2E8D8" flatShading roughness={0.8} />
      </mesh>
      {/* Warm glowing cabin windows */}
      <mesh position={[-0.1, 0.35, 0]}>
        <boxGeometry args={[1.38, 0.1, 0.61]} />
        <meshBasicMaterial color={archPalette.light} toneMapped={false} />
      </mesh>
      {/* Bow headlamp */}
      <mesh position={[1.27, 0.2, 0]}>
        <boxGeometry args={[0.06, 0.08, 0.18]} />
        <meshBasicMaterial color="#FFF3CC" toneMapped={false} />
      </mesh>
    </group>
  );
}

function ValleyWorld({ quality, motion }: { quality: Quality; motion: boolean }) {
  const { shadows, detail } = qualitySettings[quality];
  const mood = sceneMoods.evening;
  const valley = useMemo(() => buildValley(detail), [detail]);
  useEffect(
    () => () => {
      valley.body.dispose();
      valley.glow?.dispose();
    },
    [valley],
  );

  return (
    <>
      <fog attach="fog" args={[mood.fog, 18, 68]} />
      <Sky radius={90} sun={[-12, 7, -14]} colors={mood.sky} />
      <SunCorona
        direction={[-12, 7, -14]}
        distance={52}
        coreColor={mood.sunCore}
        haloColor={mood.sunColor}
        radius={3.1}
        motion={motion}
      />
      <TownLights mood="evening" sun={[-10, 9, 10]} shadows={shadows} />
      <Range near={34} far={48} count={detail < 0.5 ? 10 : 14} />
      <Structure built={valley} shadows={shadows} />
      <StreetLanterns
        positions={[
          [-1.8, 1.62, -1.6],
          [0.2, 1.62, 1.8],
          [-4.0, 1.2, -2.9],
          [2.4, 1.2, -2.9],
        ]}
        glowBoost={1.1}
      />
      <ShimmeringWater
        size={[32, 6.2]}
        position={[0, 0.12, 0.2]}
        color="#1C493C"
        shimmerCount={detail < 0.5 ? 16 : 26}
        motion={motion}
      />
      {quality !== "low" && (
        <AlpineMistLayer
          position={[0, 0.48, -1.2]}
          size={[36, 22]}
          color="#F3E2C5"
          opacity={0.24}
          motion={motion}
        />
      )}
      <ChimneySmoke
        chimneys={[
          [-4.1, 4.0, -4.1],
          [1.8, 4.1, -4.1],
          [4.4, 3.6, -4.3],
        ]}
        motion={motion}
      />
      <SoaringBirds count={detail < 0.5 ? 3 : 6} center={[1, 7.6, -6]} radius={8} motion={motion} />
      <TwilightStars count={detail < 0.5 ? 20 : 38} radius={58} opacity={0.72} motion={motion} />
      <GoldenFireflies
        count={detail < 0.5 ? 12 : 24}
        center={[0, 1.9, 0.2]}
        spread={[15, 2.5, 8]}
        size={0.075}
        seed={733}
        motion={motion}
      />
    </>
  );
}

const _camPos = new Vector3();
const _camTarget = new Vector3();

function ShowcaseCameraRig({ variant, motion }: { variant: ShowcaseVariant; motion: boolean }) {
  useFrame((state) => {
    const camera = state.camera as PerspectiveCamera;
    const t = motion ? state.clock.elapsedTime : 0;
    if (variant === "cathedral") {
      _camPos.set(
        Math.sin(t * 0.14) * 3.8 - 1.2,
        4.6 + Math.sin(t * 0.1) * 0.45,
        13.2 + Math.cos(t * 0.12) * 1.1,
      );
      _camTarget.set(0, 3.0, -1.6);
    } else {
      _camPos.set(
        -7.2 + Math.sin(t * 0.13) * 2.8,
        4.4 + Math.sin(t * 0.09) * 0.35,
        9.8 + Math.cos(t * 0.11) * 0.9,
      );
      _camTarget.set(0.2, 1.8, -2.8);
    }
    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
  });
  return null;
}
