/**
 * DeutschAI design tokens: the single source for colour, type, radius, shadow and motion.
 *
 * Direction: a premium European editorial learning experience. Warm ivory paper, deep emerald
 * for structure and actions (the sidebar, primary buttons, feature panels), champagne gold
 * for achievement (target level, streaks, XP, passes), terracotta as a warm counterpoint used
 * sparingly, and muted sage for selected and soft surfaces.
 */

/** Raw palette. Components use the semantic roles in `themes`, never these directly. */
export const palette = {
  // Brand (from the approved UI reference)
  emerald: "#173C30",
  emeraldDeep: "#102B23",
  ivory: "#F7F2E9",
  white: "#FFFFFF",
  terracotta: "#B85C38",
  gold: "#D7B56D",
  sage: "#DCE7DB",
  ink: "#202820",
  stone: "#77766F", // brand secondary text; fails AA on ivory, so text uses `stoneText`
  line: "#E9E2D7",
  // Derived for accessibility and states
  stoneText: "#66655E", // 5.2:1 on ivory, 4.6:1 on sage
  sandMuted: "#F0E9DD",
  inputLine: "#8E8778",
  emeraldRaised: "#22503F",
  emeraldMist: "#B7C4B9",
  goldInk: "#102B23",
  red: "#B42318",
  green: "#1D6B44",
  amber: "#8A5A00",
  // Dark theme
  forest: "#0F2620",
  forestSurface: "#163329",
  forestRaised: "#1B3A2F",
  forestNight: "#0A1D17",
  forestLine: "#2A4A3E",
  parchment: "#F2ECE0",
  lichen: "#AEB8AC",
  terracottaBright: "#E08A66",
  redBright: "#F2796A",
  greenBright: "#7FCB9C",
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
  /** Champagne gold: the target level, streaks, XP and passes. */
  stamp: string;
  stampForeground: string;
  /** Terracotta: a warm counterpoint (highlights, "new", spoken-word accents). Fills and
   * text on cards; on ivory only for large text and icons. */
  terracotta: string;
  terracottaForeground: string;
  /** The emerald navigation column and other emerald feature panels. */
  sidebar: string;
  sidebarForeground: string;
  sidebarMutedForeground: string;
  sidebarAccent: string;
  sidebarAccentForeground: string;
  sidebarBorder: string;
  sidebarRing: string;
  /** Hairlines between content. Decorative, so no contrast requirement. */
  border: string;
  /** Outlines of form controls: at least 3:1 against the card (WCAG 1.4.11). */
  input: string;
  ring: string;
}

export const themes: Record<"light" | "dark", ThemeColors> = {
  light: {
    background: palette.ivory,
    foreground: palette.ink,
    card: palette.white,
    cardForeground: palette.ink,
    popover: palette.white,
    popoverForeground: palette.ink,
    primary: palette.emerald,
    primaryForeground: palette.white,
    secondary: palette.sage,
    secondaryForeground: palette.emerald,
    muted: palette.sandMuted,
    mutedForeground: palette.stoneText,
    accent: palette.sage,
    accentForeground: palette.emerald,
    destructive: palette.red,
    destructiveForeground: palette.white,
    success: palette.green,
    successForeground: palette.white,
    warning: palette.amber,
    warningForeground: palette.white,
    stamp: palette.gold,
    stampForeground: palette.goldInk,
    terracotta: palette.terracotta,
    terracottaForeground: palette.white,
    sidebar: palette.emerald,
    sidebarForeground: "#F1ECE2",
    sidebarMutedForeground: palette.emeraldMist,
    sidebarAccent: palette.emeraldRaised,
    sidebarAccentForeground: palette.white,
    sidebarBorder: "#2A5446",
    sidebarRing: palette.gold,
    border: palette.line,
    input: palette.inputLine,
    ring: palette.emerald,
  },
  dark: {
    background: palette.forest,
    foreground: palette.parchment,
    card: palette.forestSurface,
    cardForeground: palette.parchment,
    popover: palette.forestRaised,
    popoverForeground: palette.parchment,
    primary: palette.sage,
    primaryForeground: palette.emeraldDeep,
    secondary: "#1F4236",
    secondaryForeground: "#D6E4D5",
    muted: palette.forestRaised,
    mutedForeground: palette.lichen,
    accent: "#1F4236",
    accentForeground: palette.parchment,
    destructive: palette.redBright,
    destructiveForeground: "#2A0703",
    success: palette.greenBright,
    successForeground: "#06200F",
    warning: palette.amberBright,
    warningForeground: "#241700",
    stamp: palette.gold,
    stampForeground: palette.goldInk,
    terracotta: palette.terracottaBright,
    terracottaForeground: "#1F0C04",
    sidebar: palette.forestNight,
    sidebarForeground: palette.parchment,
    sidebarMutedForeground: "#A7B5A9",
    sidebarAccent: "#183A2F",
    sidebarAccentForeground: palette.white,
    sidebarBorder: "#1C3A30",
    sidebarRing: palette.gold,
    border: palette.forestLine,
    input: "#6F8A7E",
    ring: palette.sage,
  },
};

/**
 * Two families. Playfair Display (a high-contrast transitional serif) for page titles and the
 * few display moments; Inter for everything people read and operate.
 */
export const fonts = {
  display: "Playfair Display",
  body: "Inter",
  /**
   * Static font files used on mobile (from @expo-google-fonts/inter and
   * @expo-google-fonts/playfair-display, loaded in the app's root layout).
   */
  native: {
    regular: "Inter_400Regular",
    medium: "Inter_500Medium",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
    headingSemibold: "PlayfairDisplay_600SemiBold",
    headingBold: "PlayfairDisplay_700Bold",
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
  xl: 18,
  full: 9999,
} as const;

/** Soft, emerald-tinted elevation. Surfaces lift by shadow plus a hairline, never shadow alone. */
export const shadows = {
  card: "0 1px 2px rgb(16 43 35 / 0.04), 0 6px 20px -12px rgb(16 43 35 / 0.18)",
  raised: "0 2px 4px rgb(16 43 35 / 0.05), 0 16px 40px -20px rgb(16 43 35 / 0.28)",
} as const;

/** Durations in milliseconds and the one easing curve, for every app. */
export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  /** Progress fills, counters and camera moves. */
  progress: 600,
  /** The one celebration per screen: level-up, lesson complete, achievement. */
  celebrate: 700,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
} as const;

/** The six CEFR levels in order, as drawn on the level ladder. */
export const cefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof cefrLevels)[number];
