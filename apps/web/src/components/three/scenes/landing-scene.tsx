"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera } from "three";

import { ChimneySmoke, GoldenFireflies, TwilightStars } from "../architecture/ambient-fx";
import { layoutTown, type TownOptions } from "../architecture/geometry";
import { Castle, Clouds, Ground, Hill, Range, Sky, Town, TownLights } from "../architecture/kit";
import { archPalette } from "../architecture/palette";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The landing page's hero (animation stage 3): an evening German town seen from the end of
 * its main street, the church closing the street and a castle on the hill behind. The camera
 * drifts slowly, leans towards the mouse, and rises towards the castle as the hero scrolls
 * away. Four German words float over what they name.
 *
 * Decorative: `SceneHost` shows the photo instead under reduced motion, without WebGL or with
 * 3D turned off, so the scene can assume motion is welcome.
 */

type Vec3 = [number, number, number];

const SUN: Vec3 = [10, 7, 14];
const HILL: Vec3 = [18, 0, -11];
const HILL_HEIGHT = 4.5;
const CASTLE_SCALE = 1.4;

/** Where the camera is and what it looks at, at the top of the page and once scrolled past. */
export const cameraPath = {
  start: { position: [-10, 3.6, 2.2] as Vec3, target: [5, 2.6, -3] as Vec3 },
  end: { position: [2, 8.5, 5] as Vec3, target: [18, 6, -11] as Vec3 },
};

export interface WordLabel {
  article: "der" | "die" | "das";
  noun: string;
  english: string;
  at: Vec3;
  /** Only on wider panels, where there is room for it. */
  wide?: boolean;
}

/** The town's options at a quality level; the labels use the same layout to find a house. */
export function townOptions(quality: Quality): TownOptions {
  return {
    seed: 7,
    length: 10,
    detail: qualitySettings[quality].detail,
    litShare: 0.45,
    timberedShare: 0.6,
    church: true,
  };
}

/** The words, anchored just above the things they name. */
export function wordLabels(quality: Quality): WordLabel[] {
  const placements = layoutTown(townOptions(quality));
  // A half-timbered house on the far side of the street, near the middle of it.
  const house = placements
    .filter((placement) => placement.kind === "house" && placement.options.timbered)
    .filter((placement) => placement.position[2] < 0)
    .sort((a, b) => Math.abs(a.position[0]) - Math.abs(b.position[0]))[0];
  const labels: WordLabel[] = [
    {
      article: "die",
      noun: "Burg",
      english: "castle",
      at: [HILL[0], HILL_HEIGHT + 4.2 * CASTLE_SCALE, HILL[2]],
    },
    { article: "die", noun: "Kirche", english: "church", at: [5.6, 5.3, 0] },
    { article: "die", noun: "Straße", english: "street", at: [0.5, 0.35, 0], wide: true },
  ];
  if (house?.kind === "house") {
    const storeys = house.options.storeys ?? 2;
    const depth = house.options.depth ?? 1.4;
    labels.push({
      article: "das",
      noun: "Fachwerkhaus",
      english: "half-timbered house",
      at: [house.position[0], storeys * 0.7 + depth * 0.6 + 0.35, house.position[2]],
      wide: true,
    });
  }
  return labels;
}

