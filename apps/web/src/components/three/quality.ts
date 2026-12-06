import type { ScenePreference } from "@/lib/device-preferences";

/**
 * How much a 3D scene draws (docs/animation/ANIMATION_ARCHITECTURE.md, rule 4). Chosen from
 * the device unless the learner picks a level in Settings. This file imports nothing from
 * three.js, so pages can decide whether to load 3D without paying for it.
 */
export type Quality = "low" | "medium" | "high";

export interface QualitySettings {
  /** Pixel-ratio range for the canvas: [min, max], clamped to the screen's own. */
  dpr: [number, number];
  shadows: boolean;
  antialias: boolean;
  /** Share of optional props (trees, background houses) a scene places: 0–1. */
  detail: number;
}

export const qualitySettings: Record<Quality, QualitySettings> = {
  low: { dpr: [1, 1], shadows: false, antialias: false, detail: 0.4 },
  medium: { dpr: [1, 1.5], shadows: false, antialias: true, detail: 0.7 },
  high: { dpr: [1, 2], shadows: true, antialias: true, detail: 1 },
};

/** What the browser says about the device. Every field may be missing. */
export interface DeviceHints {
  cores?: number;
  /** `navigator.deviceMemory`, in GB (Chromium only, rounded down, capped at 8). */
  memoryGb?: number;
  /** The user asked the browser to save data. */
  saveData?: boolean;
  /** A touch screen as the main pointer: phones and tablets. */
  touch?: boolean;
}

/**
 * Low for small or data-saving devices, high only for clearly capable desktops, medium
 * otherwise. Missing hints count as average rather than weak.
 */
export function detectQuality({ cores, memoryGb, saveData, touch }: DeviceHints): Quality {
  if (saveData) return "low";
  if ((cores !== undefined && cores <= 4) || (memoryGb !== undefined && memoryGb <= 2)) {
    return "low";
  }
  const strong = (cores ?? 0) >= 8 && (memoryGb === undefined || memoryGb >= 8);
  if (strong && !touch) return "high";
  return "medium";
}

/** The learner's choice wins; "auto" asks the device; null means draw no 3D at all. */
export function resolveQuality(preference: ScenePreference, hints: DeviceHints): Quality | null {
  if (preference === "off") return null;
  if (preference === "auto") return detectQuality(hints);
  return preference;
}

export function readDeviceHints(): DeviceHints {
  if (typeof navigator === "undefined") return {};
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return {
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
    saveData: nav.connection?.saveData,
    touch:
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches,
  };
}

let webglSupport: boolean | undefined;

/** Whether this browser can create a WebGL context. Checked once, and the test context freed. */
export function hasWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as
      WebGLRenderingContext | WebGL2RenderingContext | null;
    webglSupport = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}
