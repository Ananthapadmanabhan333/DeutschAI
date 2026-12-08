import type { CefrLevel } from "@/lib/api/queries";
import type { SimulatorId } from "@/lib/simulators";

/**
 * DeutschAI Open-World Pure Domain Model (Zero Three.js imports):
 * Defines the 8 interconnected German city districts, landmark buildings with AABB colliders,
 * 6 enterable 3D interiors, 10 living AI NPCs mapped to real FastAPI `scenarios.yaml` codes,
 * 8 educational language missions, avatar customization presets, weather/quality modes,
 * circle-vs-AABB collision solver, and account-scoped save-state persistence.
 */

export type DistrictId =
  | "centre"
  | "residential"
  | "transport"
  | "education"
  | "business"
  | "culture"
  | "healthcare"
  | "recreation";

export type WeatherMode = "clear" | "rain" | "snow";
export type WorldQualityMode = "high" | "balanced" | "performance";
export type DialogueMode = "learning" | "immersion";

export type BuildingStyle =
  | "timbered"
  | "cafe"
  | "rathaus"
  | "station"
  | "supermarket"
  | "university"
  | "tower"
  | "museum"
  | "hospital"
  | "stadium"
  | "apartment";

export interface WorldDistrict {
  id: DistrictId;
  nameDe: string;
  nameEn: string;
  inspiration: string;
  level: CefrLevel;
  description: string;
  center: [number, number];
  spawn: [number, number];
  accentColor: string;
  /** Radar map rectangle [minX, minZ, maxX, maxZ]. */
  bounds: [number, number, number, number];
}

export interface WorldBuilding {
  id: string;
  districtId: DistrictId;
  nameDe: string;
  nameEn: string;
  style: BuildingStyle;
  /** Center position [x, z] in world meters. */
  position: [number, number];
  /** Footprint [widthX, heightY, depthZ] in meters. */
  size: [number, number, number];
  wallColor: string;
  roofColor: string;
  /** Optional enterable 3D interior simulator route (`/world/[env]`). */
  interiorId?: SimulatorId;
  /** Door position [x, z] where the glowing entry portal stands. */
  doorAt?: [number, number];
}

export interface WorldNpc {
  id: string;
  name: string;
  roleDe: string;
  roleEn: string;
  districtId: DistrictId;
  level: CefrLevel;
  /** Real backend scenario code in `backend/src/deutschai/modules/tutor/scenarios.yaml`. */
  scenarioCode: string;
  position: [number, number];
  rotationY: number;
  coatColor: string;
  accentColor: string;
  greetingDe: string;
  greetingEn: string;
  /** Optional interior link associated with this NPC. */
  interiorId?: SimulatorId;
  quickPhrases: readonly { de: string; en: string; grammarTag: string }[];
}

export type MissionKind = "story" | "side" | "vocabulary" | "exam";

export interface WorldMission {
  id: string;
  title: string;
  titleDe: string;
  kind: MissionKind;
  level: CefrLevel;
  districtId: DistrictId;
  npcId: string;
  interiorId?: SimulatorId;
  summary: string;
  xpReward: number;
  objectives: readonly string[];
  /** Case-insensitive German keyword signals validating real language production. */
  objectiveSignals: readonly (readonly string[])[];
}

export interface AvatarCustomization {
  presetId: string;
  name: string;
  coatColor: string;
  accentColor: string;
  hairColor: string;
  skinColor: string;
}

export interface OpenWorldSaveState {
  playerX: number;
  playerZ: number;
  avatar: AvatarCustomization;
  discoveredDistricts: DistrictId[];
  discoveredBuildings: string[];
  completedMissions: string[];
  activeMissionId: string;
  dialogueMode: DialogueMode;
  qualityMode: WorldQualityMode;
}

export const WORLD_HALF_EXTENT = 66;

export const AVATAR_PRESETS: readonly AvatarCustomization[] = [
  {
    presetId: "berlin-architect",
    name: "Berlin Architect",
    coatColor: "#173C30",
    accentColor: "#D7B56D",
    hairColor: "#2C221D",
    skinColor: "#E8C8A8",
  },
  {
    presetId: "munich-scholar",
    name: "Munich Scholar",
    coatColor: "#7E3B2C",
    accentColor: "#F7F2E9",
    hairColor: "#4B3621",
    skinColor: "#D8A985",
  },
  {
    presetId: "hamburg-mariner",
    name: "Hamburg Explorer",
    coatColor: "#1E3A52",
    accentColor: "#D7B56D",
    hairColor: "#1F1A18",
    skinColor: "#C68E68",
  },
  {
    presetId: "heidelberg-fellow",
    name: "Heidelberg Fellow",
    coatColor: "#3D4F46",
    accentColor: "#B85C38",
    hairColor: "#5C3D28",
    skinColor: "#F1D9C0",
  },
];

