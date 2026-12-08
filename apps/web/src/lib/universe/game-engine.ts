import {
  WORLD_BUILDINGS,
  WORLD_DISTRICTS,
  WORLD_HALF_EXTENT,
  districtAtPoint,
  loadOpenWorldSave,
  saveOpenWorldState,
  type DistrictId,
  type OpenWorldSaveState,
  type WorldBuilding,
} from "@/lib/open-world";
import {
  AIInteractionManager,
  AcademyManager,
  AssetManager,
  AudioManager,
  CameraControllerConfig,
  CharacterControllerConfig,
  EnvironmentManager,
  InteractionManager,
  LessonManager,
  MissionManager,
  NPCManager,
  ProgressManager,
  SceneManager,
  SpatialNavigationManager,
  WorldManager,
} from "./managers";

export type QualityProfile = "ultra" | "high" | "medium" | "low" | "mobile";

export interface QualityProfileSpec {
  id: QualityProfile;
  label: string;
  dpr: [number, number];
  shadows: boolean;
  bloom: boolean;
  vignette: boolean;
  particles: number;
  fogFar: number;
}

export const QUALITY_PROFILES: Record<QualityProfile, QualityProfileSpec> = {
  ultra: {
    id: "ultra",
    label: "Ultra (Bloom + Shadows)",
    dpr: [1, 2],
    shadows: true,
    bloom: true,
    vignette: true,
    particles: 160,
    fogFar: 185,
  },
  high: {
    id: "high",
    label: "High (Bloom)",
    dpr: [1, 1.75],
    shadows: true,
    bloom: true,
    vignette: false,
    particles: 120,
    fogFar: 160,
  },
  medium: {
    id: "medium",
    label: "Medium (Balanced)",
    dpr: [1, 1.5],
    shadows: false,
    bloom: false,
    vignette: false,
    particles: 72,
    fogFar: 135,
  },
  low: {
    id: "low",
    label: "Low (Max FPS)",
    dpr: [1, 1.15],
    shadows: false,
    bloom: false,
    vignette: false,
    particles: 36,
    fogFar: 100,
  },
  mobile: {
    id: "mobile",
    label: "Mobile 3D",
    dpr: [1, 1.25],
    shadows: false,
    bloom: false,
    vignette: false,
    particles: 32,
    fogFar: 95,
  },
};

export interface CafeMissionStep {
  step: number;
  title: string;
  instruction: string;
  npcLineDe: string;
  npcLineEn: string;
  options: {
    textDe: string;
    grammarTag: string;
    score: number;
    feedback: string;
  }[];
}

/**
 * Milestone 5 — Complete 6-Step Educational Café Mission ("ORDER FOOD"):
 * Real German educational progression with vocabulary, grammar, politeness & task scoring.
 */
