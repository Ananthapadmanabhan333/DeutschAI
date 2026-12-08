import type { CefrLevel, LearnerInsights, Motivation, Progress } from "@/lib/api/queries";
import type { Quality } from "@/components/three/quality";
import type { CharacterMood } from "@/lib/simulators";

export type UniverseRealm =
  | "home-city"
  | "academy"
  | "grammar-room"
  | "vocab-apartment"
  | "tutor-chamber"
  | "progress-globe"
  | "mission-hub";

export type LearningRoomKind =
  | "grammar"
  | "vocabulary"
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "exam";

export interface UniverseSettings {
  cameraSensitivity: number; // 0.5 – 2.0
  highContrast: boolean;
  captionsEnabled: boolean;
  reducedMotionOverride: boolean;
  onboardingSeen: boolean;
}

export interface SpatialPortalNode {
  realm: UniverseRealm;
  href: string;
  label: string;
  subtitle: string;
  accent: string;
  also?: readonly string[];
}

export interface CampusBuildingSpec {
  level: CefrLevel;
  nameDe: string;
  nameEn: string;
  architecturalStyle: string;
  position: [number, number, number];
  height: number;
  width: number;
  depth: number;
  accentColor: string;
  glassColor: string;
  description: string;
  objective: string;
  rooms: readonly LearningRoomKind[];
}

export interface ApartmentVocabObject {
  id: string;
  environment: "apartment" | "food" | "transport" | "shopping" | "education" | "healthcare";
  article: "der" | "die" | "das";
  lemma: string;
  plural: string;
  meaningEn: string;
  cefr: CefrLevel;
  exampleDe: string;
  exampleEn: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  shape: "table" | "chair" | "lamp" | "window" | "door" | "bed" | "book" | "cup" | "bag" | "desk" | "medkit" | "ticket";
}

export interface UniverseMissionSpec {
  id: string;
  title: string;
  titleDe: string;
  location: string;
  cefr: CefrLevel;
  xpReward: number;
  objective: string;
  assessmentFocus: string;
  href: string;
  beaconPos: [number, number, number];
  accent: string;
}

export interface GlobeSatelliteNode {
  key: string;
  label: string;
  percent: number;
  orbitRadius: number;
  orbitAngle: number;
  elevation: number;
  color: string;
  href: string;
  detail: string;
}

export interface ProgressUniverseSnapshot {
  cefrLevel: CefrLevel;
  targetLevel: CefrLevel;
  overallPercent: number;
  lessonsCompleted: number;
  xpTotal: number;
  rankLevel: number;
  streakDays: number;
  vocabCount: number;
  satellites: GlobeSatelliteNode[];
  grammarTreeBranches: { label: string; level: CefrLevel; mastery: number; angle: number }[];
}

export interface SceneBudgetConfig {
  quality: Quality;
  dpr: [number, number];
  shadows: boolean;
  particles: number;
  fogFar: number;
}

export interface UniverseContextPayload {
  insights?: LearnerInsights;
  motivation?: Motivation;
  lessonProgress?: Progress[];
  vocabTotal?: number;
  vocabDue?: number;
  unresolvedMistakes?: number;
  currentLevel: CefrLevel;
  targetLevel: CefrLevel;
}

export interface NpcMoodPacket {
  id: string;
  mood: CharacterMood;
  speakingText?: string;
}