export default function LandingScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
}: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const labels = useMemo(() => wordLabels(quality), [quality]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const update = () => {
      scroll.current = scrollProgress(element.getBoundingClientRect(), window.innerHeight);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = element.getBoundingClientRect();
      pointer.current = {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
      };
    };
    const leave = () => {
      pointer.current = { x: 0, y: 0 };
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, []);

  const motion = !reducedMotion;
  return (
    <div ref={root} className="absolute inset-0">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        camera={{ position: cameraPath.start.position, fov: 45, near: 0.1, far: 200 }}
        onReady={onReady}
        onError={onError}
      >
        <World quality={quality} motion={motion} />
        <CameraRig scroll={scroll} pointer={pointer} motion={motion} />
        <LabelTracker labels={labels} elements={labelElements} motion={motion} />
      </SceneCanvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {labels.map((label, index) => (
          <div
            key={label.noun}
            ref={(element) => {
              labelElements.current[index] = element;
            }}
            className={
              "absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform" +
              (label.wide ? " max-sm:hidden" : "")
            }
          >
            <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center">
              <span className="flex flex-col items-center rounded-2xl bg-sidebar/85 px-3 py-1.5 text-center text-sidebar-foreground shadow-raised">
                <span lang="de" className="font-heading text-[0.95rem] leading-tight font-semibold">
                  <span className="font-normal text-sidebar-muted-foreground">{label.article}</span>{" "}
                  {label.noun}
                </span>
                <span className="text-xs leading-tight text-sidebar-muted-foreground">
                  {label.english}
                </span>
              </span>
              <span className="h-3 w-px bg-sidebar/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * How far the hero has scrolled away, 0–1. Zero while it sits where it was at the top of
 * the page (or, further down a page, as it enters at the bottom of the window), one once
 * its bottom edge has left the top of the window.
 */
export function scrollProgress(
  rect: { top: number; height: number },
  viewport: number,
  scrollY = typeof window === "undefined" ? 0 : window.scrollY,
): number {
  const start = Math.min(viewport, rect.top + scrollY);
  const travel = start + rect.height;
  if (travel <= 0) return 0;
  return MathUtils.clamp((start - rect.top) / travel, 0, 1);
}

function World({ quality, motion }: { quality: Quality; motion: boolean }) {
  const shadows = qualitySettings[quality].shadows;
  const detail = qualitySettings[quality].detail;
  const clouds = useRef<Group>(null);
  useFrame((_, delta) => {
    if (motion && clouds.current) clouds.current.rotation.y += Math.min(delta, 0.1) * 0.012;
  });
  return (
    <>
      <fog attach="fog" args={[archPalette.haze, 22, 75]} />
      <Sky sun={SUN} />
      <TownLights mood="evening" sun={SUN} shadows={shadows} />
      <Range count={detail < 0.5 ? 11 : 16} />
      <group ref={clouds}>
        <Clouds count={Math.round(4 + 4 * detail)} />
      </group>
      <Ground radius={70} />
      <Hill position={HILL} height={HILL_HEIGHT} trees={Math.round(16 * detail)} />
      <Castle
        position={[HILL[0], HILL_HEIGHT, HILL[2]]}
        rotationY={-Math.PI / 2}
        scale={CASTLE_SCALE}
        litShare={0.5}
      />
      <Town {...townOptions(quality)} shadows={shadows} />
      <TwilightStars count={detail < 0.5 ? 24 : 44} radius={62} motion={motion} />
      <GoldenFireflies
        count={detail < 0.5 ? 14 : 28}
        center={[0.5, 1.9, -0.5]}
        spread={[16, 2.8, 12]}
        motion={motion}
      />
      <ChimneySmoke
        chimneys={[
          [-2.4, 3.1, -2.5],
          [1.9, 3.4, -2.8],
          [-0.4, 3.0, 2.7],
          [3.2, 3.2, 2.6],
        ]}
        motion={motion}
      />
    </>
  );
}

const pose = {
  position: new Vector3(),
  target: new Vector3(),
  startPosition: new Vector3(...cameraPath.start.position),
  startTarget: new Vector3(...cameraPath.start.target),
  endPosition: new Vector3(...cameraPath.end.position),
  endTarget: new Vector3(...cameraPath.end.target),
};

/**
 * Moves the camera along its scroll path with a slow drift and a lean towards the mouse,
 * all damped so nothing jumps. The field of view widens on tall panels so the castle and
 * the street both stay in frame.
 */
function CameraRig({
  scroll,
  pointer,
  motion,
}: {
  scroll: RefObject<number>;
  pointer: RefObject<{ x: number; y: number }>;
  motion: boolean;
}) {
  const eased = useRef({ progress: -1, x: 0, y: 0 });
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const now = eased.current;
    const step = Math.min(delta, 0.1);
    if (now.progress < 0 || !motion) {
      now.progress = scroll.current;
    } else {
      now.progress = MathUtils.damp(now.progress, scroll.current, 3, step);
    }
    now.x = motion ? MathUtils.damp(now.x, pointer.current.x, 2.5, step) : 0;
    now.y = motion ? MathUtils.damp(now.y, pointer.current.y, 2.5, step) : 0;

    const k = MathUtils.smoothstep(now.progress, 0, 1);
    pose.position.lerpVectors(pose.startPosition, pose.endPosition, k);
    pose.target.lerpVectors(pose.startTarget, pose.endTarget, k);
    if (motion) {
      const t = state.clock.elapsedTime;
      pose.position.x += Math.sin(t * 0.13) * 0.6;
      pose.position.y += Math.sin(t * 0.07) * 0.22;
      pose.position.z += Math.cos(t * 0.11) * 0.5;
    }
    pose.target.z += now.x * 1.4;
    pose.target.y -= now.y * 0.7;
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);

    const fov = fieldOfView(state.size.width / Math.max(state.size.height, 1));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

/** Vertical field of view for an aspect ratio: about 52° across, kept between 38° and 58°. */
export function fieldOfView(aspect: number): number {
  const across = MathUtils.degToRad(52);
  const vertical = MathUtils.radToDeg(2 * Math.atan(Math.tan(across / 2) / aspect));
  return MathUtils.clamp(vertical, 38, 58);
}

const anchor = new Vector3();

/** Keeps each word over its building, bobbing gently; hidden when off frame or behind. */
function LabelTracker({
  labels,
  elements,
  motion,
}: {
  labels: WordLabel[];
  elements: RefObject<(HTMLDivElement | null)[]>;
  motion: boolean;
}) {
  useFrame((state) => {
    const { width, height } = state.size;
    const t = state.clock.elapsedTime;
    labels.forEach((label, index) => {
      const element = elements.current[index];
      if (!element) return;
      anchor.set(...label.at);
      if (motion) anchor.y += Math.sin(t * 0.9 + index * 1.7) * 0.12;
      anchor.project(state.camera);
      const x = ((anchor.x + 1) / 2) * width;
      const y = ((1 - anchor.y) / 2) * height;
      // The label sits above its anchor: keep the whole of it inside the panel.
      const inFrame = anchor.z < 1 && x > 56 && x < width - 56 && y > 64 && y < height - 12;
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
    });
  });
  return null;
}
