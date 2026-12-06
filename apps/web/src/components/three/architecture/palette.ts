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
