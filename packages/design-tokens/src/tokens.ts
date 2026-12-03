/**
 * DeutschAI design tokens: the single source for colour, type, radius and motion.
 *
 * Direction: "exam form, not app candy". Cool paper and ink, one petrol action colour, and a
 * stamp yellow that is reserved for marking a learner's target level and passes. Never use
 * stamp yellow for decoration or as a second brand colour.
 */

/** Raw palette. Components use the semantic roles in `themes`, never these directly. */
export const palette = {
  paper: "#F5F6F3",
  white: "#FFFFFF",
  ink: "#18211F",
  slate: "#5B6763",
  line: "#DDE1DC",
  petrol: "#0B5D57",
  petrolDeep: "#08433F",
  petrolTint: "#E3ECE9",
  stamp: "#E3B23C",
  stampInk: "#2B2105",
  red: "#B42318",
  green: "#1D7348",
  amber: "#8A5A00",
  night: "#0F1513",
  nightSurface: "#161E1C",
  nightRaised: "#1C2623",
  nightLine: "#2A3431",
  mist: "#E8ECE9",
  fog: "#9DA9A4",
  petrolBright: "#5CC2B6",
  stampBright: "#E8BE55",
  redBright: "#F2796A",
  greenBright: "#62C793",
  amberBright: "#E6B65C",
} as const;

/** Semantic colour roles. Names follow shadcn/ui so its components work unchanged. */
export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  stamp: string;
  stampForeground: string;
  /** Hairlines between content. Decorative, so no contrast requirement. */
  border: string;
  /** Outlines of form controls: at least 3:1 against the card (WCAG 1.4.11). */
  input: string;
  ring: string;
}

export const themes: Record<"light" | "dark", ThemeColors> = {
  light: {
    background: palette.paper,
    foreground: palette.ink,
    card: palette.white,
    cardForeground: palette.ink,
    popover: palette.white,
    popoverForeground: palette.ink,
    primary: palette.petrol,
    primaryForeground: palette.white,
    secondary: palette.petrolTint,
    secondaryForeground: palette.petrolDeep,
    muted: "#ECEEEA",
    mutedForeground: palette.slate,
    accent: palette.petrolTint,
    accentForeground: palette.ink,
    destructive: palette.red,
    destructiveForeground: palette.white,
    success: palette.green,
    successForeground: palette.white,
    warning: palette.amber,
    warningForeground: palette.white,
    stamp: palette.stamp,
    stampForeground: palette.stampInk,
    border: palette.line,
    input: "#858F8A",
    ring: palette.petrol,
  },
  dark: {
    background: palette.night,
    foreground: palette.mist,
    card: palette.nightSurface,
    cardForeground: palette.mist,
    popover: palette.nightRaised,
    popoverForeground: palette.mist,
    primary: palette.petrolBright,
    primaryForeground: "#06201D",
    secondary: "#1D2D2A",
    secondaryForeground: "#CDE5E0",
    muted: "#1A2320",
    mutedForeground: palette.fog,
    accent: "#1D2D2A",
    accentForeground: palette.mist,
    destructive: palette.redBright,
    destructiveForeground: "#2A0703",
    success: palette.greenBright,
    successForeground: "#06200F",
    warning: palette.amberBright,
    warningForeground: "#241700",
    stamp: palette.stampBright,
    stampForeground: palette.stampInk,
    border: palette.nightLine,
    input: "#68756F",
    ring: palette.petrolBright,
  },
};

/**
 * One family, Archivo, using its width axis: semi-condensed for headings (the voice of German
 * signage and official forms), normal width for reading.
 */
export const fonts = {
  family: "Archivo",
  headingWidth: 82,
  bodyWidth: 100,
  /**
   * Static font files used on mobile, where variable axes are not available. Headings use
   * Archivo Narrow, the family's own narrow companion, in place of the semi-condensed width.
   */
  native: {
    regular: "Archivo_400Regular",
    medium: "Archivo_500Medium",
    semibold: "Archivo_600SemiBold",
    bold: "Archivo_700Bold",
    headingSemibold: "ArchivoNarrow_600SemiBold",
    headingBold: "ArchivoNarrow_700Bold",
  },
} as const;

/** Major-third scale (1.25) from a 16px body. Sizes in px; line heights as multipliers. */
export const typeScale = {
  xs: { size: 12, lineHeight: 1.5 },
  sm: { size: 14, lineHeight: 1.5 },
  base: { size: 16, lineHeight: 1.55 },
  lg: { size: 20, lineHeight: 1.4 },
  xl: { size: 25, lineHeight: 1.25 },
  "2xl": { size: 31, lineHeight: 1.15 },
  "3xl": { size: 39, lineHeight: 1.1 },
  "4xl": { size: 49, lineHeight: 1.05 },
  "5xl": { size: 61, lineHeight: 1 },
} as const;

/** Radius follows hierarchy: small controls are tighter than the surfaces that hold them. */
export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 20,
  full: 9999,
} as const;

export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
} as const;

/** The six CEFR levels in order, as drawn on the level ladder. */
export const cefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof cefrLevels)[number];