export const CAFE_ORDER_MISSION: readonly CafeMissionStep[] = [
  {
    step: 1,
    title: "Enter Café Unter den Linden",
    instruction: "Greet the waiter politely in German when stepping into the café.",
    npcLineDe: "Guten Tag! Herzlich willkommen im Café Unter den Linden. Ein Tisch für eine Person?",
    npcLineEn: "Good day! Welcome to Café Unter den Linden. A table for one person?",
    options: [
      {
        textDe: "Guten Tag! Ja, gern einen Tisch am Fenster, bitte.",
        grammarTag: "Polite greeting + Akkusativ (einen Tisch)",
        score: 100,
        feedback: "Perfect! Accurate masculine accusative 'einen Tisch' with polite register.",
      },
      {
        textDe: "Hallo, ich will ein Tisch.",
        grammarTag: "Informal + Nominativ error",
        score: 60,
        feedback: "Understood, but use 'einen Tisch' (Akkusativ) and 'ich möchte / ich hätte gern' instead of 'ich will'.",
      },
    ],
  },
  {
    step: 2,
    title: "Read the German Menu",
    instruction: "Ask politely for the menu (die Speisekarte).",
    npcLineDe: "Sehr gern! Hier ist Ihr Platz. Möchten Sie schon die Speisekarte sehen?",
    npcLineEn: "Gladly! Here is your seat. Would you like to see the menu already?",
    options: [
      {
        textDe: "Ja, bitte! Könnte ich die Speisekarte haben?",
        grammarTag: "Konjunktiv II (Könnte) + die Speisekarte",
        score: 100,
        feedback: "Excellent! 'Könnte ich ... haben?' sounds naturally polite in Germany.",
      },
      {
        textDe: "Gib mir die Karte.",
        grammarTag: "Imperative (too direct)",
        score: 50,
        feedback: "Grammatically clear, but too abrupt for a German café—prefer 'Könnte ich bitte...'.",
      },
    ],
  },
  {
    step: 3,
    title: "Order Food & Coffee",
    instruction: "Order a cappuccino and an apple strudel (der Apfelstrudel).",
    npcLineDe: "Wissen Sie schon, was Sie bestellen möchten?",
    npcLineEn: "Do you already know what you would like to order?",
    options: [
      {
        textDe: "Ich hätte gern einen Cappuccino und ein Stück Apfelstrudel, bitte.",
        grammarTag: "Konjunktiv II + Akkusativ articles",
        score: 100,
        feedback: "Spot-on! 'Ich hätte gern einen Cappuccino' is the gold standard in German cafés.",
      },
      {
        textDe: "Ich nehme ein Cappuccino und Apfelstrudel.",
        grammarTag: "Missing accusative ending (-en)",
        score: 75,
        feedback: "Good verb ('Ich nehme'), remember masculine accusative: 'einen Cappuccino'.",
      },
    ],
  },
  {
    step: 4,
    title: "Clarify Dietary Preference",
    instruction: "Respond to the waiter's follow-up question about milk or cream.",
    npcLineDe: "Möchten Sie den Apfelstrudel mit Vanillesoße oder Sahne?",
    npcLineEn: "Would you like the apple strudel with vanilla sauce or whipped cream?",
    options: [
      {
        textDe: "Mit Vanillesoße, bitte — aber ohne Sahne.",
        grammarTag: "Dativ prepositions (mit / ohne)",
        score: 100,
        feedback: "Natural and concise! Great command of 'mit' and 'ohne'.",
      },
      {
        textDe: "Ja, Vanillesoße gut.",
        grammarTag: "Fragment",
        score: 65,
        feedback: "Clear meaning! Adding 'Mit Vanillesoße, bitte' makes it sound fluent.",
      },
    ],
  },
  {
    step: 5,
    title: "Ask About the Price",
    instruction: "Ask for the bill and check whether card payment is accepted.",
    npcLineDe: "Hat es Ihnen geschmeckt? Kann ich Ihnen noch etwas bringen?",
    npcLineEn: "Did you enjoy it? Can I bring you anything else?",
    options: [
      {
        textDe: "Es war köstlich! Die Rechnung, bitte. Kann ich mit Karte zahlen?",
        grammarTag: "Perfekt/Präteritum + Modal verb (kann)",
        score: 100,
        feedback: "Superb! Polite compliment plus natural payment request.",
      },
      {
        textDe: "Zahlen bitte. Karte?",
        grammarTag: "Telegraphic phrasing",
        score: 70,
        feedback: "Functional! Full sentence 'Kann ich mit Karte zahlen?' earns full fluency points.",
      },
    ],
  },
  {
    step: 6,
    title: "Complete the Conversation & Tip",
    instruction: "Round up the bill (€8.50 → €10) and say goodbye naturally.",
    npcLineDe: "Das macht zusammen acht Euro fünfzig, bitte.",
    npcLineEn: "That comes to eight euros fifty altogether, please.",
    options: [
      {
        textDe: "Machen Sie zehn Euro daraus. Vielen Dank und einen schönen Tag noch!",
        grammarTag: "Authentic German tipping idiom",
        score: 100,
        feedback: "Native-level German etiquette! 'Machen Sie ... daraus' is exactly how locals tip.",
      },
      {
        textDe: "Hier zehn Euro, tschüss.",
        grammarTag: "Casual register",
        score: 75,
        feedback: "Fine in casual spots, though 'Auf Wiedersehen / Schönen Tag noch' is warmer.",
      },
    ],
  },
];

const INTRO_SEEN_KEY = "deutschai.grandworld.intro.seen.v1";
const QUALITY_KEY = "deutschai.grandworld.quality.v1";

/** 20-Module Grand Open World Engine Exports */
export const DistrictManager = {
  districts: WORLD_DISTRICTS,
  buildings: WORLD_BUILDINGS,
  atPoint(x: number, z: number): DistrictId {
    return districtAtPoint(x, z).id;
  },
  buildingsInDistrict(districtId: DistrictId): WorldBuilding[] {
    return WORLD_BUILDINGS.filter((b) => b.districtId === districtId);
  },
};

