import { palette as brand } from "@deutschai/design-tokens";

/**
 * Colours for the procedural town, built on the brand palette: ivory and sand walls,
 * terracotta roofs, emerald trees, gold light in the windows. Kept muted so the 3D scenes
 * sit beside the rest of the interface rather than shouting over it.
 */
export const archPalette = {
  walls: [brand.ivory, "#EADCC4", "#E3C99A", brand.sage, "#E8C9B5", "#D9DED3"],
  roofs: [brand.terracotta, "#9A4A30", "#7E3B2C", "#4F5A55"],
  timber: "#4A3527",
  stone: "#B8B0A2",
  stoneDark: "#8F887C",
  glass: "#2C3B36",
  door: "#5B3E2C",
  /** Lit windows and the station clock: drawn without lighting, so they glow at dusk. */
  light: brand.gold,
  spire: "#5F8F7C",
  slate: "#3F4A46",
  trunk: "#5A4130",
  foliage: [brand.emerald, "#2F5D4A", "#3E7358", "#557F5E"],
  ground: "#C9D6C5",
  groundDark: "#9DB49A",
  road: "#D8CFC0",
  hill: "#7E9C7F",
  /** Distant mountains; the fog carries them into the horizon. */
  mountains: ["#5E7F74", "#6F8F83", "#557568"],
  clouds: ["#F3DFC6", "#EFD3B6", "#F7EAD8"],
  /** An evening sky from the brand's emerald overhead to gold light at the horizon. */
  sky: {
    zenith: brand.emerald,
    high: "#2F5A4B",
    low: "#9DB3A3",
    lowWarm: "#E2B98E",
    horizon: "#D9D3C0",
    horizonWarm: "#F0C893",
  },
  /** The fog colour: the horizon, so distant things fade into it. */
  haze: "#E0CFB2",
} as const;

export type SkyStops = {
  zenith: string;
  high: string;
  low: string;
  lowWarm: string;
  horizon: string;
  horizonWarm: string;
};

export type SceneMood = "evening" | "night" | "dawn";

export interface MoodConfig {
  id: SceneMood;
  labelDe: string;
  labelEn: string;
  sky: SkyStops;
  fog: string;
  sunColor: string;
  sunCore: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  starOpacity: number;
  fireflyBoost: number;
}

/** Curated German time-of-day atmospheres built directly from the brand emerald-gold-ivory palette. */
export const sceneMoods: Record<SceneMood, MoodConfig> = {
  evening: {
    id: "evening",
    labelDe: "Abendrot",
    labelEn: "Golden Dusk",
    sky: archPalette.sky,
    fog: archPalette.haze,
    sunColor: "#F2B880",
    sunCore: "#FFE4B3",
    sunIntensity: 1.8,
    hemiSky: "#F6E2C2",
    hemiGround: "#4E6858",
    hemiIntensity: 1.28,
    rimColor: "#9AC2B0",
    rimIntensity: 0.55,
    starOpacity: 0.78,
    fireflyBoost: 1,
  },
  night: {
    id: "night",
    labelDe: "Sternennacht",
    labelEn: "Starlit Night",
    sky: {
      zenith: "#071611",
      high: "#0F2921",
      low: "#1D4438",
      lowWarm: "#385B4D",
      horizon: "#23463B",
      horizonWarm: "#567060",
    },
    fog: "#1B3B31",
    sunColor: "#C8DCF2",
    sunCore: "#F7F2E2",
    sunIntensity: 1.05,
    hemiSky: "#7BA597",
    hemiGround: "#162A23",
    hemiIntensity: 0.85,
    rimColor: "#D7B56D",
    rimIntensity: 0.65,
    starOpacity: 1,
    fireflyBoost: 1.35,
  },
  dawn: {
    id: "dawn",
    labelDe: "Morgenlicht",
    labelEn: "Alpine Dawn",
    sky: {
      zenith: "#255748",
      high: "#528273",
      low: "#C4D6CA",
      lowWarm: "#F4CEB2",
      horizon: "#ECE3D2",
      horizonWarm: "#FAD7B0",
    },
    fog: "#EADCC7",
    sunColor: "#FFE5C4",
    sunCore: "#FFF6E3",
    sunIntensity: 2.15,
    hemiSky: "#FFF8EC",
    hemiGround: "#8EA694",
    hemiIntensity: 1.55,
    rimColor: "#F4D0A4",
    rimIntensity: 0.45,
    starOpacity: 0.18,
    fireflyBoost: 0.55,
  },
};