export const WORLD_DISTRICTS: readonly WorldDistrict[] = [
  {
    id: "centre",
    nameDe: "Altstadt & Zentrum",
    nameEn: "City Centre",
    inspiration: "Munich Marienplatz & Berlin Mitte",
    level: "A1",
    description: "Historic cobblestone square with cafés, the Rathaus, hotels, and Bürgeramt.",
    center: [0, 0],
    spawn: [0, 8],
    accentColor: "#D7B56D",
    bounds: [-20, -20, 20, 20],
  },
  {
    id: "residential",
    nameDe: "Wohnviertel",
    nameEn: "Residential District",
    inspiration: "Heidelberg & Munich Schwabing",
    level: "A1",
    description: "Warm apartments, bakery, Biomarkt supermarket, pharmacy, and neighbourhood park.",
    center: [-42, 0],
    spawn: [-32, 8],
    accentColor: "#5F8F7C",
    bounds: [-66, -20, -20, 20],
  },
  {
    id: "transport",
    nameDe: "Verkehrsknoten",
    nameEn: "Transportation District",
    inspiration: "Berlin Hauptbahnhof & Frankfurt Hub",
    level: "A2",
    description: "Vaulted glass railway station, Regionalbahn tracks, U-Bahn, and taxi stands.",
    center: [0, 42],
    spawn: [0, 29],
    accentColor: "#4D88A8",
    bounds: [-20, 20, 20, 66],
  },
  {
    id: "education",
    nameDe: "Bildungscampus",
    nameEn: "Educational District",
    inspiration: "Heidelberg University & Staatsbibliothek",
    level: "C1",
    description: "Sandstone university dome, lecture halls, research library, and language institute.",
    center: [0, -42],
    spawn: [0, -29],
    accentColor: "#C8A45D",
    bounds: [-20, -66, 20, -20],
  },
  {
    id: "business",
    nameDe: "Geschäftsviertel",
    nameEn: "Business District",
    inspiration: "Frankfurt Skyline & Berlin Tech Hub",
    level: "B2",
    description: "Emerald-glass corporate towers, startup incubators, and conference centres.",
    center: [42, 0],
    spawn: [30, 8],
    accentColor: "#3D6E60",
    bounds: [20, -20, 66, 20],
  },
  {
    id: "culture",
    nameDe: "Kulturquartier",
    nameEn: "Cultural District",
    inspiration: "Berlin Museumsinsel & Hamburg Elbphilharmonie",
    level: "B1",
    description: "Classical art museum colonnade, state theatre, arthouse cinema, and music plaza.",
    center: [-42, -42],
    spawn: [-31, -31],
    accentColor: "#B85C38",
    bounds: [-66, -66, -20, -20],
  },
  {
    id: "healthcare",
    nameDe: "Gesundheitszentrum",
    nameEn: "Healthcare District",
    inspiration: "Berlin Charité Campus",
    level: "B2",
    description: "University clinic, doctor's practice, dental suite, and 24-hour Apotheke.",
    center: [42, 42],
    spawn: [30, 32],
    accentColor: "#C96A44",
    bounds: [20, 20, 66, 66],
  },
  {
    id: "recreation",
    nameDe: "Freizeitpark",
    nameEn: "Recreation District",
    inspiration: "Munich Englischer Garten",
    level: "A2",
    description: "Football pitch, outdoor swimming pool, sports club, shopping gallery, and meadows.",
    center: [-42, 42],
    spawn: [-30, 32],
    accentColor: "#558B6E",
    bounds: [-66, 20, -20, 66],
  },
];

