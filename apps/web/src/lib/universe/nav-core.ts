import type { SpatialPortalNode, UniverseRealm, UniverseSettings } from "./types";

const SETTINGS_KEY = "deutschai.universe.settings.v1";

export const DEFAULT_UNIVERSE_SETTINGS: UniverseSettings = {
  cameraSensitivity: 1,
  highContrast: false,
  captionsEnabled: true,
  reducedMotionOverride: false,
  onboardingSeen: false,
};

/** SpatialNavigationManager: Lightweight holographic portal routing across all 3D realms. */
export const SPATIAL_PORTALS: readonly SpatialPortalNode[] = [
  {
    realm: "home-city",
    href: "/dashboard",
    label: "3D City Hub",
    subtitle: "Home World",
    accent: "#38BDF8",
    also: ["/world/city", "/play"],
  },
  {
    realm: "academy",
    href: "/courses",
    label: "3D Academy",
    subtitle: "A1–C2 Campus",
    accent: "#D7B56D",
    also: ["/academy", "/lessons", "/courses/map"],
  },
  {
    realm: "grammar-room",
    href: "/grammar",
    label: "Grammar Room",
    subtitle: "3D Structures",
    accent: "#8B5CF6",
    also: ["/lab"],
  },
  {
    realm: "vocab-apartment",
    href: "/vocabulary",
    label: "Vocab 3D",
    subtitle: "Apartment & Rooms",
    accent: "#3B82F6",
    also: ["/vocabulary/rooms", "/review"],
  },
  {
    realm: "tutor-chamber",
    href: "/tutor",
    label: "AI Tutor 3D",
    subtitle: "Hologram Studio",
    accent: "#A78BFA",
  },
  {
    realm: "progress-globe",
    href: "/progress",
    label: "Progress Globe",
    subtitle: "Profile & Mastery",
    accent: "#D7B56D",
    also: ["/achievements", "/history", "/mistakes"],
  },
  {
    realm: "mission-hub",
    href: "/world",
    label: "Missions",
    subtitle: "Live Scenarios",
    accent: "#38BDF8",
    also: ["/practice", "/speaking", "/listening", "/writing", "/exams"],
  },
];

export const SpatialNavigationManager = {
  portals: SPATIAL_PORTALS,
  resolveRealm(pathname: string | null): UniverseRealm {
    if (!pathname) return "home-city";
    for (const p of SPATIAL_PORTALS) {
      const targets = [p.href, ...(p.also ?? [])];
      if (targets.some((t) => pathname === t || pathname.startsWith(`${t}/`))) {
        return p.realm;
      }
    }
    return "home-city";
  },
  isPortalActive(pathname: string | null, portal: SpatialPortalNode): boolean {
    if (!pathname) return false;
    return [portal.href, ...(portal.also ?? [])].some(
      (href) => pathname === href || pathname.startsWith(`${href}/`),
    );
  },
};

/** WorldManager: Persists spatial preferences & onboarding state locally. */
export const WorldManager = {
  loadSettings(): UniverseSettings {
    if (typeof window === "undefined") return DEFAULT_UNIVERSE_SETTINGS;
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return DEFAULT_UNIVERSE_SETTINGS;
      return { ...DEFAULT_UNIVERSE_SETTINGS, ...(JSON.parse(raw) as Partial<UniverseSettings>) };
    } catch {
      return DEFAULT_UNIVERSE_SETTINGS;
    }
  },
  saveSettings(next: UniverseSettings): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota failures
    }
  },
};
