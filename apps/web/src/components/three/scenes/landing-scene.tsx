"use client";

import { useFrame } from "@react-three/fiber";
import {
  ClapperboardIcon,
  CompassIcon,
  MoonIcon,
  RotateCcwIcon,
  SunIcon,
  SunriseIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera } from "three";

import { startSoundscape, stopSoundscape } from "@/lib/soundscape";
import { cn } from "@/lib/utils";

import {
  ChimneySmoke,
  GoldenFireflies,
  ShootingStar,
  SoaringBirds,
  StreetLanterns,
  SunCorona,
  TwilightStars,
} from "../architecture/ambient-fx";
import { AlpineMistLayer, VolumetricSunbeams, type SunbeamSpec } from "../architecture/cinematic-fx";
import { layoutTown, type TownOptions } from "../architecture/geometry";
import { Castle, Clouds, Ground, Hill, Range, Sky, Town, TownLights } from "../architecture/kit";
import { sceneMoods, type SceneMood } from "../architecture/palette";
import { qualitySettings, type Quality } from "../quality";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * The landing page's hero (animation stage 3+): an interactive 3D German town seen from the
 * end of its main street, the church closing the street and a castle on the hill behind.
 * Visitors can drag to orbit, switch time-of-day atmosphere (Abendrot, Sternennacht,
 * Morgenlicht), and click floating German vocabulary badges to glide directly to each landmark.
 *
 * Decorative: `SceneHost` shows the zero-network architectural diorama instead under reduced
 * motion, without WebGL or with 3D turned off, so the scene can assume motion is welcome.
 */

type Vec3 = [number, number, number];

const SUN: Vec3 = [10, 7, 14];
const HILL: Vec3 = [18, 0, -11];
const HILL_HEIGHT = 4.5;
const CASTLE_SCALE = 1.4;

const LANTERN_POSITIONS: Vec3[] = [
  [-3.8, 0, -1.25],
  [-0.8, 0, -1.25],
  [2.2, 0, -1.25],
  [-2.3, 0, 1.25],
  [0.7, 0, 1.25],
  [3.6, 0, 1.25],
];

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

const LANDMARK_VIEWS: Record<string, { position: Vec3; target: Vec3 }> = {
  Burg: { position: [8.5, 9.2, -2.5], target: [HILL[0], HILL_HEIGHT + 2.4, HILL[2]] },
  Kirche: { position: [-1.5, 4.4, 3.8], target: [5.6, 2.9, 0] },
  Straße: { position: [-6.8, 2.1, 0.4], target: [2.2, 1.3, 0] },
  Fachwerkhaus: { position: [-2.2, 2.7, 3.4], target: [0.2, 1.6, -2.4] },
};

const LANDMARK_NOTES: Record<string, { plural: string; note: string }> = {
  Burg: {
    plural: "die Burgen",
    note: "Hilltop fortified castle — Germany has over 20,000 castles and palaces.",
  },
  Kirche: {
    plural: "die Kirchen",
    note: "Historic town spire anchoring the traditional German Altstadt square.",
  },
  Straße: {
    plural: "die Straßen",
    note: "Cobblestone lane — notice the sharp ß after a long vowel in Straße.",
  },
  Fachwerkhaus: {
    plural: "die Fachwerkhäuser",
    note: "Compound noun: Fachwerk (timber frame) + Haus (house) → takes the last noun's gender (das).",
  },
};

const TOUR_ORDER = ["Burg", "Kirche", "Fachwerkhaus", "Straße"] as const;

const HERO_SUNBEAMS: SunbeamSpec[] = [
  {
    position: [15.5, 9.2, -8.5],
    rotation: [0.22, 0, -0.45],
    radiusTop: 1.8,
    radiusBottom: 5.8,
    length: 18,
    opacity: 0.11,
  },
  {
    position: [4.2, 6.8, -1.5],
    rotation: [0.16, 0, -0.42],
    radiusTop: 1.2,
    radiusBottom: 3.9,
    length: 14,
    opacity: 0.08,
  },
];