export const WORLD_BUILDINGS: readonly WorldBuilding[] = [
  // 1. City Centre (Altstadt)
  {
    id: "cafe-linden",
    districtId: "centre",
    nameDe: "Café Unter den Linden",
    nameEn: "German Café",
    style: "cafe",
    position: [-9, -8],
    size: [8.5, 6.2, 7],
    wallColor: "#F2E6D0",
    roofColor: "#B85C38",
    interiorId: "cafe",
    doorAt: [-9, -3.4],
  },
  {
    id: "rathaus",
    districtId: "centre",
    nameDe: "Rathaus & Bürgeramt",
    nameEn: "City Hall & Citizens' Office",
    style: "rathaus",
    position: [9, -9],
    size: [10, 9.5, 7.5],
    wallColor: "#E5D8C3",
    roofColor: "#4F5A55",
    doorAt: [9, -4.1],
  },
  {
    id: "hotel-alster",
    districtId: "centre",
    nameDe: "Hotel Alsterblick",
    nameEn: "Boutique Hotel & Bank",
    style: "timbered",
    position: [11, 9],
    size: [8, 7.8, 6.5],
    wallColor: "#EADCC4",
    roofColor: "#9A4A30",
  },
  // 2. Residential District (Wohnviertel)
  {
    id: "biomarkt",
    districtId: "residential",
    nameDe: "Biomarkt & Bäckerei",
    nameEn: "German Supermarket",
    style: "supermarket",
    position: [-40, -8],
    size: [10.5, 5.2, 7.5],
    wallColor: "#ECE6D8",
    roofColor: "#2F5D4A",
    interiorId: "supermarket",
    doorAt: [-40, -3.1],
  },
  {
    id: "altbau-apartments",
    districtId: "residential",
    nameDe: "Altbau-Wohnungen",
    nameEn: "Residential Apartments",
    style: "apartment",
    position: [-54, 4],
    size: [9, 8.6, 8],
    wallColor: "#E8C9B5",
    roofColor: "#B85C38",
    doorAt: [-48.4, 4],
  },
  {
    id: "stadt-apotheke-west",
    districtId: "residential",
    nameDe: "Linden-Apotheke",
    nameEn: "Neighbourhood Pharmacy",
    style: "timbered",
    position: [-41, 11],
    size: [7.5, 5.5, 6.2],
    wallColor: "#F7F2E9",
    roofColor: "#7E3B2C",
  },
  // 3. Transportation District (Verkehrsknoten)
  {
    id: "hauptbahnhof",
    districtId: "transport",
    nameDe: "Hauptbahnhof",
    nameEn: "Central Railway Station",
    style: "station",
    position: [0, 48],
    size: [18, 8.2, 10],
    wallColor: "#D8D3C8",
    roofColor: "#3F4A46",
    interiorId: "station",
    doorAt: [0, 41.8],
  },
  {
    id: "ubahn-pavilion",
    districtId: "transport",
    nameDe: "U-Bahn & Busbahnhof",
    nameEn: "Metro & Bus Terminal",
    style: "timbered",
    position: [-14, 35],
    size: [6.5, 4.4, 5.5],
    wallColor: "#D9DED3",
    roofColor: "#1D3549",
  },
  {
    id: "airport-shuttle",
    districtId: "transport",
    nameDe: "Flughafen-Express",
    nameEn: "Airport & Taxi Hub",
    style: "tower",
    position: [14, 35],
    size: [6.5, 5.4, 5.5],
    wallColor: "#CBD8D2",
    roofColor: "#2C3B36",
  },
  // 4. Educational District (Bildungscampus)
  {
    id: "universitaet-main",
    districtId: "education",
    nameDe: "Humboldt-Universität",
    nameEn: "University & Lecture Hall",
    style: "university",
    position: [0, -48],
    size: [16, 10.5, 9.5],
    wallColor: "#EAE0CE",
    roofColor: "#5F8F7C",
    interiorId: "university",
    doorAt: [0, -42.1],
  },
  {
    id: "staatsbibliothek",
    districtId: "education",
    nameDe: "Staatsbibliothek",
    nameEn: "State Library & Language Institute",
    style: "museum",
    position: [-14, -36],
    size: [8.5, 6.8, 6.8],
    wallColor: "#E3D6BF",
    roofColor: "#4F5A55",
  },
  {
    id: "studentenwohnheim",
    districtId: "education",
    nameDe: "Studentenwohnheim",
    nameEn: "Student Residence",
    style: "apartment",
    position: [14, -36],
    size: [8, 7.2, 6.8],
    wallColor: "#E3C99A",
    roofColor: "#9A4A30",
  },
  // 5. Business District (Geschäftsviertel)
  {
    id: "berlin-tech-tower",
    districtId: "business",
    nameDe: "Spree-Büroturm",
    nameEn: "Corporate Office & HR Centre",
    style: "tower",
    position: [44, -6],
    size: [10.5, 16.5, 9.5],
    wallColor: "#1E4539",
    roofColor: "#2C3B36",
    interiorId: "office",
    doorAt: [37.5, -6],
  },
  {
    id: "startup-campus",
    districtId: "business",
    nameDe: "Gründerzentrum & Coworking",
    nameEn: "Startup Incubator",
    style: "tower",
    position: [54, 10],
    size: [8.5, 12.2, 8],
    wallColor: "#295245",
    roofColor: "#3F4A46",
  },
  {
    id: "kongresshalle",
    districtId: "business",
    nameDe: "Konferenzzentrum",
    nameEn: "Conference Hall",
    style: "tower",
    position: [42, -24],
    size: [10, 9.2, 7.5],
    wallColor: "#DCE7DB",
    roofColor: "#173C30",
  },
  // 6. Cultural District (Kulturquartier)
  {
    id: "kunstmuseum",
    districtId: "culture",
    nameDe: "Deutsches Kunstmuseum",
    nameEn: "Art Museum & Gallery",
    style: "museum",
    position: [-45, -45],
    size: [13, 8.2, 9],
    wallColor: "#EFE6D5",
    roofColor: "#5F8F7C",
    doorAt: [-45, -39.4],
  },
  {
    id: "staatstheater",
    districtId: "culture",
    nameDe: "Staatstheater & Kino",
    nameEn: "Theatre & Cinema",
    style: "rathaus",
    position: [-54, -29],
    size: [8.5, 7.8, 7.5],
    wallColor: "#E8C9B5",
    roofColor: "#7E3B2C",
  },
  // 7. Healthcare District (Gesundheitszentrum)
  {
    id: "charite-klinik",
    districtId: "healthcare",
    nameDe: "Universitätsklinik & Apotheke",
    nameEn: "Hospital & Doctor's Clinic",
    style: "hospital",
    position: [45, 45],
    size: [13.5, 9.2, 9.5],
    wallColor: "#F7F2E9",
    roofColor: "#B85C38",
    interiorId: "clinic",
    doorAt: [45, 39.1],
  },
  {
    id: "zahnarzt-praxis",
    districtId: "healthcare",
    nameDe: "Arzt- & Zahnarztpraxis",
    nameEn: "Medical & Dental Practice",
    style: "apartment",
    position: [55, 29],
    size: [8, 6.4, 7],
    wallColor: "#EAE5D9",
    roofColor: "#4F5A55",
  },
  // 8. Recreation District (Freizeitpark)
  {
    id: "sportzentrum",
    districtId: "recreation",
    nameDe: "Sport- & Schwimmzentrum",
    nameEn: "Sports Centre & Pool",
    style: "stadium",
    position: [-46, 46],
    size: [14, 5.8, 10],
    wallColor: "#DCE7DB",
    roofColor: "#2F5D4A",
    doorAt: [-46, 39.8],
  },
  {
    id: "einkaufsgalerie",
    districtId: "recreation",
    nameDe: "Park-Galerie",
    nameEn: "Shopping Gallery & Gym",
    style: "supermarket",
    position: [-54, 29],
    size: [8.5, 6.2, 7.5],
    wallColor: "#EADCC4",
    roofColor: "#B85C38",
  },
];

