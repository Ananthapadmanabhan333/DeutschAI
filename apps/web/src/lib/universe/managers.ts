import { playCue, type Cue } from "@/lib/feedback";
import { startSoundscape, stopSoundscape } from "@/lib/soundscape";
import { WORLD_MISSIONS, WORLD_NPCS, type WorldNpc } from "@/lib/open-world";
import type { Quality } from "@/components/three/quality";
import type { CharacterMood } from "@/lib/simulators";

import type {
  ApartmentVocabObject,
  CampusBuildingSpec,
  GlobeSatelliteNode,
  LearningRoomKind,
  NpcMoodPacket,
  ProgressUniverseSnapshot,
  SceneBudgetConfig,
  SpatialPortalNode,
  UniverseContextPayload,
  UniverseMissionSpec,
  UniverseRealm,
  UniverseSettings,
} from "./types";

const SETTINGS_KEY = "deutschai.universe.settings.v1";

export const DEFAULT_UNIVERSE_SETTINGS: UniverseSettings = {
  cameraSensitivity: 1,
  highContrast: false,
  captionsEnabled: true,
  reducedMotionOverride: false,
  onboardingSeen: false,
};

/** 1. SpatialNavigationManager: Holographic portal routing across all 3D realms. */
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

/** 2. WorldManager: Persists spatial preferences, onboarding state, and active realm metadata. */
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

/** 3. SceneManager: Adaptive desktop/mobile LOD & streaming budgets without dropping 3D. */
export const SceneManager = {
  budgetFor(quality: Quality, isMobile: boolean): SceneBudgetConfig {
    if (quality === "low" || isMobile) {
      return {
        quality: "low",
        dpr: [1, 1.25],
        shadows: false,
        particles: 36,
        fogFar: 95,
      };
    }
    if (quality === "medium") {
      return {
        quality: "medium",
        dpr: [1, 1.5],
        shadows: false,
        particles: 72,
        fogFar: 135,
      };
    }
    return {
      quality: "high",
      dpr: [1, 2],
      shadows: true,
      particles: 120,
      fogFar: 175,
    };
  },
};

/** 4. EnvironmentManager: Classic Deep Forest Emerald & Champagne Gold lighting palettes across 3D realms. */
export const EnvironmentManager = {
  palette: {
    charcoal: "#0A1C16",
    graphite: "#132E25",
    graphiteLight: "#173C30",
    electricBlue: "#10B981",
    cyan: "#5EEAD4",
    violet: "#34D399",
    iceWhite: "#F5F7F2",
    champagneGold: "#EAC36F",
  } as const,
  skyForRealm(realm: UniverseRealm): { bg: string; fog: string; key: string; rim: string } {
    switch (realm) {
      case "academy":
        return { bg: "#0A1C16", fog: "#122E25", key: "#EAC36F", rim: "#10B981" };
      case "grammar-room":
        return { bg: "#0B1E18", fog: "#133228", key: "#34D399", rim: "#EAC36F" };
      case "vocab-apartment":
        return { bg: "#0D211B", fog: "#15362B", key: "#F4D6A0", rim: "#10B981" };
      case "tutor-chamber":
        return { bg: "#091914", fog: "#112B23", key: "#5EEAD4", rim: "#EAC36F" };
      case "progress-globe":
        return { bg: "#081712", fog: "#102820", key: "#EAC36F", rim: "#10B981" };
      default:
        return { bg: "#0A1C16", fog: "#122E25", key: "#EAC36F", rim: "#34D399" };
    }
  },
};