function speakGermanWord(phrase: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(phrase);
  u.lang = "de-DE";
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

const ARTICLE_TONE: Record<WordLabel["article"], string> = {
  der: "text-sky-300",
  die: "text-amber-300",
  das: "text-emerald-300",
};

const MOOD_LIST: { id: SceneMood; icon: typeof SunIcon; label: string }[] = [
  { id: "evening", icon: SunriseIcon, label: "Abendrot" },
  { id: "night", icon: MoonIcon, label: "Nacht" },
  { id: "dawn", icon: SunIcon, label: "Morgen" },
];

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
  const orbit = useRef({ yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 });
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const labels = useMemo(() => wordLabels(quality), [quality]);

  const [mood, setMood] = useState<SceneMood>("evening");
  const [focusedNoun, setFocusedNoun] = useState<string | null>(null);
  const [hasOrbited, setHasOrbited] = useState(false);
  const [touring, setTouring] = useState(false);
  const [ambienceOn, setAmbienceOn] = useState(false);

  // Stop ambient dusk soundscape cleanly on unmount
  useEffect(() => {
    return () => {
      stopSoundscape();
    };
  }, []);

  // Guided cinematic tour stepping smoothly through German landmarks
  useEffect(() => {
    if (!touring || reducedMotion) return;
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = (idx + 1) % TOUR_ORDER.length;
      setFocusedNoun(TOUR_ORDER[idx] ?? null);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [touring, reducedMotion]);

  const toggleTour = () => {
    setTouring((prev) => {
      const next = !prev;
      if (next) {
        orbit.current.yaw = 0;
        orbit.current.pitch = 0;
        setHasOrbited(false);
        setFocusedNoun(TOUR_ORDER[0]);
      } else {
        setFocusedNoun(null);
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

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const update = () => {
      scroll.current = scrollProgress(element.getBoundingClientRect(), window.innerHeight);
    };
    const down = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest("button")) return;
      orbit.current.dragging = true;
      orbit.current.lastX = event.clientX;
      orbit.current.lastY = event.clientY;
    };
    const move = (event: PointerEvent) => {
      if (orbit.current.dragging) {
        const dx = event.clientX - orbit.current.lastX;
        const dy = event.clientY - orbit.current.lastY;
        orbit.current.lastX = event.clientX;
        orbit.current.lastY = event.clientY;
        orbit.current.yaw = MathUtils.clamp(orbit.current.yaw + dx * 0.0055, -0.85, 0.85);
        orbit.current.pitch = MathUtils.clamp(orbit.current.pitch + dy * 0.004, -0.35, 0.45);
        setHasOrbited(true);
        return;
      }
      if (event.pointerType !== "mouse") return;
      const rect = element.getBoundingClientRect();
      pointer.current = {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
      };
    };
    const up = () => {
      orbit.current.dragging = false;
    };
    const leave = () => {
      orbit.current.dragging = false;
      pointer.current = { x: 0, y: 0 };
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("pointerup", up);
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("pointerup", up);
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, []);

  const resetView = () => {
    setTouring(false);
    setFocusedNoun(null);
    orbit.current.yaw = 0;
    orbit.current.pitch = 0;
    setHasOrbited(false);
  };

  const focusedLabel = focusedNoun ? labels.find((l) => l.noun === focusedNoun) : undefined;
  const focusedNote = focusedNoun ? LANDMARK_NOTES[focusedNoun] : undefined;

  const motion = !reducedMotion;
  return (
    <div ref={root} className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        cinematic
        exposure={1.06}
        camera={{ position: cameraPath.start.position, fov: 45, near: 0.1, far: 200 }}
        onReady={onReady}
        onError={onError}
      >
        <World quality={quality} mood={mood} motion={motion} />
        <CameraRig
          scroll={scroll}
          pointer={pointer}
          orbit={orbit}
          focusedNoun={focusedNoun}
          motion={motion}
        />
        <LabelTracker labels={labels} elements={labelElements} motion={motion} />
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

      {/* Active landmark linguistic & cultural caption card */}
      {focusedLabel && focusedNote && (
        <div
          className="pointer-events-auto absolute inset-x-2.5 top-2.5 rounded-2xl border border-white/15 bg-sidebar/90 p-2.5 text-sidebar-foreground shadow-raised backdrop-blur-md sm:right-auto sm:top-3 sm:left-3 sm:max-w-xs sm:p-3.5"
          aria-hidden
        >
          <div className="flex items-center justify-between gap-2">
            <span lang="de" className="font-heading text-sm font-semibold sm:text-base">
              <span className={ARTICLE_TONE[focusedLabel.article]}>{focusedLabel.article}</span>{" "}
              {focusedLabel.noun}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                tabIndex={-1}
                onClick={() => speakGermanWord(`${focusedLabel.article} ${focusedLabel.noun}`)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium hover:bg-white/20"
              >
                <Volume2Icon className="size-3 text-stamp" />
                Hear
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={resetView}
                aria-label="Close caption"
                className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-[11px] hover:bg-white/20"
              >
                ×
              </button>
            </div>
          </div>
          <p className="mt-0.5 text-[11px] text-sidebar-muted-foreground sm:text-xs">
            {focusedLabel.english} · Plural: <span lang="de">{focusedNote.plural}</span>
          </p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-sidebar-foreground/90 sm:mt-1.5 sm:line-clamp-none sm:text-xs">
            {focusedNote.note}
          </p>
        </div>
      )}

      {/* Interactive floating German landmark labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {labels.map((label, index) => {
          const isFocused = focusedNoun === label.noun;
          return (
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
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setFocusedNoun((prev) => (prev === label.noun ? null : label.noun))}
                  className={cn(
                    "pointer-events-auto flex cursor-pointer flex-col items-center rounded-2xl border px-3 py-1.5 text-center shadow-raised backdrop-blur-md transition-all duration-200 hover:scale-105",
                    isFocused
                      ? "border-stamp bg-stamp text-stamp-foreground"
                      : "border-white/15 bg-sidebar/82 text-sidebar-foreground hover:border-stamp/60 hover:bg-sidebar/95",
                  )}
                >
                  <span lang="de" className="font-heading text-[0.95rem] leading-tight font-semibold">
                    <span
                      className={cn(
                        "font-normal",
                        isFocused ? "text-stamp-foreground/80" : ARTICLE_TONE[label.article],
                      )}
                    >
                      {label.article}
                    </span>{" "}
                    {label.noun}
                  </span>
                  <span
                    className={cn(
                      "text-xs leading-tight",
                      isFocused ? "text-stamp-foreground/85" : "text-sidebar-muted-foreground",
                    )}
                  >
                    {label.english}
                  </span>
                </button>
                <span className={cn("h-3 w-px", isFocused ? "bg-stamp" : "bg-sidebar/70")} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Subtle glassmorphic 3D studio HUD: mood switcher + guided tour + ambience */}
      <div
        className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-1.5 sm:inset-x-3 sm:bottom-3 sm:gap-2"
        aria-hidden
      >
        <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/15 bg-sidebar/75 p-0.5 shadow-raised backdrop-blur-md sm:gap-1 sm:p-1">
          {MOOD_LIST.map(({ id, icon: Icon, label }) => {
            const selected = mood === id;
            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={() => setMood(id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5",
                  selected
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
            title={ambienceOn ? "Mute dusk ambience" : "Play German town ambience"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium shadow-raised backdrop-blur-md transition-colors sm:px-2.5",
              ambienceOn
                ? "border-stamp bg-stamp text-stamp-foreground"
                : "border-white/15 bg-sidebar/80 text-sidebar-foreground hover:bg-sidebar",
            )}
          >
            {ambienceOn ? <Volume2Icon className="size-3" /> : <VolumeXIcon className="size-3" />}
          </button>
          {(focusedNoun || hasOrbited) ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={resetView}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-sidebar/80 px-2.5 py-1.5 text-[11px] font-medium text-sidebar-foreground shadow-raised backdrop-blur-md transition-colors hover:bg-sidebar sm:gap-1.5 sm:px-3"
            >
              <RotateCcwIcon className="size-3" />
              <span className="max-sm:hidden">Reset</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-sidebar/65 px-3 py-1.5 text-[11px] text-sidebar-foreground/85 backdrop-blur-md max-md:hidden">
              <CompassIcon className="size-3 text-stamp" />
              Drag to orbit · Click words
            </span>
          )}
        </div>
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

function World({
  quality,
  mood,
  motion,
}: {
  quality: Quality;
  mood: SceneMood;
  motion: boolean;
}) {
  const shadows = qualitySettings[quality].shadows;
  const detail = qualitySettings[quality].detail;
  const cfg = sceneMoods[mood];
  const clouds = useRef<Group>(null);

  useFrame((_, delta) => {
    if (motion && clouds.current) clouds.current.rotation.y += Math.min(delta, 0.1) * 0.012;
  });

  const townOpts = useMemo(
    () => ({
      ...townOptions(quality),
      litShare: mood === "night" ? 0.85 : mood === "dawn" ? 0.18 : 0.45,
    }),
    [quality, mood],
  );

  return (
    <>
      <fog attach="fog" args={[cfg.fog, 22, 76]} />
      <Sky sun={SUN} colors={cfg.sky} />
      <SunCorona
        direction={SUN}
        distance={58}
        coreColor={cfg.sunCore}
        haloColor={cfg.sunColor}
        radius={mood === "night" ? 2.4 : 3.4}
        motion={motion}
      />
      <TownLights mood={mood} sun={SUN} shadows={shadows} />
      {quality !== "low" && (
        <>
          <AlpineMistLayer
            position={[8, 0.55, -6]}
            size={[54, 38]}
            color={mood === "night" ? "#2E5448" : "#F3E4CB"}
            opacity={mood === "night" ? 0.18 : 0.24}
            motion={motion}
          />
          <VolumetricSunbeams
            beams={HERO_SUNBEAMS}
            color={mood === "night" ? "#B8D6F0" : "#FFE0A8"}
            motion={motion}
          />
        </>
      )}
      <Range count={detail < 0.5 ? 11 : 16} />
      <group ref={clouds}>
        <Clouds count={Math.round(4 + 4 * detail)} />
      </group>
      <Ground radius={72} mood={mood} />
      <Hill position={HILL} height={HILL_HEIGHT} trees={Math.round(16 * detail)} />
      <Castle
        position={[HILL[0], HILL_HEIGHT, HILL[2]]}
        rotationY={-Math.PI / 2}
        scale={CASTLE_SCALE}
        litShare={mood === "night" ? 0.9 : mood === "dawn" ? 0.2 : 0.5}
      />
      <Town {...townOpts} shadows={shadows} />
      <StreetLanterns
        positions={detail < 0.5 ? LANTERN_POSITIONS.slice(0, 4) : LANTERN_POSITIONS}
        glowBoost={mood === "night" ? 1.35 : mood === "dawn" ? 0.55 : 1}
      />
      {mood !== "night" && (
        <SoaringBirds
          count={detail < 0.5 ? 4 : 7}
          center={[13, 10.5, -8]}
          radius={11}
          motion={motion}
        />
      )}
      <TwilightStars
        count={detail < 0.5 ? 28 : 54}
        radius={62}
        opacity={cfg.starOpacity}
        motion={motion}
      />
      <ShootingStar
        radius={54}
        period={mood === "night" ? 6.5 : 11}
        visible={mood !== "dawn"}
        motion={motion}
      />
      <GoldenFireflies
        count={Math.round((detail < 0.5 ? 14 : 28) * cfg.fireflyBoost)}
        center={[0.5, 1.9, -0.5]}
        spread={[16, 2.8, 12]}
        size={mood === "night" ? 0.085 : 0.072}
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
  goalPosition: new Vector3(),
  goalTarget: new Vector3(),
  startPosition: new Vector3(...cameraPath.start.position),
  startTarget: new Vector3(...cameraPath.start.target),
  endPosition: new Vector3(...cameraPath.end.position),
  endTarget: new Vector3(...cameraPath.end.target),
  offset: new Vector3(),
};

/**
 * Moves the camera along its scroll path or to a clicked landmark, blends smooth drag-orbit
 * offsets and subtle mouse lean, all damped so nothing jumps.
 */
function CameraRig({
  scroll,
  pointer,
  orbit,
  focusedNoun,
  motion,
}: {
  scroll: RefObject<number>;
  pointer: RefObject<{ x: number; y: number }>;
  orbit: RefObject<{ yaw: number; pitch: number; dragging: boolean }>;
  focusedNoun: string | null;
  motion: boolean;
}) {
  const eased = useRef({ progress: -1, x: 0, y: 0, yaw: 0, pitch: 0, init: false });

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
    now.yaw = motion ? MathUtils.damp(now.yaw, orbit.current.yaw, 5, step) : orbit.current.yaw;
    now.pitch = motion
      ? MathUtils.damp(now.pitch, orbit.current.pitch, 5, step)
      : orbit.current.pitch;

    const focus = focusedNoun ? LANDMARK_VIEWS[focusedNoun] : undefined;
    if (focus) {
      pose.goalPosition.set(...focus.position);
      pose.goalTarget.set(...focus.target);
    } else {
      const k = MathUtils.smoothstep(now.progress, 0, 1);
      pose.goalPosition.lerpVectors(pose.startPosition, pose.endPosition, k);
      pose.goalTarget.lerpVectors(pose.startTarget, pose.endTarget, k);
    }

    if (motion) {
      const t = state.clock.elapsedTime;
      pose.goalPosition.x += Math.sin(t * 0.13) * 0.48;
      pose.goalPosition.y += Math.sin(t * 0.07) * 0.18;
      pose.goalPosition.z += Math.cos(t * 0.11) * 0.42;
    }

    // Apply user drag-orbit around target
    pose.offset.subVectors(pose.goalPosition, pose.goalTarget);
    const cosY = Math.cos(now.yaw);
    const sinY = Math.sin(now.yaw);
    const ox = pose.offset.x * cosY - pose.offset.z * sinY;
    const oz = pose.offset.x * sinY + pose.offset.z * cosY;
    pose.offset.set(ox, Math.max(1.2, pose.offset.y + now.pitch * 6), oz);
    pose.goalPosition.copy(pose.goalTarget).add(pose.offset);

    pose.goalTarget.z += now.x * 1.1;
    pose.goalTarget.y -= now.y * 0.55;

    if (!now.init || !motion) {
      pose.position.copy(pose.goalPosition);
      pose.target.copy(pose.goalTarget);
      now.init = true;
    } else {
      const lerpFactor = 1 - Math.exp(-3.4 * step);
      pose.position.lerp(pose.goalPosition, lerpFactor);
      pose.target.lerp(pose.goalTarget, lerpFactor);
    }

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
      const inFrame = anchor.z < 1 && x > 56 && x < width - 56 && y > 64 && y < height - 52;
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      element.style.opacity = inFrame ? "1" : "0";
      element.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