export const WORLD_NPCS: readonly WorldNpc[] = [
  {
    id: "npc-lukas",
    name: "Lukas",
    roleDe: "der Kellner",
    roleEn: "Café Waiter",
    districtId: "centre",
    level: "A1",
    scenarioCode: "restaurant",
    position: [-7.2, -2.5],
    rotationY: 0.35,
    coatColor: "#173C30",
    accentColor: "#D7B56D",
    greetingDe: "Guten Tag! Möchten Sie einen Kaffee auf der Terrasse oder drinnen im Café?",
    greetingEn: "Hello! Would you like a coffee on the terrace or inside the café?",
    interiorId: "cafe",
    quickPhrases: [
      { de: "Guten Tag! Ich hätte gern einen Kaffee und ein Croissant.", en: "Hello! I'd like a coffee and a croissant.", grammarTag: "Konjunktiv II + Akk." },
      { de: "Kann ich bitte die Speisekarte sehen?", en: "May I see the menu please?", grammarTag: "Modal verb" },
      { de: "Die Rechnung, bitte! Kann ich mit Karte zahlen?", en: "The bill please! Can I pay by card?", grammarTag: "Polite checkout" },
    ],
  },
  {
    id: "npc-klein",
    name: "Frau Klein",
    roleDe: "die Sachbearbeiterin",
    roleEn: "Citizens' Office Clerk",
    districtId: "centre",
    level: "B1",
    scenarioCode: "buergeramt",
    position: [7.6, -2.8],
    rotationY: -0.3,
    coatColor: "#2D3B45",
    accentColor: "#D7B56D",
    greetingDe: "Guten Tag! Haben Sie heute einen Termin für Ihre Anmeldung im Bürgeramt?",
    greetingEn: "Good day! Do you have an appointment for your address registration today?",
    quickPhrases: [
      { de: "Ich möchte heute meinen Wohnsitz anmelden.", en: "I would like to register my residence today.", grammarTag: "Separable verb an·melden" },
      { de: "Hier sind mein Reisepass und die Wohnungsgeberbestätigung.", en: "Here are my passport and landlord form.", grammarTag: "Official vocabulary" },
      { de: "Bekomme ich die Meldebescheinigung sofort mit?", en: "Will I receive the certificate right away?", grammarTag: "B1 Amtsdeutsch" },
    ],
  },
  {
    id: "npc-hannah",
    name: "Hannah",
    roleDe: "die Verkäuferin",
    roleEn: "Biomarkt Cashier",
    districtId: "residential",
    level: "A1",
    scenarioCode: "shopping",
    position: [-38.2, -2.2],
    rotationY: 0.25,
    coatColor: "#2F5D4A",
    accentColor: "#D7B56D",
    greetingDe: "Hallo! Unser frisches Vollkornbrot ist gerade aus dem Ofen gekommen.",
    greetingEn: "Hello! Our fresh whole-grain bread just came out of the oven.",
    interiorId: "supermarket",
    quickPhrases: [
      { de: "Entschuldigung, wie viel kostet das frische Brot?", en: "Excuse me, how much is the fresh bread?", grammarTag: "Price question" },
      { de: "Ich nehme ein Kilo Äpfel und eine Packung Milch.", en: "I'll take a kilo of apples and a carton of milk.", grammarTag: "Quantities" },
      { de: "Kann ich mit Karte zahlen? Ich brauche keine Tüte.", en: "Can I pay by card? I don't need a bag.", grammarTag: "Negation keine" },
    ],
  },
  {
    id: "npc-brandt",
    name: "Herr Brandt",
    roleDe: "der Vermieter",
    roleEn: "Apartment Landlord",
    districtId: "residential",
    level: "B1",
    scenarioCode: "apartment_viewing",
    position: [-46.5, 5.5],
    rotationY: 1.4,
    coatColor: "#5B3E2C",
    accentColor: "#E3C99A",
    greetingDe: "Guten Tag! Interessieren Sie sich für die Zweizimmerwohnung hier im Altbau?",
    greetingEn: "Hello! Are you interested in the two-room flat in this historic building?",
    quickPhrases: [
      { de: "Wie hoch sind die Nebenkosten pro Monat?", en: "How high are the monthly utility costs?", grammarTag: "Rental German" },
      { de: "Wie viel Kaution muss man bezahlen?", en: "How much security deposit must one pay?", grammarTag: "Modal + Infinitiv" },
      { de: "Ab wann wäre die Wohnung frei?", en: "From when would the apartment be free?", grammarTag: "Konjunktiv II" },
    ],
  },
  {
    id: "npc-weber",
    name: "Frau Weber",
    roleDe: "die Schaffnerin",
    roleEn: "DB Railway Agent",
    districtId: "transport",
    level: "A2",
    scenarioCode: "travel",
    position: [2.4, 40.2],
    rotationY: Math.PI - 0.25,
    coatColor: "#1D3549",
    accentColor: "#B85C38",
    greetingDe: "Guten Tag am Hauptbahnhof! Wohin möchten Sie heute reisen?",
    greetingEn: "Good day at the Central Station! Where would you like to travel today?",
    interiorId: "station",
    quickPhrases: [
      { de: "Wann fährt der nächste Zug nach München ab?", en: "When does the next train to Munich depart?", grammarTag: "ab·fahren" },
      { de: "Eine Fahrkarte nach München, hin und zurück, bitte.", en: "A return ticket to Munich, please.", grammarTag: "Travel idiom" },
      { de: "Von welchem Gleis fährt der Zug ab? Muss ich umsteigen?", en: "Which platform does it leave from? Must I transfer?", grammarTag: "Dativ + umsteigen" },
    ],
  },
  {
    id: "npc-becker",
    name: "Prof. Dr. Becker",
    roleDe: "der Professor",
    roleEn: "University Lecturer",
    districtId: "education",
    level: "C1",
    scenarioCode: "university",
    position: [-2.2, -40.2],
    rotationY: 0.25,
    coatColor: "#3A312A",
    accentColor: "#D7B56D",
    greetingDe: "Guten Tag! Haben Sie Fragen zum Seminar oder zur Prüfungsanmeldung?",
    greetingEn: "Good day! Do you have questions about the seminar or exam registration?",
    interiorId: "university",
    quickPhrases: [
      { de: "Guten Tag, Herr Professor. Ich hätte eine Frage zur Hausarbeit.", en: "Good day, Professor. I have a question about the term paper.", grammarTag: "Konjunktiv II" },
      { de: "Welche Primärquellen würden Sie für das Literaturverzeichnis empfehlen?", en: "Which primary sources would you recommend?", grammarTag: "Academic C1" },
      { de: "Bis wann ist die Abgabefrist für das Seminar?", en: "When is the deadline for the seminar?", grammarTag: "Campus German" },
    ],
  },
  {
    id: "npc-lindner",
    name: "Frau Lindner",
    roleDe: "die Personalreferentin",
    roleEn: "Hiring Manager",
    districtId: "business",
    level: "B2",
    scenarioCode: "job_interview",
    position: [36.2, -4.5],
    rotationY: -1.35,
    coatColor: "#15362B",
    accentColor: "#D7B56D",
    greetingDe: "Herzlich willkommen im Spree-Büroturm! Sind Sie bereit für Ihr Vorstellungsgespräch?",
    greetingEn: "Warm welcome to Spree Office Tower! Are you ready for your job interview?",
    interiorId: "office",
    quickPhrases: [
      { de: "Vielen Dank für die Einladung zum Vorstellungsgespräch.", en: "Thank you for the interview invitation.", grammarTag: "Formal B2" },
      { de: "In meiner letzten Position war ich für internationale Projekte verantwortlich.", en: "In my last role I managed international projects.", grammarTag: "Präteritum" },
      { de: "Wie sieht die Einarbeitung in den ersten drei Monaten aus?", en: "What does onboarding look like?", grammarTag: "aus·sehen" },
    ],
  },
  {
    id: "npc-vogel",
    name: "Dr. Vogel",
    roleDe: "die Kuratorin",
    roleEn: "Museum Curator",
    districtId: "culture",
    level: "B1",
    scenarioCode: "free_conversation",
    position: [-42.8, -37.8],
    rotationY: 0.4,
    coatColor: "#7E3B2C",
    accentColor: "#F7F2E9",
    greetingDe: "Willkommen im Kunstquartier! Möchten Sie über deutsche Kunst, Musik oder Architektur sprechen?",
    greetingEn: "Welcome to the Cultural Quarter! Would you like to talk about German art, music, or architecture?",
    quickPhrases: [
      { de: "Ich finde die deutsche Architektur sehr beeindruckend, weil …", en: "I find German architecture very impressive because …", grammarTag: "Nebensatz (weil)" },
      { de: "Welche Ausstellung empfehlen Sie heute im Museum?", en: "Which exhibition do you recommend today?", grammarTag: "Cultural B1" },
      { de: "Wann beginnt die nächste Führung auf Deutsch?", en: "When does the next guided tour in German begin?", grammarTag: "W-Frage" },
    ],
  },
  {
    id: "npc-hartmann",
    name: "Dr. Hartmann",
    roleDe: "die Oberärztin",
    roleEn: "Senior Physician & Clinic Lead",
    districtId: "healthcare",
    level: "B2",
    scenarioCode: "hospital_handover",
    position: [43.2, 37.8],
    rotationY: Math.PI + 0.35,
    coatColor: "#F2EEE6",
    accentColor: "#B85C38",
    greetingDe: "Guten Tag in der Universitätsklinik! Geht es um einen Arzttermin oder eine Schichtübergabe?",
    greetingEn: "Good day at the University Clinic! Is this about a medical appointment or a clinical handover?",
    interiorId: "clinic",
    quickPhrases: [
      { de: "Der Zustand des Patienten ist über Nacht stabil geblieben.", en: "The patient's condition stayed stable overnight.", grammarTag: "Clinical B2" },
      { de: "Die Patientin berichtete, sie habe leichte Schmerzen gehabt.", en: "The patient reported she had slight pain.", grammarTag: "Konjunktiv I" },
      { de: "Wo bekomme ich das Rezept für die Apotheke?", en: "Where do I get the prescription for the pharmacy?", grammarTag: "Healthcare" },
    ],
  },
  {
    id: "npc-jonas",
    name: "Jonas",
    roleDe: "der Sporttrainer",
    roleEn: "Park & Sports Coach",
    districtId: "recreation",
    level: "A1",
    scenarioCode: "beginner",
    position: [-43.5, 38.2],
    rotationY: Math.PI - 0.3,
    coatColor: "#265947",
    accentColor: "#D7B56D",
    greetingDe: "Hallo! Schön dich im Freizeitpark zu sehen! Wie heißt du und woher kommst du?",
    greetingEn: "Hi! Great to see you in the park! What's your name and where are you from?",
    quickPhrases: [
      { de: "Hallo, ich heiße … und ich lerne gerade Deutsch.", en: "Hello, my name is … and I'm learning German.", grammarTag: "A1 Introduction" },
      { de: "In meiner Freizeit gehe ich gern joggen und schwimmen.", en: "In my free time I like jogging and swimming.", grammarTag: "V2 Inversion" },
      { de: "Ich spreche schon ein bisschen Deutsch!", en: "I already speak a little German!", grammarTag: "Present tense" },
    ],
  },
];