/** 5. AcademyManager: 6 distinct 3D CEFR campus pavilions (A1–C2) & 7 enterable room types. */
export const CAMPUS_BUILDINGS: readonly CampusBuildingSpec[] = [
  {
    level: "A1",
    nameDe: "A1 · Haus der Grundlagen",
    nameEn: "Beginner Pavilion",
    architecturalStyle: "Glass & Graphite Timber Atrium",
    position: [-14, 0, 6],
    height: 4.8,
    width: 4.6,
    depth: 4.2,
    accentColor: "#38BDF8",
    glassColor: "#1D4ED8",
    description: "Alphabet, greetings, food, shopping, daily routine & core V2 sentence order.",
    objective: "Build everyday survival German and master Nominativ + Akkusativ basics.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
  {
    level: "A2",
    nameDe: "A2 · Verkehrs- & Alltagsforum",
    nameEn: "Elementary Hall",
    architecturalStyle: "Steel Arch & Illuminated Colonnade",
    position: [-6, 0, -4],
    height: 5.8,
    width: 4.8,
    depth: 4.4,
    accentColor: "#3B82F6",
    glassColor: "#2563EB",
    description: "Travel, appointments, housing, professions & Perfekt past-tense storytelling.",
    objective: "Communicate confidently across German transit, clinics, shops and past events.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
  {
    level: "B1",
    nameDe: "B1 · Kultur- & Debattensaal",
    nameEn: "Intermediate Rotunda",
    architecturalStyle: "Neo-Classical Graphite Rotunda",
    position: [3, 0, -8],
    height: 6.8,
    width: 5.2,
    depth: 4.8,
    accentColor: "#8B5CF6",
    glassColor: "#6D28D9",
    description: "Subordinate clauses (weil, obwohl, dass), Präteritum, formal emails & Goethe B1.",
    objective: "Express nuanced opinions, defend arguments, and navigate independent German life.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
  {
    level: "B2",
    nameDe: "B2 · Wirtschaftsturm",
    nameEn: "Upper-Intermediate Tower",
    architecturalStyle: "Cantilevered Obsidian & Glass Tower",
    position: [12, 0, -3],
    height: 8.2,
    width: 4.8,
    depth: 4.8,
    accentColor: "#A78BFA",
    glassColor: "#7C3AED",
    description: "Executive communication, Konjunktiv II, passive voice, technical & media fluency.",
    objective: "Operate fluently in German workplaces, negotiations and TestDaF / Goethe B2.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
  {
    level: "C1",
    nameDe: "C1 · Forschungsbibliothek",
    nameEn: "Advanced Research Library",
    architecturalStyle: "Monumental Glass Cube & Gold Spire",
    position: [11, 0, 8],
    height: 9.2,
    width: 5.4,
    depth: 4.8,
    accentColor: "#D7B56D",
    glassColor: "#B45309",
    description: "Academic writing, Nominalstil, Partizipialattribute, lectures & DSH / C1 Hochschule.",
    objective: "Synthesize complex academic texts and present structured German research.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
  {
    level: "C2",
    nameDe: "C2 · Große Akademie",
    nameEn: "Proficiency Citadel",
    architecturalStyle: "Crowned Midnight Spire & Observatory",
    position: [-2, 0, 11],
    height: 10.6,
    width: 5.6,
    depth: 5.6,
    accentColor: "#F4F7FB",
    glassColor: "#D7B56D",
    description: "Rhetoric, idioms, literary & legal register, and Goethe-Zertifikat C2 (GDS) mastery.",
    objective: "Command near-native precision, subtlety, humor and spontaneous German discourse.",
    rooms: ["grammar", "vocabulary", "listening", "speaking", "reading", "writing", "exam"],
  },
];

export const ROOM_DIRECTORY: Record<
  LearningRoomKind,
  { label: string; labelDe: string; href: string; desc: string }
> = {
  grammar: {
    label: "Grammar Class",
    labelDe: "Grammatik-Raum",
    href: "/grammar",
    desc: "3D sentence structures, article pillars & case visualization.",
  },
  vocabulary: {
    label: "Vocabulary Studio",
    labelDe: "Wortschatz-Atelier",
    href: "/vocabulary",
    desc: "3D apartment & city object inspection with audio & plurals.",
  },
  listening: {
    label: "Listening Lab",
    labelDe: "Hörlabor",
    href: "/listening",
    desc: "Spatial German audio dialogues & comprehension checks.",
  },
  speaking: {
    label: "Speaking Room",
    labelDe: "Sprechstudio",
    href: "/speaking",
    desc: "Live voice interaction & AI dialogue partner.",
  },
  reading: {
    label: "Reading Library",
    labelDe: "Lesesaal",
    href: "/academy",
    desc: "Interactive CEFR passages with contextual vocabulary.",
  },
  writing: {
    label: "Writing Studio",
    labelDe: "Schreibwerkstatt",
    href: "/writing",
    desc: "Spatial German composition with live AI rubric feedback.",
  },
  exam: {
    label: "Examination Centre",
    labelDe: "Prüfungszentrum",
    href: "/exams",
    desc: "Timed Goethe, telc & TestDaF simulations.",
  },
};

export const AcademyManager = {
  buildings: CAMPUS_BUILDINGS,
  rooms: ROOM_DIRECTORY,
  byLevel(level: CampusBuildingSpec["level"]) {
    return CAMPUS_BUILDINGS.find((b) => b.level === level) ?? CAMPUS_BUILDINGS[0]!;
  },
};

/** 6. LessonManager: Interactive 3D Apartment & Multi-Environment Vocabulary Catalog. */
export const APARTMENT_VOCAB_OBJECTS: readonly ApartmentVocabObject[] = [
  // 3D Apartment (Household)
  {
    id: "tisch",
    environment: "apartment",
    article: "der",
    lemma: "Tisch",
    plural: "die Tische",
    meaningEn: "table",
    cefr: "A1",
    exampleDe: "Der Tisch steht in der Mitte des Wohnzimmers.",
    exampleEn: "The table stands in the middle of the living room.",
    position: [0, 0.45, 0.4],
    size: [2.2, 0.9, 1.3],
    color: "#8B5E3C",
    shape: "table",
  },
  {
    id: "stuhl",
    environment: "apartment",
    article: "der",
    lemma: "Stuhl",
    plural: "die Stühle",
    meaningEn: "chair",
    cefr: "A1",
    exampleDe: "Bitte nimm Platz auf dem Stuhl am Fenster.",
    exampleEn: "Please take a seat on the chair by the window.",
    position: [-1.75, 0.5, 0.4],
    size: [0.75, 1.0, 0.75],
    color: "#3B82F6",
    shape: "chair",
  },
  {
    id: "lampe",
    environment: "apartment",
    article: "die",
    lemma: "Lampe",
    plural: "die Lampen",
    meaningEn: "lamp",
    cefr: "A1",
    exampleDe: "Die Lampe gibt ein warmes, goldenes Licht.",
    exampleEn: "The lamp gives off a warm, golden light.",
    position: [2.4, 1.1, -1.6],
    size: [0.55, 2.2, 0.55],
    color: "#D7B56D",
    shape: "lamp",
  },
  {
    id: "fenster",
    environment: "apartment",
    article: "das",
    lemma: "Fenster",
    plural: "die Fenster",
    meaningEn: "window",
    cefr: "A1",
    exampleDe: "Ich öffne das Fenster für frische Berliner Luft.",
    exampleEn: "I open the window for fresh Berlin air.",
    position: [0, 1.9, -2.9],
    size: [2.8, 1.8, 0.18],
    color: "#38BDF8",
    shape: "window",
  },
  {
    id: "tuer",
    environment: "apartment",
    article: "die",
    lemma: "Tür",
    plural: "die Türen",
    meaningEn: "door",
    cefr: "A1",
    exampleDe: "Schließ bitte die Tür, es ist draußen kalt.",
    exampleEn: "Please close the door, it is cold outside.",
    position: [-3.4, 1.3, -1.2],
    size: [0.22, 2.6, 1.3],
    color: "#A78BFA",
    shape: "door",
  },
  {
    id: "bett",
    environment: "apartment",
    article: "das",
    lemma: "Bett",
    plural: "die Betten",
    meaningEn: "bed",
    cefr: "A1",
    exampleDe: "Nach dem Deutschkurs gehe ich früh ins Bett.",
    exampleEn: "After the German class I go to bed early.",
    position: [2.8, 0.4, 1.6],
    size: [1.8, 0.7, 2.2],
    color: "#6366F1",
    shape: "bed",
  },
  {
    id: "buch",
    environment: "apartment",
    article: "das",
    lemma: "Buch",
    plural: "die Bücher",
    meaningEn: "book",
    cefr: "A1",
    exampleDe: "Das Buch über deutsche Geschichte liegt auf dem Tisch.",
    exampleEn: "The book about German history lies on the table.",
    position: [0.45, 1.0, 0.3],
    size: [0.55, 0.16, 0.72],
    color: "#D7B56D",
    shape: "book",
  },
  // Food & Café
  {
    id: "kaffee",
    environment: "food",
    article: "der",
    lemma: "Kaffee",
    plural: "die Kaffees",
    meaningEn: "coffee",
    cefr: "A1",
    exampleDe: "Ich hätte gern einen Kaffee mit Hafermilch.",
    exampleEn: "I would like a coffee with oat milk.",
    position: [-1.2, 0.9, 0.4],
    size: [0.45, 0.55, 0.45],
    color: "#D7B56D",
    shape: "cup",
  },
  {
    id: "brot",
    environment: "food",
    article: "das",
    lemma: "Brot",
    plural: "die Brote",
    meaningEn: "bread",
    cefr: "A1",
    exampleDe: "In der Bäckerei kaufen wir frisches Vollkornbrot.",
    exampleEn: "At the bakery we buy fresh whole-grain bread.",
    position: [0.6, 0.9, 0.2],
    size: [0.9, 0.45, 0.6],
    color: "#B87333",
    shape: "book",
  },
  // Transport
  {
    id: "fahrkarte",
    environment: "transport",
    article: "die",
    lemma: "Fahrkarte",
    plural: "die Fahrkarten",
    meaningEn: "transit ticket",
    cefr: "A2",
    exampleDe: "Ich kaufe eine Fahrkarte nach München am Automaten.",
    exampleEn: "I buy a ticket to Munich at the ticket machine.",
    position: [-0.8, 1.1, 0],
    size: [0.8, 0.5, 0.14],
    color: "#38BDF8",
    shape: "ticket",
  },
  // Shopping
  {
    id: "tasche",
    environment: "shopping",
    article: "die",
    lemma: "Tasche",
    plural: "die Taschen",
    meaningEn: "bag",
    cefr: "A1",
    exampleDe: "Brauchen Sie eine Tasche für Ihren Einkauf?",
    exampleEn: "Do you need a bag for your shopping?",
    position: [1.1, 0.7, 0.5],
    size: [0.7, 0.9, 0.45],
    color: "#8B5CF6",
    shape: "bag",
  },
  // Education
  {
    id: "schreibtisch",
    environment: "education",
    article: "der",
    lemma: "Schreibtisch",
    plural: "die Schreibtische",
    meaningEn: "study desk",
    cefr: "A2",
    exampleDe: "Auf meinem Schreibtisch stehen Laptop und Wörterbuch.",
    exampleEn: "On my desk are my laptop and dictionary.",
    position: [0, 0.5, -0.4],
    size: [2.1, 0.95, 1.0],
    color: "#3B82F6",
    shape: "desk",
  },
  // Healthcare
  {
    id: "rezept",
    environment: "healthcare",
    article: "das",
    lemma: "Rezept",
    plural: "die Rezepte",
    meaningEn: "prescription",
    cefr: "B1",
    exampleDe: "Die Ärztin stellt mir ein Rezept für die Apotheke aus.",
    exampleEn: "The doctor writes me a prescription for the pharmacy.",
    position: [0, 0.85, 0.3],
    size: [0.9, 0.55, 0.7],
    color: "#38BDF8",
    shape: "medkit",
  },
];

export const LessonManager = {
  apartmentObjects: APARTMENT_VOCAB_OBJECTS,
  objectsForEnvironment(env: ApartmentVocabObject["environment"]) {
    return APARTMENT_VOCAB_OBJECTS.filter((o) => o.environment === env);
  },
};

/** 7. MissionManager: 7 Real-World German Missions mapped to live interiors & AI scenarios. */
export const UNIVERSE_MISSIONS: readonly UniverseMissionSpec[] = [
  {
    id: "m-cafe",
    title: "Order Food in a German Café",
    titleDe: "Im Café bestellen",
    location: "Café Unter den Linden · Altstadt",
    cefr: "A1",
    xpReward: 75,
    objective: "Greet the barista, order coffee & pastries politely with 'Ich hätte gern...', and pay.",
    assessmentFocus: "Polite requests (Konjunktiv II), Akkusativ articles, numbers & prices",
    href: "/world/cafe",
    beaconPos: [-6, 0.5, 4],
    accent: "#D7B56D",
  },
  {
    id: "m-station",
    title: "Purchase a Railway Ticket",
    titleDe: "Fahrkarte am Hauptbahnhof",
    location: "Hauptbahnhof · Verkehrsknoten",
    cefr: "A2",
    xpReward: 90,
    objective: "Ask for the next ICE departure, check the platform (Gleis), and buy a return ticket.",
    assessmentFocus: "Time expressions, W-Fragen, modal verbs (müssen / können)",
    href: "/world/station",
    beaconPos: [-2, 0.5, -5],
    accent: "#38BDF8",
  },
  {
    id: "m-apartment",
    title: "Find an Apartment in Berlin",
    titleDe: "Wohnungssuche & Besichtigung",
    location: "Wohnviertel · Residential District",
    cefr: "A2",
    xpReward: 100,
    objective: "Inspect rooms & furniture, ask about Warmmiete & Kaution, and introduce yourself to the landlord.",
    assessmentFocus: "Household nouns, Wechselpräpositionen (in, auf, neben), Dativ/Akkusativ",
    href: "/vocabulary",
    beaconPos: [-9, 0.5, -2],
    accent: "#8B5CF6",
  },
  {
    id: "m-university",
    title: "Attend a University Lecture",
    titleDe: "Seminar an der Universität",
    location: "Humboldt Campus · Bildungscampus",
    cefr: "C1",
    xpReward: 130,
    objective: "Follow an academic discussion, ask a clarifying question, and summarize a thesis.",
    assessmentFocus: "Academic connectors (dennoch, insofern), Nominalstil & polite interruption",
    href: "/world/university",
    beaconPos: [5, 0.5, -6],
    accent: "#A78BFA",
  },
  {
    id: "m-interview",
    title: "Participate in a Job Interview",
    titleDe: "Vorstellungsgespräch im Büro",
    location: "Finanz- & Büroviertel · Berlin Office",
    cefr: "B2",
    xpReward: 125,
    objective: "Present your experience, explain strengths, and answer workplace scenario questions.",
    assessmentFocus: "Formal Sie register, subordinate clauses (weil/obwohl), professional vocabulary",
    href: "/world/office",
    beaconPos: [9, 0.5, 0],
    accent: "#3B82F6",
  },
  {
    id: "m-doctor",
    title: "Visit a Doctor & Pharmacy",
    titleDe: "Beim Arzt & in der Apotheke",
    location: "Klinik & Apotheke · Healthcare Quarter",
    cefr: "B1",
    xpReward: 110,
    objective: "Describe symptoms clearly, understand dosage instructions, and pick up your Rezept.",
    assessmentFocus: "Health vocabulary, Perfekt & modal verbs (sollen / dürfen)",
    href: "/world/clinic",
    beaconPos: [6, 0.5, 6],
    accent: "#38BDF8",
  },
  {
    id: "m-neighbour",
    title: "Have a Conversation with a Neighbour",
    titleDe: "Gespräch mit der Nachbarin",
    location: "Wohnviertel Plaza · Open-World City",
    cefr: "A1",
    xpReward: 70,
    objective: "Exchange greetings, talk about your week, and coordinate a parcel pickup.",
    assessmentFocus: "Everyday small talk, separable verbs, friendly Sie/du register",
    href: "/world/city",
    beaconPos: [-4, 0.5, 8],
    accent: "#D7B56D",
  },
];

export const MissionManager = {
  missions: UNIVERSE_MISSIONS,
  worldMissions: WORLD_MISSIONS,
  byId(id: string) {
    return UNIVERSE_MISSIONS.find((m) => m.id === id) ?? UNIVERSE_MISSIONS[0]!;
  },
};

/** 8. NPCManager: Tracks city NPCs & AI Tutor mood state. */
export const NPCManager = {
  residents: WORLD_NPCS,
  byId(id: string): WorldNpc | undefined {
    return WORLD_NPCS.find((n) => n.id === id);
  },
  createMoodPacket(id: string, mood: CharacterMood, speakingText?: string): NpcMoodPacket {
    return { id, mood, speakingText };
  },
};

/** 9. InteractionManager: Unified raycast & keyboard selection helper. */
export const InteractionManager = {
  cycleIndex(current: number, delta: number, length: number): number {
    if (length <= 0) return 0;
    return (current + delta + length) % length;
  },
};

/** 10. AIInteractionManager: Mode definitions bridging 3D Tutor/NPCs to live FastAPI SSE. */
export const AIInteractionManager = {
  modes: [
    {
      id: "learning" as const,
      label: "Learning Mode",
      desc: "Immediate grammar corrections, English explanations & sentence upgrades.",
    },
    {
      id: "immersion" as const,
      label: "Immersion Mode",
      desc: "Natural uninterrupted German dialogue with post-session feedback debrief.",
    },
  ],
};

/** 11. ProgressManager: Transforms real backend records into 3D Progress Globe & Mastery Tree data. */
export const ProgressManager = {
  buildSnapshot(ctx: UniverseContextPayload): ProgressUniverseSnapshot {
    const lessonsCompleted =
      ctx.insights?.activity.lessons_completed ??
      (ctx.lessonProgress ?? []).filter((p) => p.status === "completed").length;
    const remaining = ctx.insights?.forecast.remaining_lessons ?? 0;
    const total = Math.max(lessonsCompleted + remaining, 1);
    const overallPercent = Math.min(100, Math.round((lessonsCompleted / total) * 100));

    const skillMap = new Map((ctx.insights?.skills ?? []).map((s) => [s.key, s.estimate_percent]));
    const vocabTotal = ctx.vocabTotal ?? 0;
    const vocabDue = ctx.vocabDue ?? 0;
    const vocabPct =
      vocabTotal > 0 ? Math.max(10, Math.round(((vocabTotal - vocabDue) / vocabTotal) * 100)) : 12;
    const grammarPct = Math.max(15, Math.min(100, 100 - (ctx.unresolvedMistakes ?? 0) * 9));

    const satellites: GlobeSatelliteNode[] = [
      {
        key: "grammar",
        label: "Grammar",
        percent: grammarPct,
        orbitRadius: 3.1,
        orbitAngle: 0,
        elevation: 0.65,
        color: "#8B5CF6",
        href: "/grammar",
        detail: `${ctx.unresolvedMistakes ?? 0} open grammar focus items`,
      },
      {
        key: "vocabulary",
        label: "Vocabulary",
        percent: vocabPct,
        orbitRadius: 3.3,
        orbitAngle: Math.PI / 3,
        elevation: -0.35,
        color: "#D7B56D",
        href: "/vocabulary",
        detail: `${vocabTotal} tracked words · ${vocabDue} due`,
      },
      {
        key: "speaking",
        label: "Speaking",
        percent: skillMap.get("speaking") ?? 0,
        orbitRadius: 3.0,
        orbitAngle: (2 * Math.PI) / 3,
        elevation: 0.45,
        color: "#38BDF8",
        href: "/speaking",
        detail: skillMap.get("speaking") != null ? "Live pronunciation score" : "Ready for first session",
      },
      {
        key: "listening",
        label: "Listening",
        percent: skillMap.get("listening") ?? 0,
        orbitRadius: 3.25,
        orbitAngle: Math.PI,
        elevation: -0.5,
        color: "#3B82F6",
        href: "/listening",
        detail: skillMap.get("listening") != null ? "Dialogue comprehension" : "Ready for audio lab",
      },
      {
        key: "reading",
        label: "Reading",
        percent: skillMap.get("reading") ?? 0,
        orbitRadius: 3.05,
        orbitAngle: (4 * Math.PI) / 3,
        elevation: 0.55,
        color: "#A78BFA",
        href: "/courses",
        detail: skillMap.get("reading") != null ? "Text comprehension" : "Complete reading lessons",
      },
      {
        key: "writing",
        label: "Writing",
        percent: skillMap.get("writing") ?? 0,
        orbitRadius: 3.2,
        orbitAngle: (5 * Math.PI) / 3,
        elevation: -0.25,
        color: "#D7B56D",
        href: "/writing",
        detail: skillMap.get("writing") != null ? "Rubric-assessed texts" : "Submit first text",
      },
    ];

    const grammarTreeBranches: ProgressUniverseSnapshot["grammarTreeBranches"] = [
      { label: "Articles & Gender", level: "A1", mastery: Math.min(100, grammarPct), angle: 0 },
      { label: "Cases (Nom/Akk/Dat)", level: "A2", mastery: Math.max(12, grammarPct - 8), angle: 1.05 },
      { label: "Verb Position (V2)", level: "A2", mastery: Math.max(15, grammarPct - 4), angle: 2.1 },
      { label: "Perfekt & Präteritum", level: "B1", mastery: Math.max(10, grammarPct - 15), angle: 3.15 },
      { label: "Nebensätze & Konjunktiv", level: "B2", mastery: Math.max(8, grammarPct - 24), angle: 4.2 },
      { label: "Nominalstil & Rhetoric", level: "C1", mastery: Math.max(5, grammarPct - 35), angle: 5.25 },
    ];

    return {
      cefrLevel: ctx.currentLevel,
      targetLevel: ctx.targetLevel,
      overallPercent,
      lessonsCompleted,
      xpTotal: ctx.motivation?.xp_total ?? 0,
      rankLevel: ctx.motivation?.level?.level ?? 1,
      streakDays: ctx.motivation?.streak.current ?? 0,
      vocabCount: vocabTotal,
      satellites,
      grammarTreeBranches,
    };
  },
};

/** 12. AssetManager: Shared procedural PBR material presets for crisp, lightweight 3D rendering. */
export const AssetManager = {
  materials: {
    obsidianMetal: { color: "#151923", metalness: 0.72, roughness: 0.28 },
    graphiteStone: { color: "#1E2433", metalness: 0.18, roughness: 0.76 },
    electricGlass: { color: "#38BDF8", metalness: 0.35, roughness: 0.12 },
    violetGlow: { color: "#8B5CF6", metalness: 0.2, roughness: 0.2 },
    champagneGold: { color: "#D7B56D", metalness: 0.85, roughness: 0.22 },
  } as const,
};

/** 13. AudioManager: Unified Web Speech German TTS, ambient soundscapes, and tactile cues. */
export const AudioManager = {
  playCue(cue: Cue) {
    playCue(cue);
  },
  speakGerman(text: string, rate = 0.92) {
    if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE";
    u.rate = rate;
    window.speechSynthesis.speak(u);
  },
  startAmbient(preset: "cafe" | "station" | "supermarket" | "university" | "office" | "clinic") {
    startSoundscape(preset);
  },
  stopAmbient() {
    stopSoundscape();
  },
};

/** 14 & 15. CharacterController & CameraController configuration constants. */
export const CharacterControllerConfig = {
  walkSpeed: 6.4,
  sprintSpeed: 11.2,
  driveSpeed: 22.0,
  jumpVelocity: 7.4,
} as const;

export const CameraControllerConfig = {
  defaultFov: 50,
  minDistance: 4.5,
  maxDistance: 28,
  damping: 6.5,
} as const;
