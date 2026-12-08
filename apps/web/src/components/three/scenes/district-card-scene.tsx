"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera } from "three";

import {
  GoldenFireflies,
  SoaringBirds,
  SunCorona,
  TwilightStars,
} from "../architecture/ambient-fx";
import { buildDistrict, type MapLevel } from "../architecture/districts";
import type { Vec3 } from "../architecture/geometry";
import { Ground, Range, Sky, Structure, TownLights } from "../architecture/kit";
import { archPalette, sceneMoods } from "../architecture/palette";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * Compact, interactive 3D German District Diorama Scene used on the Dashboard "Start / Continue
 * learning" card and Courses 3D stage. Displays the exact CEFR architectural district
 * (A1 Village, A2 Bahnhof Town, B1 Museum Quarter, B2 Business Skyline, C1 University Hill)
 * with smooth turntable rotation, interactive pointer drag, glowing windows, and fireflies.
 */

export interface DistrictCardSceneProps {
  level: MapLevel;
  /** Optional caption shown as a subtle badge inside the 3D viewport. */
  badge?: string;
}

const DISTRICT_META: Record<MapLevel, { title: string; subtitle: string; camera: Vec3 }> = {
  A1: { title: "A1 · das Dorf", subtitle: "Half-timbered village", camera: [0, 6.2, 11.5] },
  A2: { title: "A2 · die Kleinstadt", subtitle: "Town & Bahnhof", camera: [0, 6.8, 13.0] },
  B1: { title: "B1 · das Kulturviertel", subtitle: "Museum & square", camera: [0, 6.5, 12.2] },
  B2: { title: "B2 · das Geschäftsviertel", subtitle: "Skyline towers", camera: [0, 8.2, 13.6] },
  C1: { title: "C1 · die Universität", subtitle: "Hilltop campus", camera: [0, 6.8, 12.2] },
};

const SUN: Vec3 = [12, 9, 14];

export default function DistrictCardScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  level,
  badge,
}: SceneProps & DistrictCardSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ yaw: 0, dragging: false, lastX: 0 });
  const meta = DISTRICT_META[level];
  const motion = !reducedMotion;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onDown = (event: PointerEvent) => {
      dragRef.current.dragging = true;
      dragRef.current.lastX = event.clientX;
    };
    const onMove = (event: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = event.clientX - dragRef.current.lastX;
      dragRef.current.lastX = event.clientX;
      dragRef.current.yaw += dx * 0.008;
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.06}
        camera={{ position: meta.camera, fov: 44, near: 0.1, far: 160 }}
        onReady={onReady}
        onError={onError}
      >
        <DistrictStage
          level={level}
          quality={quality}
          motion={motion}
          dragRef={dragRef}
        />
        <StageCamera targetPos={meta.camera} motion={motion} />
      </SceneCanvas>

      {/* Subtle glass 3D level pill */}
      <div
        className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2"
        aria-hidden
      >
        <span
          lang="de"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-sidebar/80 px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground shadow-sm backdrop-blur-md"
        >
          <span className="size-1.5 rounded-full bg-stamp" />
          {badge ?? meta.title}
        </span>
        <span className="rounded-full border border-white/10 bg-sidebar/65 px-2 py-0.5 text-[10px] font-medium text-sidebar-foreground/80 backdrop-blur-md">
          3D · Drag
        </span>
      </div>
    </div>
  );
}

function DistrictStage({
  level,
  quality,
  motion,
  dragRef,
}: {
  level: MapLevel;
  quality: Quality;
  motion: boolean;
  dragRef: React.RefObject<{ yaw: number; dragging: boolean }>;
}) {
  const { shadows, detail } = qualitySettings[quality];
  const mood = sceneMoods.evening;
  const turntableRef = useRef<Group>(null);
  const built = useMemo(
    () => buildDistrict({ level, detail: Math.min(0.85, Math.max(0.45, detail)), litShare: 0.62 }),
    [level, detail],
  );

  useEffect(
    () => () => {
      built.body.dispose();
      built.glow?.dispose();
    },
    [built],
  );

  useFrame((state, delta) => {
    if (!turntableRef.current) return;
    const step = Math.min(delta, 0.1);
    const autoYaw = motion ? state.clock.elapsedTime * 0.14 : 0.35;
    const targetYaw = autoYaw + dragRef.current.yaw;
    turntableRef.current.rotation.y = motion
      ? MathUtils.damp(turntableRef.current.rotation.y, targetYaw, 5, step)
      : targetYaw;
  });

  return (
    <>
      <fog attach="fog" args={[mood.fog, 22, 80]} />
      <Sky radius={90} sun={SUN} colors={mood.sky} />
      <SunCorona direction={SUN} distance={58} radius={3.1} motion={motion} />
      <TownLights mood="evening" sun={SUN} shadows={shadows} />
      <Range near={40} far={56} count={detail < 0.5 ? 10 : 14} />
      <Ground radius={62} road={0} mood="evening" />

      <group ref={turntableRef}>
        {/* Architectural granite plinth framing the district */}
        <mesh position={[0, -0.18, 0]} receiveShadow>
          <cylinderGeometry args={[7.4, 7.9, 0.36, 28]} />
          <meshStandardMaterial color={archPalette.groundDark} flatShading roughness={0.95} />
        </mesh>
        <Structure built={built} shadows={shadows} />
      </group>

      <TwilightStars count={detail < 0.5 ? 20 : 38} radius={58} opacity={0.75} motion={motion} />
      <SoaringBirds count={detail < 0.5 ? 3 : 5} center={[0, 7.2, -3]} radius={8.5} motion={motion} />
      <GoldenFireflies
        count={detail < 0.5 ? 12 : 22}
        center={[0, 2.2, 0]}
        spread={[13, 3.2, 13]}
        size={0.075}
        seed={907}
        motion={motion}
      />
    </>
  );
}

const _goal = new Vector3();

function StageCamera({ targetPos, motion }: { targetPos: Vec3; motion: boolean }) {
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    _goal.set(...targetPos);
    if (!motion) {
      camera.position.copy(_goal);
    } else {
      camera.position.lerp(_goal, 1 - Math.exp(-3.2 * Math.min(delta, 0.1)));
    }
    camera.lookAt(0, 1.5, 0);
  });
  return null;
}