export const WORLD_MISSIONS: readonly WorldMission[] = [
  {
    id: "mission-cafe-order",
    title: "Morning at Café Unter den Linden",
    titleDe: "Frühstück im Café",
    kind: "story",
    level: "A1",
    districtId: "centre",
    npcId: "npc-lukas",
    interiorId: "cafe",
    summary: "Walk to Café Unter den Linden in the City Centre, greet Lukas, order a drink & pastry in Akkusativ, and ask for the bill.",
    xpReward: 120,
    objectives: [
      "Greet Lukas politely in German (Guten Tag / Hallo)",
      "Order a drink or pastry using Akkusativ (einen Kaffee / ein Croissant)",
      "Ask for the bill politely (Die Rechnung, bitte!)",
    ],
    objectiveSignals: [
      ["guten tag", "hallo", "guten morgen", "servus"],
      ["kaffee", "croissant", "kuchen", "wasser", "möchte", "hätte gern"],
      ["rechnung", "zahlen", "bezahlen", "karte", "danke"],
    ],
  },
  {
    id: "mission-station-munich",
    title: "Catch the Munich Express",
    titleDe: "Mit dem Zug nach München",
    kind: "story",
    level: "A2",
    districtId: "transport",
    npcId: "npc-weber",
    interiorId: "station",
    summary: "Travel south to the Hauptbahnhof, talk to Frau Weber, buy a ticket to Munich, and ask for the departure platform (Gleis).",
    xpReward: 150,
    objectives: [
      "Ask when the next train departs (Wann fährt … ab?)",
      "Request a single or return ticket (Fahrkarte / hin und zurück)",
      "Confirm platform (Gleis) or transfers (umsteigen)",
    ],
    objectiveSignals: [
      ["wann", "fährt", "abfahrt", "zug", "münchen"],
      ["fahrkarte", "ticket", "einfach", "hin und zurück"],
      ["gleis", "bahnsteig", "umsteigen", "direkt"],
    ],
  },
  {
    id: "mission-biomarkt",
    title: "Fresh Groceries at Biomarkt",
    titleDe: "Einkaufen im Wohnviertel",
    kind: "vocabulary",
    level: "A1",
    districtId: "residential",
    npcId: "npc-hannah",
    interiorId: "supermarket",
    summary: "Visit the Residential District's Biomarkt, ask Hannah about fresh bread and apples, and pay by card.",
    xpReward: 110,
    objectives: [
      "Ask for a price or item location (wie viel kostet / wo finde ich)",
      "Order fresh groceries with quantities (Brot, Äpfel, Milch)",
      "Ask to pay by card (mit Karte zahlen)",
    ],
    objectiveSignals: [
      ["wie viel", "kostet", "wo finde", "wo ist"],
      ["brot", "äpfel", "milch", "kilo", "nehme"],
      ["karte", "zahlen", "bezahlen", "danke"],
    ],
  },
  {
    id: "mission-anmeldung",
    title: "City Hall Anmeldung",
    titleDe: "Wohnsitz im Bürgeramt anmelden",
    kind: "side",
    level: "B1",
    districtId: "centre",
    npcId: "npc-klein",
    summary: "Complete your official German address registration at the Rathaus Bürgeramt with Frau Klein.",
    xpReward: 170,
    objectives: [
      "State that you want to register your address (Wohnsitz anmelden)",
      "Mention your passport or landlord form (Reisepass / Wohnungsgeberbestätigung)",
      "Ask about your official certificate (Meldebescheinigung)",
    ],
    objectiveSignals: [
      ["anmelden", "wohnsitz", "termin", "anmeldung"],
      ["reisepass", "pass", "wohnungsgeberbestätigung", "dokument", "formular"],
      ["meldebescheinigung", "bestätigung", "frist", "sofort"],
    ],
  },
  {
    id: "mission-berlin-interview",
    title: "Berlin Tech Job Interview",
    titleDe: "Vorstellungsgespräch im Büroturm",
    kind: "story",
    level: "B2",
    districtId: "business",
    npcId: "npc-lindner",
    interiorId: "office",
    summary: "Head east to the Business District's Spree-Büroturm and impress Frau Lindner in a formal German job interview.",
    xpReward: 220,
    objectives: [
      "Thank Frau Lindner formally for the interview invitation",
      "Describe your experience or strengths using structured German",
      "Ask a thoughtful question about the team or onboarding (Einarbeitung)",
    ],
    objectiveSignals: [
      ["einladung", "vorstellungsgespräch", "vielen dank", "freue mich"],
      ["erfahrung", "position", "projekt", "verantwortlich", "lebenslauf", "stärke"],
      ["team", "einarbeitung", "aufgaben", "frage", "nächsten schritte"],
    ],
  },
  {
    id: "mission-clinic-handover",
    title: "Charité Clinic Consultation",
    titleDe: "Übergabe in der Universitätsklinik",
    kind: "side",
    level: "B2",
    districtId: "healthcare",
    npcId: "npc-hartmann",
    interiorId: "clinic",
    summary: "Visit the Healthcare District clinic, consult with Dr. Hartmann, and practise precise German medical communication.",
    xpReward: 210,
    objectives: [
      "Describe patient condition or symptoms clearly (Zustand / Schmerzen / Blutdruck)",
      "Mention medication, prescription, or dosage (Verordnung / Rezept / Medikament)",
      "Confirm follow-up steps or pharmacy instructions",
    ],
    objectiveSignals: [
      ["zustand", "patient", "schmerzen", "blutdruck", "fieber", "stabil"],
      ["verordnung", "rezept", "medikament", "apotheke", "dosis"],
      ["kontrolle", "kontrolliert", "termin", "danke", "verstanden"],
    ],
  },
  {
    id: "mission-university-seminar",
    title: "Academic Seminar at Humboldt",
    titleDe: "Sprechstunde an der Universität",
    kind: "exam",
    level: "C1",
    districtId: "education",
    npcId: "npc-becker",
    interiorId: "university",
    summary: "Walk north to the Educational District and discuss your term paper and sources formally with Prof. Dr. Becker.",
    xpReward: 250,
    objectives: [
      "Address the professor with formal Konjunktiv II (Ich hätte / Könnten Sie)",
      "Discuss your seminar topic or term paper (Hausarbeit / Forschung)",
      "Clarify deadlines or primary sources (Abgabefrist / Quellen / Literatur)",
    ],
    objectiveSignals: [
      ["professor", "hätte", "könnten", "dürfte"],
      ["hausarbeit", "seminar", "thema", "forschung", "studium"],
      ["frist", "abgabefrist", "quellen", "literatur", "prüfung"],
    ],
  },
  {
    id: "mission-park-intro",
    title: "Meet a Local in Freizeitpark",
    titleDe: "Erstes Gespräch im Park",
    kind: "side",
    level: "A1",
    districtId: "recreation",
    npcId: "npc-jonas",
    summary: "Stroll into Munich-inspired Freizeitpark, meet Coach Jonas, and introduce yourself and your hobbies in German.",
    xpReward: 100,
    objectives: [
      "Greet Jonas and share your name (Hallo, ich heiße …)",
      "Say where you are from or that you are learning German",
      "Mention a hobby or free-time activity (Freizeit / Sport / spazieren)",
    ],
    objectiveSignals: [
      ["hallo", "heiße", "bin", "guten tag"],
      ["komme aus", "deutsch", "lerne", "wohne"],
      ["freizeit", "sport", "joggen", "schwimmen", "fußball", "spazieren", "gern"],
    ],
  },
];

