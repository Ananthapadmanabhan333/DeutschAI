import type { CefrLevel } from "@deutschai/design-tokens";

export type RouteId =
  | "spouse"
  | "nursing"
  | "opportunity_card"
  | "skilled_worker"
  | "ausbildung"
  | "university"
  | "settlement"
  | "general";

export interface LearnerRoute {
  id: RouteId;
  label: string;
  /** The level most applicants need, or null when there is no fixed level. */
  level: CefrLevel | null;
  /** A lower level that is also accepted in some cases. */
  alsoAccepted?: CefrLevel;
  summary: string;
  note: string;
}

/**
 * German level requirements by route, as verified in docs/BUSINESS_MARKET_RESEARCH.md
 * (German missions in India, Goethe-Institut India and the Residence Act). Rules change, so
 * the UI always tells learners to confirm with their mission or authority.
 */
export const learnerRoutes: LearnerRoute[] = [
  {
    id: "spouse",
    label: "Spouse or family visa",
    level: "A1",
    summary: "Joining a husband or wife in Germany.",
    note: "Not required if your spouse holds an EU Blue Card or a skilled-worker permit.",
  },
  {
    id: "nursing",
    label: "Nursing recognition",
    level: "B2",
    alsoAccepted: "B1",
    summary: "Working as a nurse in Germany.",
    note: "German missions in India ask for at least B2 in care professions. B1 is enough to start a nursing Ausbildung.",
  },
  {
    id: "opportunity_card",
    label: "Opportunity Card",
    level: "A1",
    summary: "Looking for work with the Chancenkarte.",
    note: "A1 German or B2 English qualifies. More German earns points: A2 one, B1 two, B2 three.",
  },
  {
    id: "ausbildung",
    label: "Vocational training",
    level: "A2",
    alsoAccepted: undefined,
    summary: "Starting an Ausbildung.",
    note: "A2 in general. Medical and care training usually asks for B1.",
  },
  {
    id: "university",
    label: "University in German",
    level: "C1",
    alsoAccepted: "B2",
    summary: "Studying a German-taught degree.",
    note: "Many universities accept B2 or C1, shown by TestDaF, DSH or a Goethe C1 certificate.",
  },
  {
    id: "settlement",
    label: "Settlement permit",
    level: "B1",
    summary: "Staying in Germany for good.",
    note: "B1 is required for permanent settlement and naturalisation.",
  },
  {
    id: "skilled_worker",
    label: "Skilled worker",
    level: null,
    summary: "Moving with a recognised qualification.",
    note: "There is no German requirement for the visa itself. Your employer decides what the job needs.",
  },
  {
    id: "general",
    label: "For myself",
    level: null,
    summary: "Learning German without a deadline.",
    note: "Set your own target level and change it whenever you like.",
  },
];

export function findRoute(id: string | null | undefined): LearnerRoute | undefined {
  return learnerRoutes.find((route) => route.id === id);
}

export const exams = [
  { id: "goethe", label: "Goethe-Zertifikat" },
  { id: "telc", label: "telc Deutsch" },
  { id: "osd", label: "ÖSD Zertifikat" },
  { id: "testdaf", label: "TestDaF" },
  { id: "dsh", label: "DSH" },
  { id: "dtz", label: "Deutsch-Test für Zuwanderer (DTZ)" },
] as const;

export function examLabel(id: string | null | undefined): string | undefined {
  return exams.find((exam) => exam.id === id)?.label;
}

export const explanationLanguages = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
  { id: "ml", label: "Malayalam", native: "മലയാളം" },
  { id: "ta", label: "Tamil", native: "தமிழ்" },
  { id: "te", label: "Telugu", native: "తెలుగు" },
] as const;

export const mistakeCategoryLabels: Record<string, string> = {
  gender: "Noun gender",
  case: "Case",
  adjective_ending: "Adjective endings",
  verb_position: "Word order",
  conjugation: "Verb forms",
  preposition: "Prepositions",
  spelling: "Spelling",
  vocabulary: "Vocabulary",
  other: "Other",
};