export const PhysicsManager = {
  worldHalfExtent: WORLD_HALF_EXTENT,
  clampToWorld(x: number, z: number): [number, number] {
    const limit = WORLD_HALF_EXTENT - 4;
    return [Math.max(-limit, Math.min(limit, x)), Math.max(-limit, Math.min(limit, z))];
  },
  collidesWithBuilding(x: number, z: number, radius = 0.65): boolean {
    return WORLD_BUILDINGS.some((b) => {
      const hw = b.size[0] / 2 + radius;
      const hd = b.size[2] / 2 + radius;
      return Math.abs(x - b.position[0]) < hw && Math.abs(z - b.position[1]) < hd;
    });
  },
};

export const CharacterManager = {
  config: CharacterControllerConfig,
  outfits: [
    { id: "berlin-midnight", label: "Berlin Midnight", coat: "#1E2433", accent: "#38BDF8" },
    { id: "munich-gold", label: "Munich Gold", coat: "#151923", accent: "#D7B56D" },
    { id: "hamburg-violet", label: "Hamburg Violet", coat: "#1E1B3A", accent: "#A78BFA" },
    { id: "frankfurt-slate", label: "Frankfurt Slate", coat: "#27303F", accent: "#F4F7FB" },
  ] as const,
};

export const CameraManager = {
  config: CameraControllerConfig,
  /** Smooth cubic ease-out aerial-to-street camera interpolation for Scene 2 GTA Intro. */
  sampleIntroCurve(t: number, playerX: number, playerZ: number): { pos: [number, number, number]; lookAt: [number, number, number] } {
    const clamped = Math.max(0, Math.min(1, t));
    const ease = 1 - Math.pow(1 - clamped, 3);
    const startX = playerX + 32;
    const startY = 48;
    const startZ = playerZ + 40;
    const endX = playerX;
    const endY = 5.4;
    const endZ = playerZ + 8.8;
    return {
      pos: [
        startX + (endX - startX) * ease,
        startY + (endY - startY) * ease,
        startZ + (endZ - startZ) * ease,
      ],
      lookAt: [
        playerX + (1 - ease) * 6,
        1.5 + (1 - ease) * 5,
        playerZ - (1 - ease) * 4,
      ],
    };
  },
};

export const DialogueManager = AIInteractionManager;
export const AIManager = AIInteractionManager;

export const MapManager = {
  districts: WORLD_DISTRICTS,
  buildings: WORLD_BUILDINGS,
  normalizeToMapPercent(x: number, z: number): { left: number; top: number } {
    const span = WORLD_HALF_EXTENT * 2;
    return {
      left: Math.max(4, Math.min(96, ((x + WORLD_HALF_EXTENT) / span) * 100)),
      top: Math.max(4, Math.min(96, ((z + WORLD_HALF_EXTENT) / span) * 100)),
    };
  },
};

export const SaveManager = {
  load(accountId: string): OpenWorldSaveState {
    return loadOpenWorldSave(accountId);
  },
  save(accountId: string, state: OpenWorldSaveState): void {
    saveOpenWorldState(state, accountId);
  },
};

export const SpatialUIManager = {
  zIndexRanges: {
    inWorldLabel: [10, 0] as [number, number],
    hudOverlay: 30,
    pauseMenu: 50,
  },
};

export const GameEngine = {
  qualityProfiles: QUALITY_PROFILES,
  cafeMission: CAFE_ORDER_MISSION,
  loadQualityProfile(): QualityProfile {
    if (typeof window === "undefined") return "high";
    const saved = window.localStorage.getItem(QUALITY_KEY) as QualityProfile | null;
    if (saved && saved in QUALITY_PROFILES) return saved;
    const isTouch =
      typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    return isTouch ? "mobile" : "high";
  },
  saveQualityProfile(profile: QualityProfile): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(QUALITY_KEY, profile);
    } catch {
      // ignore
    }
  },
  hasSeenIntro(): boolean {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(INTRO_SEEN_KEY) === "1";
  },
  markIntroSeen(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // ignore
    }
  },
  resetIntro(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(INTRO_SEEN_KEY);
    } catch {
      // ignore
    }
  },
  modules: {
    WorldManager,
    SceneManager,
    EnvironmentManager,
    DistrictManager,
    AssetManager,
    CharacterManager,
    CameraManager,
    PhysicsManager,
    NPCManager,
    DialogueManager,
    InteractionManager,
    MissionManager,
    AcademyManager,
    LessonManager,
    AIManager,
    AudioManager,
    MapManager,
    ProgressManager,
    SaveManager,
    SpatialUIManager,
    SpatialNavigationManager,
  },
};