export function districtAtPoint(x: number, z: number): WorldDistrict {
  for (const d of WORLD_DISTRICTS) {
    const [minX, minZ, maxX, maxZ] = d.bounds;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return d;
  }
  return WORLD_DISTRICTS[0]!;
}

export function districtById(id: DistrictId): WorldDistrict {
  return WORLD_DISTRICTS.find((d) => d.id === id) ?? WORLD_DISTRICTS[0]!;
}

export function npcById(id: string): WorldNpc | undefined {
  return WORLD_NPCS.find((n) => n.id === id);
}

export function missionById(id: string): WorldMission {
  return WORLD_MISSIONS.find((m) => m.id === id) ?? WORLD_MISSIONS[0]!;
}

/**
 * Pure circle-vs-AABB collision solver for third-person player movement.
 * Smoothly slides the avatar around every building footprint and clamps within world bounds.
 */
export function resolvePlayerCollision(
  x: number,
  z: number,
  radius = 0.65,
  buildings: readonly WorldBuilding[] = WORLD_BUILDINGS,
): [number, number] {
  let px = Math.max(-WORLD_HALF_EXTENT + radius, Math.min(WORLD_HALF_EXTENT - radius, x));
  let pz = Math.max(-WORLD_HALF_EXTENT + radius, Math.min(WORLD_HALF_EXTENT - radius, z));

  for (const b of buildings) {
    const halfW = b.size[0] / 2 + 0.18;
    const halfD = b.size[2] / 2 + 0.18;
    const minX = b.position[0] - halfW;
    const maxX = b.position[0] + halfW;
    const minZ = b.position[1] - halfD;
    const maxZ = b.position[1] + halfD;

    const closestX = Math.max(minX, Math.min(px, maxX));
    const closestZ = Math.max(minZ, Math.min(pz, maxZ));
    const dx = px - closestX;
    const dz = pz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      } else {
        // Inside AABB fallback: push out along shortest axis
        const penLeft = Math.abs(px - minX);
        const penRight = Math.abs(maxX - px);
        const penTop = Math.abs(pz - minZ);
        const penBottom = Math.abs(maxZ - pz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) px = minX - radius;
        else if (minPen === penRight) px = maxX + radius;
        else if (minPen === penTop) pz = minZ - radius;
        else pz = maxZ + radius;
      }
    }
  }
  return [px, pz];
}

export function evaluateMissionObjectives(
  mission: WorldMission,
  learnerMessages: readonly string[],
): boolean[] {
  const joined = learnerMessages.join(" ").toLowerCase();
  return mission.objectiveSignals.map((signals) =>
    signals.some((token) => joined.includes(token.toLowerCase())),
  );
}

export function defaultOpenWorldSave(): OpenWorldSaveState {
  return {
    playerX: 0,
    playerZ: 8,
    avatar: AVATAR_PRESETS[0]!,
    discoveredDistricts: ["centre"],
    discoveredBuildings: [],
    completedMissions: [],
    activeMissionId: WORLD_MISSIONS[0]!.id,
    dialogueMode: "learning",
    qualityMode: "balanced",
  };
}

export function loadOpenWorldSave(accountId = "guest"): OpenWorldSaveState {
  if (typeof window === "undefined") return defaultOpenWorldSave();
  try {
    const raw = window.localStorage.getItem(`deutschai.openworld.v1.${accountId}`);
    if (!raw) return defaultOpenWorldSave();
    const parsed = JSON.parse(raw) as Partial<OpenWorldSaveState>;
    const fallback = defaultOpenWorldSave();
    return {
      playerX: typeof parsed.playerX === "number" ? parsed.playerX : fallback.playerX,
      playerZ: typeof parsed.playerZ === "number" ? parsed.playerZ : fallback.playerZ,
      avatar: parsed.avatar?.coatColor ? parsed.avatar : fallback.avatar,
      discoveredDistricts: Array.isArray(parsed.discoveredDistricts)
        ? parsed.discoveredDistricts
        : fallback.discoveredDistricts,
      discoveredBuildings: Array.isArray(parsed.discoveredBuildings)
        ? parsed.discoveredBuildings
        : fallback.discoveredBuildings,
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : fallback.completedMissions,
      activeMissionId:
        typeof parsed.activeMissionId === "string"
          ? parsed.activeMissionId
          : fallback.activeMissionId,
      dialogueMode: parsed.dialogueMode === "immersion" ? "immersion" : "learning",
      qualityMode:
        parsed.qualityMode === "high" || parsed.qualityMode === "performance"
          ? parsed.qualityMode
          : "balanced",
    };
  } catch {
    return defaultOpenWorldSave();
  }
}

export function saveOpenWorldState(state: OpenWorldSaveState, accountId = "guest"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`deutschai.openworld.v1.${accountId}`, JSON.stringify(state));
  } catch {
    // storage unavailable or quota exceeded
  }
}
