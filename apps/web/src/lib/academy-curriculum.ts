import type { CefrLevel } from "@/lib/api/queries";
import type { SimulatorId } from "@/lib/simulators";

/**
 * DeutschAI Academy & Intelligence Canonical Knowledge Base (A1–C2):
 * - Complete 71-course CEFR syllabus (A1–C2) with honest content status badges
 * - 12 comprehensive 12-field Grammar Knowledge Base modules (A1 through C2) with verified exercises
 * - All 44 structured vocabulary collections + curated A1–C2 lexicon linked to DeutschAI World 3D objects
 * - Goethe-Zertifikat, telc, TestDaF & ÖSD exam preparation matrix
 * - Mistake-driven Adaptive Weakness Recommender connecting backend `/v1/mistakes/summary` to Academy & World
 * - Automated Linguistic Quality Validator (`validateAcademyContent`) executed in CI
 */

export type ContentProvenance = "curated_curriculum" | "ai_practice";
export type CourseReadiness = "ready" | "in_progress" | "planned";

export interface AcademyCourseItem {
  id: string;
  level: CefrLevel;
  order: number;
  title: string;
  titleDe: string;
  status: CourseReadiness;
  summary: string;
  skills: readonly ("Lesen" | "Hören" | "Schreiben" | "Sprechen" | "Grammatik")[];
  linkedGrammarId?: string;
  worldHref?: string;
  worldLabel?: string;
}

export interface GrammarExercise {
  id: string;
  promptEn: string;
  sentenceDe: string;
  options: readonly [string, string, string];
  answer: string;
  explanation: string;
}

/** Strict 12-field German Grammar Topic model (Academy Spec Section 3). */
export interface AcademyGrammarTopic {
  id: string;
  level: CefrLevel;
  titleDe: string;
  englishTranslation: string;
  provenance: ContentProvenance;
  explanation: string;
  examplesDe: readonly string[];
  examplesEn: readonly string[];
  sentenceStructure: string;
  rules: readonly string[];
  exceptions: readonly string[];
  commonMistakes: readonly { wrong: string; right: string; why: string }[];
  exercises: readonly GrammarExercise[];
  relatedTopicIds: readonly string[];
  realWorldUsage: string;
  worldHref?: string;
  mistakeCategories: readonly string[];
}

export interface VocabularyCollectionMeta {
  id: string;
  order: number;
  nameEn: string;
  nameDe: string;
  minLevel: CefrLevel;
}

export interface AcademyVocabEntry {
  id: string;
  german: string;
  english: string;
  article?: "der" | "die" | "das";
  plural?: string;
  genitive?: string;
  partOfSpeech: "noun" | "verb" | "adjective" | "expression";
  cefrLevel: CefrLevel;
  collectionId: string;
  pronunciation: string;
  exampleDe: string;
  exampleEn: string;
  synonyms: readonly string[];
  antonyms: readonly string[];
  relatedExpressions: readonly string[];
  frequencyBand: "core" | "high" | "academic" | "idiomatic";
  provenance: ContentProvenance;
  worldInteriorId?: SimulatorId;
  worldObjectKey?: string;
}

export interface ExamProviderSpec {
  id: "goethe" | "telc" | "testdaf" | "oesd";
  name: string;
  levels: string;
  audience: string;
  modules: readonly string[];
  scoringNote: string;
  officialFocus: string;
}

export const ALL_CEFR_LEVELS: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** All 44 canonical vocabulary collections covering A1–C2 life, work, academia & culture. */
export const VOCABULARY_COLLECTIONS: readonly VocabularyCollectionMeta[] = [
  { id: "greetings", order: 1, nameEn: "Greetings", nameDe: "Begrüßungen", minLevel: "A1" },
  { id: "family", order: 2, nameEn: "Family", nameDe: "Familie", minLevel: "A1" },
  { id: "numbers", order: 3, nameEn: "Numbers", nameDe: "Zahlen", minLevel: "A1" },
  { id: "dates-time", order: 4, nameEn: "Dates and time", nameDe: "Datum & Zeit", minLevel: "A1" },
  { id: "food-drinks", order: 5, nameEn: "Food and drinks", nameDe: "Essen & Trinken", minLevel: "A1" },
  { id: "shopping", order: 6, nameEn: "Shopping", nameDe: "Einkaufen", minLevel: "A1" },
  { id: "clothing", order: 7, nameEn: "Clothing", nameDe: "Kleidung", minLevel: "A1" },
  { id: "home", order: 8, nameEn: "Home", nameDe: "Wohnen & Möbel", minLevel: "A1" },
  { id: "daily-routine", order: 9, nameEn: "Daily routine", nameDe: "Alltag", minLevel: "A1" },
  { id: "hobbies", order: 10, nameEn: "Hobbies", nameDe: "Hobbys & Freizeit", minLevel: "A1" },
  { id: "education", order: 11, nameEn: "Education", nameDe: "Bildung", minLevel: "A2" },
  { id: "university", order: 12, nameEn: "University", nameDe: "Universität & Studium", minLevel: "B2" },
  { id: "transportation", order: 13, nameEn: "Transportation", nameDe: "Verkehr & Bahn", minLevel: "A2" },
  { id: "travel", order: 14, nameEn: "Travel", nameDe: "Reisen", minLevel: "A2" },
  { id: "accommodation", order: 15, nameEn: "Accommodation", nameDe: "Unterkunft & Miete", minLevel: "A2" },
  { id: "health", order: 16, nameEn: "Health", nameDe: "Gesundheit & Klinik", minLevel: "A2" },
  { id: "body-parts", order: 17, nameEn: "Body parts", nameDe: "Körperteile", minLevel: "A1" },
  { id: "sports-fitness", order: 18, nameEn: "Sports and fitness", nameDe: "Sport & Fitness", minLevel: "A2" },
  { id: "technology", order: 19, nameEn: "Technology", nameDe: "Technik", minLevel: "B1" },
  { id: "computers-ai", order: 20, nameEn: "Computers and AI", nameDe: "Informatik & KI", minLevel: "B2" },
  { id: "environment", order: 21, nameEn: "Environment", nameDe: "Umwelt", minLevel: "B1" },
  { id: "climate", order: 22, nameEn: "Climate", nameDe: "Klima & Energie", minLevel: "B2" },
  { id: "politics-society", order: 23, nameEn: "Politics and society", nameDe: "Politik & Gesellschaft", minLevel: "B2" },
  { id: "culture", order: 24, nameEn: "Culture", nameDe: "Kultur & Kunst", minLevel: "B1" },
  { id: "employment", order: 25, nameEn: "Employment", nameDe: "Beruf & Bewerbung", minLevel: "B1" },
  { id: "business", order: 26, nameEn: "Business", nameDe: "Wirtschaft & Unternehmen", minLevel: "B2" },
  { id: "finance", order: 27, nameEn: "Finance", nameDe: "Finanzen & Bank", minLevel: "B1" },
  { id: "legal", order: 28, nameEn: "Legal terminology", nameDe: "Recht & Verträge", minLevel: "C1" },
  { id: "academic-vocab", order: 29, nameEn: "Academic vocabulary", nameDe: "Wissenschaftssprache", minLevel: "C1" },
  { id: "science-research", order: 30, nameEn: "Science and research", nameDe: "Forschung & Methodik", minLevel: "C1" },
  { id: "media", order: 31, nameEn: "Media", nameDe: "Medien & Nachrichten", minLevel: "B1" },
  { id: "emotions", order: 32, nameEn: "Emotions", nameDe: "Gefühle", minLevel: "A2" },
  { id: "relationships", order: 33, nameEn: "Relationships", nameDe: "Beziehungen", minLevel: "B1" },
  { id: "personality", order: 34, nameEn: "Personality", nameDe: "Charakter & Stärken", minLevel: "B1" },
  { id: "weather", order: 35, nameEn: "Weather", nameDe: "Wetter", minLevel: "A1" },
  { id: "nature", order: 36, nameEn: "Nature", nameDe: "Natur & Landschaft", minLevel: "A2" },
  { id: "cooking", order: 37, nameEn: "Cooking", nameDe: "Kochen & Küche", minLevel: "A2" },
  { id: "restaurants", order: 38, nameEn: "Restaurants", nameDe: "Café & Gastronomie", minLevel: "A1" },
  { id: "public-services", order: 39, nameEn: "Public services", nameDe: "Öffentliche Dienste", minLevel: "B1" },
  { id: "bureaucracy", order: 40, nameEn: "German bureaucracy", nameDe: "Ämter & Anmeldung", minLevel: "B1" },
  { id: "professional-comm", order: 41, nameEn: "Professional communication", nameDe: "Berufskommunikation", minLevel: "B2" },
  { id: "advanced-idioms", order: 42, nameEn: "Advanced idioms", nameDe: "Redewendungen", minLevel: "C1" },
  { id: "colloquial", order: 43, nameEn: "Colloquial expressions", nameDe: "Umgangssprache", minLevel: "B2" },
  { id: "academic-terms", order: 44, nameEn: "Academic terminology", nameDe: "Fach- & Diskurssprache", minLevel: "C2" },
];

function makeCourses(
  level: CefrLevel,
  items: readonly [string, string, CourseReadiness, string?, string?, string?][],
): AcademyCourseItem[] {
  return items.map(([title, titleDe, status, linkedGrammarId, worldHref, worldLabel], idx) => ({
    id: `${level.toLowerCase()}-${idx + 1}`,
    level,
    order: idx + 1,
    title,
    titleDe,
    status,
    summary: `${level} structured pathway covering ${title.toLowerCase()} with CEFR-aligned grammar, lexicon, and real-world German practice.`,
    skills: ["Lesen", "Hören", "Schreiben", "Sprechen", "Grammatik"],
    linkedGrammarId,
    worldHref,
    worldLabel,
  }));
}

/** Complete 71-Course CEFR Curriculum Architecture (A1: 14, A2: 13, B1: 12, B2: 12, C1: 11, C2: 9). */
export const ACADEMY_COURSES: readonly AcademyCourseItem[] = [
  ...makeCourses("A1", [
    ["German Alphabet and Pronunciation", "Alphabet & Aussprache", "ready", "a1-v2-word-order", "/speaking", "Speaking Lab"],
    ["Greetings and Introductions", "Begrüßung & Vorstellung", "ready", "a1-v2-word-order", "/world/city", "Open-World Park"],
    ["Numbers, Time and Dates", "Zahlen, Uhrzeit & Datum", "ready", "a1-v2-word-order", "/world/station", "3D Bahnhof"],
    ["Family and Relationships", "Familie & Freunde", "in_progress", "a1-negation-articles"],
    ["Food and Drinks", "Essen & Trinken", "ready", "a1-nominative-accusative", "/world/cafe", "3D Café"],
    ["Shopping Basics", "Einkaufen im Alltag", "ready", "a1-nominative-accusative", "/world/supermarket", "3D Biomarkt"],
    ["Home and Furniture", "Wohnen & Möbel", "in_progress", "a1-negation-articles", "/vocabulary/rooms?room=kitchen", "3D Kitchen"],
    ["Daily Routine", "Mein Tagesablauf", "ready", "a1-modals-separable", "/world/city", "3D Residential"],
    ["Basic Grammar", "Grundgrammatik A1", "ready", "a1-nominative-accusative", "/grammar", "Grammar Academy"],
    ["Basic Conversation", "Erste Gespräche", "in_progress", "a1-modals-separable", "/tutor", "AI Tutor"],
    ["Reading Foundations", "Leseverstehen A1", "in_progress", "a1-v2-word-order", "/courses", "Course Reader"],
    ["Listening Foundations", "Hörverstehen A1", "in_progress", "a1-v2-word-order", "/listening", "Listening Lab"],
    ["Writing Foundations", "Schreiben A1", "in_progress", "a1-negation-articles", "/writing", "Writing Studio"],
    ["A1 Exam Preparation", "Prüfungstraining A1", "ready", "a1-nominative-accusative", "/exams", "Mock Exams"],
  ]),
  ...makeCourses("A2", [
    ["Travel and Transportation", "Reisen & Verkehr", "ready", "a2-dative-two-way", "/world/station", "3D Bahnhof"],
    ["Health and Appointments", "Gesundheit & Arzttermin", "ready", "a2-dative-two-way", "/world/clinic", "3D Klinik"],
    ["Shopping and Services", "Einkaufen & Service", "in_progress", "a2-dative-two-way", "/world/supermarket", "3D Biomarkt"],
    ["Housing and Accommodation", "Wohnungssuche & Miete", "ready", "a2-dative-two-way", "/world/city", "3D Residential"],
    ["Work and Professions", "Arbeit & Berufe", "in_progress", "a2-perfekt", "/world/office", "3D Büro"],
    ["Hobbies and Free Time", "Hobbys & Freizeit", "in_progress", "a2-subordinate-clauses", "/world/city", "3D Freizeitpark"],
    ["Past Experiences", "Erlebnisse im Perfekt", "in_progress", "a2-perfekt"],
    ["Describing People and Places", "Menschen & Orte beschreiben", "planned", "a2-subordinate-clauses"],
    ["Intermediate Grammar", "Grammatik A2", "ready", "a2-dative-two-way", "/grammar", "Grammar Academy"],
    ["Everyday Conversations", "Alltagsgespräche A2", "in_progress", "a2-subordinate-clauses", "/tutor", "AI Tutor"],
    ["A2 Reading and Listening", "Lesen & Hören A2", "planned", "a2-perfekt", "/listening", "Listening Lab"],
    ["A2 Writing and Speaking", "Schreiben & Sprechen A2", "planned", "a2-subordinate-clauses", "/writing", "Writing Studio"],
    ["A2 Exam Preparation", "Prüfungstraining A2", "ready", "a2-perfekt", "/exams", "Mock Exams"],
  ]),
  ...makeCourses("B1", [
    ["Expressing Opinions", "Meinungen äußern", "in_progress", "b1-konjunktiv2", "/tutor", "AI Tutor"],
    ["Discussing Social Issues", "Gesellschaft & Alltag", "in_progress", "b1-passive-genitive"],
    ["Education and Career", "Bildung & Beruf", "in_progress", "b1-konjunktiv2", "/world/office", "3D Büro"],
    ["Culture and Traditions", "Kultur & Traditionen", "in_progress", "b1-passive-genitive", "/world/city", "3D Kulturquartier"],
    ["Environment", "Umwelt & Nachhaltigkeit", "planned", "b1-passive-genitive"],
    ["News and Media", "Nachrichten & Medien", "planned", "b1-passive-genitive"],
    ["Experiences and Narratives", "Erzählungen & Präteritum", "in_progress", "b1-konjunktiv2"],
    ["Advanced Grammar", "Grammatik B1", "ready", "b1-passive-genitive", "/grammar", "Grammar Academy"],
    ["Formal and Informal Communication", "Ämter & Höflichkeit", "ready", "b1-konjunktiv2", "/world/city", "3D Bürgeramt"],
    ["Argumentative Writing", "Argumentieren B1", "planned", "b1-konjunktiv2", "/writing", "Writing Studio"],
    ["Presentation Skills", "Präsentieren auf Deutsch", "planned", "b1-konjunktiv2", "/speaking", "Speaking Lab"],
    ["B1 Exam Preparation", "Prüfungstraining B1", "ready", "b1-passive-genitive", "/exams", "Mock Exams"],
  ]),
  ...makeCourses("B2", [
    ["Professional German", "Berufsdeutsch B2", "ready", "b2-konjunktiv1-nominal", "/world/office", "3D Büro"],
    ["Academic Communication", "Akademische Kommunikation", "in_progress", "b2-konjunktiv1-nominal", "/world/university", "3D Universität"],
    ["Business Correspondence", "Geschäftskorrespondenz", "in_progress", "b2-konjunktiv1-nominal", "/writing", "Writing Studio"],
    ["Debate and Discussion", "Debatte & Stellungnahme", "in_progress", "b2-konjunktiv1-nominal"],
    ["Complex Reading", "Komplexe Sachtexte", "planned", "b2-konjunktiv1-nominal"],
    ["Advanced Listening", "Hörverstehen B2", "planned", "b2-konjunktiv1-nominal", "/listening", "Listening Lab"],
    ["Advanced Grammar", "Grammatik B2", "in_progress", "b2-konjunktiv1-nominal", "/grammar", "Grammar Academy"],
    ["Report Writing", "Berichte & Übergaben", "in_progress", "b2-konjunktiv1-nominal", "/world/clinic", "3D Klinik"],
    ["Presentations", "Fachpräsentationen", "planned", "b2-konjunktiv1-nominal"],
    ["Negotiation", "Verhandeln im Beruf", "planned", "b2-konjunktiv1-nominal"],
    ["Workplace Communication", "Klinik & Bürokommunikation", "ready", "b2-konjunktiv1-nominal", "/world/clinic", "3D Klinik"],
    ["B2 Exam Preparation", "Prüfungstraining B2", "ready", "b2-konjunktiv1-nominal", "/exams", "Mock Exams"],
  ]),
  ...makeCourses("C1", [
    ["Academic German", "Wissenschaftsdeutsch C1", "ready", "c1-participial-academic", "/world/university", "3D Universität"],
    ["Scientific Writing", "Wissenschaftliches Schreiben", "in_progress", "c1-participial-academic", "/writing", "Writing Studio"],
    ["Research Communication", "Forschungskolloquium", "planned", "c1-participial-academic", "/world/university", "3D Universität"],
    ["Advanced Argumentation", "Komplexe Argumentation", "in_progress", "c1-participial-academic"],
    ["Complex Listening", "Vorträge & Debatten", "planned", "c1-participial-academic"],
    ["Advanced Reading", "Fach- & Leitartikel", "planned", "c1-participial-academic"],
    ["Critical Analysis", "Kritische Textanalyse", "planned", "c1-participial-academic"],
    ["Professional Presentations", "Führungskommunikation", "planned", "c1-participial-academic"],
    ["Formal Correspondence", "Behörden- & Rechtssprache", "in_progress", "c1-participial-academic"],
    ["Advanced Grammar and Style", "Stilistik & Nominalstil C1", "in_progress", "c1-participial-academic"],
    ["C1 Exam Preparation", "TestDaF & Goethe C1", "ready", "c1-participial-academic", "/exams", "Mock Exams"],
  ]),
  ...makeCourses("C2", [
    ["Advanced Stylistics", "Gehobene Stilistik C2", "ready", "c2-stylistics-rhetoric"],
    ["Literary German", "Literarische Sprache", "in_progress", "c2-stylistics-rhetoric"],
    ["Academic Discourse", "Akademischer Diskurs", "in_progress", "c2-stylistics-rhetoric"],
    ["Complex Rhetoric", "Rhetorik & Überzeugungskunst", "planned", "c2-stylistics-rhetoric"],
    ["Nuanced Communication", "Nuancierte Modalität", "planned", "c2-stylistics-rhetoric"],
    ["Idiomatic Language", "Phraseologie & Idiomatik", "in_progress", "c2-stylistics-rhetoric", "/lab", "Reference Lab"],
    ["Advanced Interpretation", "Textinterpretation", "planned", "c2-stylistics-rhetoric"],
    ["Professional and Academic Debate", "Streitgespräch & Kolloquium", "planned", "c2-stylistics-rhetoric"],
    ["C2 Exam Preparation", "Goethe GDS & ÖSD C2", "ready", "c2-stylistics-rhetoric", "/exams", "Exam Centre"],
  ]),
];

/** 12 Comprehensive A1–C2 Deep Grammar Knowledge Base Modules (all 12 required fields populated). */
export const ACADEMY_GRAMMAR_KB: readonly AcademyGrammarTopic[] = [
  {
    id: "a1-v2-word-order",
    level: "A1",
    titleDe: "Satzbau: Verbzweitstellung (V2) & Fragen",
    englishTranslation: "Verb-Second Word Order & Questions",
    provenance: "curated_curriculum",
    explanation:
      "In every German main statement (Hauptsatz) and W-question, the conjugated verb is locked strictly in Position 2. Position 1 (Vorfeld) holds exactly one constituent — subject, time, or place — while Yes/No questions place the conjugated verb in Position 1.",
    examplesDe: [
      "Ich lerne jeden Morgen Deutsch in Berlin.",
      "Jeden Morgen lerne ich Deutsch in Berlin.",
      "Wann fährt der nächste Zug nach München ab?",
      "Sprechen Sie Englisch oder Deutsch?",
    ],
    examplesEn: [
      "I learn German every morning in Berlin.",
      "Every morning I learn German in Berlin.",
      "When does the next train to Munich depart?",
      "Do you speak English or German?",
    ],
    sentenceStructure: "[Pos 1: Vorfeld] + [Pos 2: Conjugated Verb] + [Mittelfeld: Subject/Time/Place/Object]",
    rules: [
      "Position 2 always holds the conjugated verb in statements and W-questions.",
      "If time or place moves to Position 1, the subject shifts immediately behind the verb (Position 3).",
      "Yes/No questions begin directly with the conjugated verb in Position 1.",
    ],
    exceptions: [
      "Coordinating conjunctions (und, aber, oder, denn, sondern) occupy Position 0 and do not push the verb back.",
      "Subordinating conjunctions (weil, dass, obwohl) send the conjugated verb to the very end.",
    ],
    commonMistakes: [
      {
        wrong: "Heute ich gehe ins Café.",
        right: "Heute gehe ich ins Café.",
        why: "Position 1 is already filled by Heute, so the verb gehe MUST stay in Position 2.",
      },
    ],
    exercises: [
      {
        id: "ex-v2-1",
        promptEn: "Choose the grammatically correct German word order:",
        sentenceDe: "Am Montag ___ wir früh zur Arbeit.",
        options: ["wir gehen", "gehen", "gehe"],
        answer: "gehen",
        explanation: "Am Montag fills Position 1, so the plural verb gehen locks into Position 2 right before wir.",
      },
      {
        id: "ex-v2-2",
        promptEn: "Form a polite Yes/No question:",
        sentenceDe: "___ Sie noch einen Kaffee?",
        options: ["Möchten", "Sie möchten", "Möchte"],
        answer: "Möchten",
        explanation: "Yes/No questions start with the conjugated verb in Position 1 (Möchten Sie …?).",
      },
    ],
    relatedTopicIds: ["a1-modals-separable", "a2-subordinate-clauses"],
    realWorldUsage: "Introducing yourself, giving schedules, and asking questions in every German conversation.",
    worldHref: "/world/city",
    mistakeCategories: ["word_order", "syntax"],
  },
  {
    id: "a1-nominative-accusative",
    level: "A1",
    titleDe: "Nominativ & Akkusativ (der → den, ein → einen)",
    englishTranslation: "Nominative Subject vs. Accusative Direct Object",
    provenance: "curated_curriculum",
    explanation:
      "Nominative marks the subject performing the action; Accusative marks the direct object receiving the action (after haben, möchten, bestellen, kaufen, suchen, brauchen, für). Only masculine singular articles change: der → den, ein → einen, kein → keinen.",
    examplesDe: [
      "Der Kaffee ist heiß. → Ich möchte bitte einen Kaffee.",
      "Das Croissant ist frisch. → Ich nehme ein Croissant.",
      "Die Speisekarte liegt dort. → Kann ich die Speisekarte sehen?",
    ],
    examplesEn: [
      "The coffee is hot. → I would like a coffee, please.",
      "The croissant is fresh. → I'll take a croissant.",
      "The menu is lying there. → May I see the menu?",
    ],
    sentenceStructure: "[Subject: Nominativ] + [Verb] + [Direct Object: Akkusativ (der→den / ein→einen)]",
    rules: [
      "Masculine singular shifts in Akkusativ: der → den, ein → einen, mein → meinen.",
      "Feminine (die / eine), neuter (das / ein), and plural (die) stay identical in Nominativ and Akkusativ.",
      "Prepositions durch, für, gegen, ohne, um ALWAYS trigger Akkusativ.",
    ],
    exceptions: [
      "sein, werden, and bleiben take Nominativ on BOTH sides (Er ist ein guter Lehrer — never einen!).",
    ],
    commonMistakes: [
      {
        wrong: "Ich möchte ein Kaffee, bitte.",
        right: "Ich möchte einen Kaffee, bitte.",
        why: "Kaffee is masculine (der Kaffee) and the direct object of möchte → Akkusativ einen.",
      },
    ],
    exercises: [
      {
        id: "ex-akk-1",
        promptEn: "Order coffee politely in a German café (der Kaffee):",
        sentenceDe: "Ich hätte gern ___ Kaffee mit Milch.",
        options: ["ein", "einen", "einem"],
        answer: "einen",
        explanation: "Masculine der Kaffee in Akkusativ requires einen Kaffee.",
      },
      {
        id: "ex-akk-2",
        promptEn: "Use the Akkusativ preposition für (der Einkaufswagen):",
        sentenceDe: "Für ___ Einkaufswagen braucht man eine Münze.",
        options: ["der", "den", "dem"],
        answer: "den",
        explanation: "für always governs Akkusativ → masculine der becomes den.",
      },
    ],
    relatedTopicIds: ["a1-negation-articles", "a2-dative-two-way"],
    realWorldUsage: "Ordering food at a café, shopping at Biomarkt, and asking for items across Germany.",
    worldHref: "/world/cafe",
    mistakeCategories: ["case", "gender", "articles"],
  },
  {
    id: "a1-modals-separable",
    level: "A1",
    titleDe: "Modalverben & Trennbare Verben (Satzklammer)",
    englishTranslation: "Modal Verbs & Separable Verbs (Sentence Bracket)",
    provenance: "curated_curriculum",
    explanation:
      "German builds a 'sentence bracket' (Satzklammer): a modal verb (können, müssen, möchten, wollen, dürfen, sollen) sits in Position 2 while the main verb goes to the very end in infinitive form. Separable verbs (ab·fahren, auf·stehen, ein·kaufen) similarly send their stressed prefix to the end.",
    examplesDe: [
      "Ich kann heute mit Karte bezahlen.",
      "Der Zug nach München fährt auf Gleis vier ab.",
      "Ich stehe jeden Morgen um sieben Uhr auf.",
    ],
    examplesEn: [
      "I can pay by card today.",
      "The train to Munich departs from platform four.",
      "I get up at seven o'clock every morning.",
    ],
    sentenceStructure: "[Vorfeld] + [Modal / Stem Verb V2] + [Mittelfeld] + [Infinitiv / Prefix END]",
    rules: [
      "Modal verbs have identical 1st & 3rd person singular forms in Präsens (ich kann / er kann, ich muss / sie muss).",
      "When a modal verb combines with a separable verb, the separable verb stays joined at the end (Ich muss um sieben aufstehen).",
    ],
    exceptions: [
      "Inseparable prefixes (be-, emp-, ent-, er-, ge-, miss-, ver-, zer-) NEVER detach (Ich verstehe das Wort).",
    ],
    commonMistakes: [
      {
        wrong: "Ich möchte bestellen einen Kaffee.",
        right: "Ich möchte einen Kaffee bestellen.",
        why: "The infinitive bestellen must close the Satzklammer at the very end of the clause.",
      },
    ],
    exercises: [
      {
        id: "ex-mod-1",
        promptEn: "Complete the German train announcement (ab·fahren):",
        sentenceDe: "Der ICE nach Hamburg fährt pünktlich ___.",
        options: ["ab", "auf", "zu"],
        answer: "ab",
        explanation: "ab·fahren means 'to depart'; its separable prefix ab moves to the end of the main clause.",
      },
      {
        id: "ex-mod-2",
        promptEn: "Complete the modal sentence (können + zahlen):",
        sentenceDe: "Kann ich hier mit Karte ___?",
        options: ["zahle", "zahlen", "gezahlt"],
        answer: "zahlen",
        explanation: "After modal verb kann, the main verb stands at the end in infinitive form (zahlen).",
      },
    ],
    relatedTopicIds: ["a1-v2-word-order", "a2-perfekt"],
    realWorldUsage: "Daily routines, train timetables, polite requests, and workplace rules.",
    worldHref: "/world/station",
    mistakeCategories: ["word_order", "verb_conjugation"],
  },
  {
    id: "a1-negation-articles",
    level: "A1",
    titleDe: "Negation (nicht vs. kein) & Artikel-Regeln",
    englishTranslation: "Negation (nicht vs. kein) & Gender Patterns",
    provenance: "curated_curriculum",
    explanation:
      "Use kein/keine to negate nouns with an indefinite article (ein/eine) or no article at all. Use nicht to negate verbs, adjectives, adverbs, and nouns with definite articles (der/die/das) or possessive pronouns (mein).",
    examplesDe: [
      "Ich brauche keine Tüte, danke.",
      "Ich trinke keinen Zucker im Kaffee.",
      "Das Restaurant ist heute nicht geöffnet.",
    ],
    examplesEn: [
      "I don't need a bag, thank you.",
      "I don't take sugar in coffee.",
      "The restaurant is not open today.",
    ],
    sentenceStructure: "kein + [Noun] (declines like ein) | nicht + [Adjective / Prepositional Phrase / End]",
    rules: [
      "kein takes the exact same endings as ein (plus plural keine): keinen Kaffee (Akk. m.), keine Milch (f.), kein Brot (n.).",
      "nicht usually stands before adjectives/adverbs or at the end of a simple clause.",
    ],
    exceptions: [
      "With fixed verb-noun phrases or contrastive emphasis, nicht can precede a noun phrase (nicht der Kaffee, sondern der Tee).",
    ],
    commonMistakes: [
      {
        wrong: "Ich habe nicht Zeit.",
        right: "Ich habe keine Zeit.",
        why: "Zeit is an indefinite/zero-article noun → always negate with keine, never nicht.",
      },
    ],
    exercises: [
      {
        id: "ex-neg-1",
        promptEn: "Decline a shopping bag politely (die Tüte):",
        sentenceDe: "Danke, ich brauche ___ Tüte.",
        options: ["nicht", "kein", "keine"],
        answer: "keine",
        explanation: "die Tüte is feminine; negating an indefinite noun uses keine.",
      },
      {
        id: "ex-neg-2",
        promptEn: "Negate the adjective teuer (expensive):",
        sentenceDe: "Das Vollkornbrot ist ___ teuer.",
        options: ["kein", "keine", "nicht"],
        answer: "nicht",
        explanation: "Adjectives are always negated with nicht, never kein.",
      },
    ],
    relatedTopicIds: ["a1-nominative-accusative", "a2-dative-two-way"],
    realWorldUsage: "Declining bags at Biomarkt, explaining dietary preferences, and checking opening hours.",
    worldHref: "/world/supermarket",
    mistakeCategories: ["negation", "gender", "articles"],
  },
  {
    id: "a2-dative-two-way",
    level: "A2",
    titleDe: "Dativ & Wechselpräpositionen (Wo? vs. Wohin?)",
    englishTranslation: "Dative Case & Two-Way Prepositions",
    provenance: "curated_curriculum",
    explanation:
      "The Dative marks the indirect recipient (wem?) and static location (Wo?) after nine two-way prepositions (an, auf, hinter, in, neben, über, unter, vor, zwischen). Articles shift clearly: der/das → dem, die → der, Plural die → den (+n on noun).",
    examplesDe: [
      "Auf der Anzeigetafel steht die Abfahrtszeit. (Wo? → Dativ)",
      "Ich kaufe die Fahrkarte am (an + dem) Automaten.",
      "Ich schicke Ihnen die Unterlagen per E-Mail.",
    ],
    examplesEn: [
      "The departure time is on the board. (Where? → Dative)",
      "I buy the ticket at the ticket machine.",
      "I will send you the documents by email.",
    ],
    sentenceStructure: "Dativ: der→dem · die→der · das→dem · Plural→den (+n) | Wo? = Dativ, Wohin? = Akkusativ",
    rules: [
      "aus, bei, mit, nach, seit, von, zu ALWAYS require Dativ.",
      "Static position (stehen, liegen, sitzen, sein) with Wechselpräpositionen takes Dativ; directional motion (stellen, legen, setzen, gehen) takes Akkusativ.",
      "Common contractions: an+dem = am, in+dem = im, zu+dem = zum, zu+der = zur, bei+dem = beim.",
    ],
    exceptions: [
      "Dative verbs like helfen, danken, gefallen, gehören, passen, schmecken take a Dativ object directly (Ich helfe dem Kollegen).",
    ],
    commonMistakes: [
      {
        wrong: "Ich bezahle an die Kasse.",
        right: "Ich bezahle an der Kasse.",
        why: "Paying at the checkout answers Wo? (static location) → feminine die Kasse shifts to Dativ der Kasse.",
      },
    ],
    exercises: [
      {
        id: "ex-dat-1",
        promptEn: "Indicate static location on the departure board (die Anzeigetafel):",
        sentenceDe: "Auf ___ Anzeigetafel steht Gleis 7.",
        options: ["die", "der", "dem"],
        answer: "der",
        explanation: "Static Wo? + feminine die Anzeigetafel → Dativ der.",
      },
      {
        id: "ex-dat-2",
        promptEn: "Use the pure Dative preposition mit (der Zug):",
        sentenceDe: "Wir fahren mit ___ Zug nach München.",
        options: ["den", "der", "dem"],
        answer: "dem",
        explanation: "mit always governs Dativ; masculine der Zug becomes dem Zug.",
      },
    ],
    relatedTopicIds: ["a1-nominative-accusative", "b1-passive-genitive"],
    realWorldUsage: "Giving directions, buying train tickets, describing offices, and formal emails (Ihnen).",
    worldHref: "/world/station",
    mistakeCategories: ["case", "prepositions"],
  },
  {
    id: "a2-perfekt",
    level: "A2",
    titleDe: "Das Perfekt (haben / sein + Partizip II)",
    englishTranslation: "Conversational Past Tense (Perfekt)",
    provenance: "curated_curriculum",
    explanation:
      "In spoken German, past events are expressed with Perfekt: conjugated haben or sein in Position 2 plus the Partizip II at the end of the clause. Use sein for verbs expressing movement from A to B (gehen, fahren, fliegen) or change of state (aufwachen, werden), plus sein and bleiben.",
    examplesDe: [
      "Ich habe gestern ein frisches Brot gekauft.",
      "Wir sind mit dem ICE nach Berlin gefahren.",
      "Der Zustand des Patienten ist stabil geblieben.",
    ],
    examplesEn: [
      "I bought a fresh loaf of bread yesterday.",
      "We travelled to Berlin by ICE train.",
      "The patient's condition remained stable.",
    ],
    sentenceStructure: "[Vorfeld] + [haben / sein V2] + [Mittelfeld] + [Partizip II END]",
    rules: [
      "Regular verbs form Partizip II with ge- + stem + -t (kaufen → gekauft, arbeiten → gearbeitet).",
      "Separable verbs insert -ge- between prefix and stem (einkaufen → eingekauft, abfahren → abgefahren).",
      "Verbs ending in -ieren or with inseparable prefixes take NO ge- (studieren → studiert, verstehen → verstanden).",
    ],
    exceptions: [
      "Modal verbs, sein, and haben are normally used in Präteritum even in speech (Ich war müde; ich musste arbeiten).",
    ],
    commonMistakes: [
      {
        wrong: "Ich habe nach München gefahren.",
        right: "Ich bin nach München gefahren.",
        why: "fahren expresses movement from A to B, so it requires the auxiliary sein.",
      },
    ],
    exercises: [
      {
        id: "ex-perf-1",
        promptEn: "Choose the correct auxiliary for fahren (movement):",
        sentenceDe: "Gestern ___ ich mit dem Regionalzug gefahren.",
        options: ["habe", "bin", "war"],
        answer: "bin",
        explanation: "Movement verbs like fahren form Perfekt with sein (ich bin gefahren).",
      },
      {
        id: "ex-perf-2",
        promptEn: "Form the Partizip II of studieren:",
        sentenceDe: "Sie hat Informatik in Heidelberg ___.",
        options: ["gestudiert", "studiert", "studieren"],
        answer: "studiert",
        explanation: "Verbs ending in -ieren never take the prefix ge- in Partizip II.",
      },
    ],
    relatedTopicIds: ["a1-modals-separable", "a2-subordinate-clauses"],
    realWorldUsage: "Recounting trips, job history in interviews, and weekend stories with friends.",
    worldHref: "/world/city",
    mistakeCategories: ["tense", "verb_conjugation"],
  },
  {
    id: "a2-subordinate-clauses",
    level: "A2",
    titleDe: "Nebensätze mit weil, dass & wenn (Verb am Ende)",
    englishTranslation: "Subordinate Clauses (Verb-Final Order)",
    provenance: "curated_curriculum",
    explanation:
      "Subordinating conjunctions (weil = because, dass = that, wenn = if/when, obwohl = although) introduce a Nebensatz separated by a comma and send the conjugated verb all the way to the final position.",
    examplesDe: [
      "Ich lerne Deutsch, weil ich in Berlin arbeiten möchte.",
      "Ich finde, dass die deutsche Grammatik logisch ist.",
      "Wenn der Zug Verspätung hat, nehme ich die S-Bahn.",
    ],
    examplesEn: [
      "I am learning German because I want to work in Berlin.",
      "I think that German grammar is logical.",
      "If the train is delayed, I will take the S-Bahn.",
    ],
    sentenceStructure: "[Hauptsatz], + [weil / dass / wenn] + [Subject + Mittelfeld] + [Conjugated Verb END]",
    rules: [
      "Always put a comma before a German Nebensatz.",
      "Separable verbs reunite at the end of a Nebensatz (… weil der Zug um 10 Uhr abfährt).",
      "If the Nebensatz comes first, the main clause starts immediately with its conjugated verb (Verb-Comma-Verb rule!).",
    ],
    exceptions: [
      "denn ('because') is a Position-0 coordinating conjunction and keeps normal V2 word order.",
    ],
    commonMistakes: [
      {
        wrong: "Ich bleibe zu Hause, weil ich bin krank.",
        right: "Ich bleibe zu Hause, weil ich krank bin.",
        why: "weil is a subordinating conjunction — the conjugated verb bin must stand at the very end.",
      },
    ],
    exercises: [
      {
        id: "ex-neb-1",
        promptEn: "Complete the weil clause with correct verb-final syntax:",
        sentenceDe: "Ich lerne Deutsch, weil ich in München arbeiten ___.",
        options: ["möchte", "will ich", "möchte arbeiten"],
        answer: "möchte",
        explanation: "In a Nebensatz with a modal verb, the conjugated modal (möchte) stands last after the infinitive.",
      },
      {
        id: "ex-neb-2",
        promptEn: "Apply the Verb-Comma-Verb rule when the Nebensatz comes first:",
        sentenceDe: "Wenn du Zeit hast, ___ wir ins Museum.",
        options: ["wir gehen", "gehen", "gehst"],
        answer: "gehen",
        explanation: "The entire Wenn-clause occupies Position 1 of the main sentence, so gehen follows immediately in Position 2.",
      },
    ],
    relatedTopicIds: ["a1-v2-word-order", "b1-konjunktiv2"],
    realWorldUsage: "Explaining reasons in interviews, giving opinions, and discussing plans.",
    worldHref: "/grammar",
    mistakeCategories: ["word_order", "syntax"],
  },
  {
    id: "b1-konjunktiv2",
    level: "B1",
    titleDe: "Konjunktiv II: Höflichkeit & Irreale Bedingungen",
    englishTranslation: "Subjunctive II for Politeness & Hypotheticals",
    provenance: "curated_curriculum",
    explanation:
      "Konjunktiv II expresses diplomatic politeness (Ich hätte eine Frage; Könnten Sie mir helfen?) and hypothetical wishes or conditions (Wenn ich mehr Zeit hätte, würde ich noch mehr lesen). Essential for German university, office, and B1–C1 exams.",
    examplesDe: [
      "Guten Tag, Herr Professor. Ich hätte eine Frage zur Hausarbeit.",
      "Könnten Sie mir bitte die Literaturliste schicken?",
      "Wenn ich in Berlin wohnen würde, wäre mein Arbeitsweg kurz.",
    ],
    examplesEn: [
      "Good day, Professor. I would have a question about the term paper.",
      "Could you please send me the reading list?",
      "If I lived in Berlin, my commute would be short.",
    ],
    sentenceStructure: "Direct forms: wäre, hätte, könnte, müsste, dürfte, sollte | Other verbs: würde + Infinitiv",
    rules: [
      "Always prefer the direct Konjunktiv II forms wäre, hätte, könnte, müsste, dürfte, sollte over würde + sein/haben.",
      "For regular and most other verbs, use würde + Infinitiv at the end of the clause.",
    ],
    exceptions: [
      "In formal writing, past hypotheticals use wäre/hätte + Partizip II (Ich hätte das gern gewusst).",
    ],
    commonMistakes: [
      {
        wrong: "Ich würde eine Frage haben.",
        right: "Ich hätte eine Frage.",
        why: "Never combine würde with haben — use the concise direct form hätte.",
      },
    ],
    exercises: [
      {
        id: "ex-k2-1",
        promptEn: "Address a German professor politely:",
        sentenceDe: "Ich ___ noch eine kurze Rückfrage zur Abgabefrist.",
        options: ["habe", "hätte", "hatte"],
        answer: "hätte",
        explanation: "Konjunktiv II (ich hätte) is the gold standard for polite requests in formal German.",
      },
      {
        id: "ex-k2-2",
        promptEn: "Ask a clerk politely to repeat an instruction:",
        sentenceDe: "___ Sie das bitte noch einmal erklären?",
        options: ["Könnten", "Konnten", "Kann"],
        answer: "Könnten",
        explanation: "Könnten Sie …? softens a request into polite formal German.",
      },
    ],
    relatedTopicIds: ["a2-subordinate-clauses", "b2-konjunktiv1-nominal"],
    realWorldUsage: "Citizens' office (Bürgeramt), university office hours, job interviews, and cafés.",
    worldHref: "/world/university",
    mistakeCategories: ["verb_conjugation", "register"],
  },
  {
    id: "b1-passive-genitive",
    level: "B1",
    titleDe: "Vorgangspassiv (werden + Partizip II) & Genitiv",
    englishTranslation: "Process Passive Voice & Genitive Case",
    provenance: "curated_curriculum",
    explanation:
      "The process passive focuses on the action rather than the actor using werden + Partizip II (Der Blutdruck wird kontrolliert). The Genitive expresses possession and formal prepositions (während, wegen, trotz, aufgrund): masculine/neuter take des + -(e)s.",
    examplesDe: [
      "Um 16 Uhr muss der Blutdruck erneut kontrolliert werden.",
      "Trotz des Regens findet die Stadtführung statt.",
      "Der Zustand des Patienten ist stabil geblieben.",
    ],
    examplesEn: [
      "At 4 p.m. the blood pressure must be checked again.",
      "Despite the rain, the city tour is taking place.",
      "The patient's condition remained stable.",
    ],
    sentenceStructure: "Passiv: [Subject] + [wird / muss … werden] + [Partizip II] | Genitiv: des -(e)s / der",
    rules: [
      "Process passive uses werden + Partizip II; state passive (Zustandspassiv) uses sein + Partizip II (Die Akte ist dokumentiert).",
      "Genitive masculine & neuter nouns take des + -s/-es (des Regens, des Hauses); N-declension nouns take -en (des Patienten).",
    ],
    exceptions: [
      "Intransitive verbs without an Accusative object can form an impersonal passive (Es wird hier ruhig gearbeitet).",
    ],
    commonMistakes: [
      {
        wrong: "Der Antrag wird morgen bearbeiten.",
        right: "Der Antrag wird morgen bearbeitet.",
        why: "Passive always uses Partizip II (bearbeitet), never the infinitive (bearbeiten).",
      },
    ],
    exercises: [
      {
        id: "ex-pas-1",
        promptEn: "Form a modal passive sentence in a German clinic:",
        sentenceDe: "Die Temperatur muss alle vier Stunden gemessen ___.",
        options: ["sein", "werden", "haben"],
        answer: "werden",
        explanation: "Process passive with a modal verb ends in Partizip II + werden.",
      },
      {
        id: "ex-pas-2",
        promptEn: "Use the Genitive preposition trotz (der Regen):",
        sentenceDe: "Trotz ___ starken Regens sind wir pünktlich angekommen.",
        options: ["dem", "den", "des"],
        answer: "des",
        explanation: "trotz governs Genitive → masculine der Regen becomes des Regens.",
      },
    ],
    relatedTopicIds: ["a2-dative-two-way", "b2-konjunktiv1-nominal"],
    realWorldUsage: "Medical handovers, official notices, journalism, and B1–B2 reports.",
    worldHref: "/world/clinic",
    mistakeCategories: ["case", "verb_conjugation"],
  },
  {
    id: "b2-konjunktiv1-nominal",
    level: "B2",
    titleDe: "Konjunktiv I (Indirekte Rede) & Nominalisierung",
    englishTranslation: "Indirect Speech (Subjunctive I) & Nominalisation",
    provenance: "curated_curriculum",
    explanation:
      "Konjunktiv I reports statements neutrally in German news, clinical handovers, and academic papers (sie habe, er sei, es gebe). Nominalisation turns verbose clauses into crisp professional noun phrases (nach Abschluss des Projekts instead of nachdem das Projekt abgeschlossen wurde).",
    examplesDe: [
      "Die Patientin berichtete, sie habe heute Morgen leichte Schmerzen gehabt.",
      "Der Sprecher erklärte, der Zug sei bereits abgefahren.",
      "Aufgrund der hohen Nachfrage wird ein zweiter Kurs angeboten.",
    ],
    examplesEn: [
      "The patient reported she had slight pain this morning.",
      "The spokesperson stated that the train had already departed.",
      "Due to high demand, a second course is being offered.",
    ],
    sentenceStructure: "Konjunktiv I (3rd sg.): verb stem + -e (habe, komme, gebe; sein → sei)",
    rules: [
      "3rd-person singular Konjunktiv I is the most common form in journalism and medicine (er sei, sie habe, man könne).",
      "If Konjunktiv I looks identical to Indicative (e.g., sie haben), switch cleanly to Konjunktiv II (sie hätten).",
    ],
    exceptions: [
      "In casual spoken German, speakers often use dass + Indicative, whereas formal B2/C1 exams expect Konjunktiv I.",
    ],
    commonMistakes: [
      {
        wrong: "Der Arzt sagte, der Patient ist stabil.",
        right: "Der Arzt sagte, der Patient sei stabil.",
        why: "In formal clinical or journalistic German, indirect speech uses Konjunktiv I (sei) to mark reported neutrality.",
      },
    ],
    exercises: [
      {
        id: "ex-k1-1",
        promptEn: "Report a patient statement neutrally in a hospital handover:",
        sentenceDe: "Die Patientin gab an, sie ___ seit gestern Fieber.",
        options: ["hat", "habe", "hatte"],
        answer: "habe",
        explanation: "3rd-person singular Konjunktiv I of haben is habe.",
      },
      {
        id: "ex-k1-2",
        promptEn: "Report indirect speech with sein:",
        sentenceDe: "Laut Bericht ___ die Maßnahme bereits wirksam.",
        options: ["ist", "sei", "war"],
        answer: "sei",
        explanation: "sein has the irregular, unmistakable Konjunktiv I form sei.",
      },
    ],
    relatedTopicIds: ["b1-konjunktiv2", "c1-participial-academic"],
    realWorldUsage: "Charité clinical handovers, Berlin business reports, and German quality press.",
    worldHref: "/world/clinic",
    mistakeCategories: ["register", "verb_conjugation"],
  },
  {
    id: "c1-participial-academic",
    level: "C1",
    titleDe: "Erweiterte Partizipialattribute & Funktionsverbgefüge",
    englishTranslation: "Extended Participial Modifiers & Academic Style",
    provenance: "curated_curriculum",
    explanation:
      "C1 academic and legal German compresses entire relative clauses into pre-nominal participial modifiers (die gestern veröffentlichte Studie) and uses Funktionsverbgefüge (in Betracht ziehen, zur Verfügung stehen, Stellung nehmen) for precision and register.",
    examplesDe: [
      "Die gestern an der Universität vorgestellte Studie belegt die Hypothese.",
      "Infolgedessen ziehen wir eine schrittweise Reform ernsthaft in Betracht.",
      "Die im Literaturverzeichnis aufgeführten Quellen sind aktuell.",
    ],
    examplesEn: [
      "The study presented yesterday at the university confirms the hypothesis.",
      "Consequently, we are seriously taking a gradual reform into consideration.",
      "The sources listed in the bibliography are up to date.",
    ],
    sentenceStructure: "[Article] + [Expanded Modifiers] + [Partizip I/II + Adj. Ending] + [Head Noun]",
    rules: [
      "Partizip I (+d, e.g., steigend) expresses active/simultaneous actions; Partizip II (veröffentlicht) expresses passive/completed actions.",
      "The participle declines like a regular adjective agreeing with the head noun (die vorgestellte Studie).",
    ],
    exceptions: [
      "Over-nesting participial clauses reduces readability — balance them with relative clauses in spoken lectures.",
    ],
    commonMistakes: [
      {
        wrong: "Die gestern veröffentlicht Studie ist wichtig.",
        right: "Die gestern veröffentlichte Studie ist wichtig.",
        why: "The participle acts as an attributive adjective before die Studie and MUST take the -e ending.",
      },
    ],
    exercises: [
      {
        id: "ex-c1-1",
        promptEn: "Select the correct participial ending before feminine die Studie:",
        sentenceDe: "Die kürzlich in Berlin ___ Studie zeigt klare Trends.",
        options: ["veröffentlicht", "veröffentlichte", "veröffentlichter"],
        answer: "veröffentlichte",
        explanation: "After definite feminine article die (Nominativ), attributive participles take the weak -e ending.",
      },
      {
        id: "ex-c1-2",
        promptEn: "Complete the C1 Funktionsverbgefüge ('take into consideration'):",
        sentenceDe: "Wir ziehen diese Option ernsthaft in ___.",
        options: ["Betracht", "Frage", "Verfügung"],
        answer: "Betracht",
        explanation: "etwas in Betracht ziehen is the fixed C1 academic collocation for 'to consider'.",
      },
    ],
    relatedTopicIds: ["b2-konjunktiv1-nominal", "c2-stylistics-rhetoric"],
    realWorldUsage: "TestDaF / C1 Hochschule essays, university seminars, and German legal/policy texts.",
    worldHref: "/world/university",
    mistakeCategories: ["register", "syntax"],
  },
  {
    id: "c2-stylistics-rhetoric",
    level: "C2",
    titleDe: "C2 Stilistik, Informationsstruktur & Rhetorische Präzision",
    englishTranslation: "Near-Native Stylistics, Discourse Structure & Rhetoric",
    provenance: "curated_curriculum",
    explanation:
      "At C2 (Großes Deutsches Sprachdiplom), mastery means sculpting emphasis via Vorfeld fronting, Ausklammerung (extraposition), nuanced modal particles (doch, eben, ja, wohl, halt), concessive syntax (so sehr auch, wenngleich), and exact register control across literary, journalistic, and scholarly genres.",
    examplesDe: [
      "Wenngleich die Datenlage vielversprechend erscheint, bedarf es weiterer Prüfung.",
      "Es handelt sich hierbei keineswegs um ein Randphänomen, sondern um einen Strukturwandel.",
      "Das hätte man wohl früher bedenken sollen.",
    ],
    examplesEn: [
      "Although the data appears promising, further examination is required.",
      "This is by no means a marginal phenomenon, but rather a structural transformation.",
      "One really ought to have considered that earlier.",
    ],
    sentenceStructure: "[Concessive / Focus Vorfeld] + [High-Register Verb / Genitiv Governance] + [Nuanced Discourse Framing]",
    rules: [
      "Verbs such as bedürfen, gedenken, and sich erfreuen govern the Genitive in C2 elevated register (bedarf einer Klärung).",
      "Modal particles carry illocutionary nuance: ja (shared knowledge), wohl (supposition/irony), doch (gentle contradiction).",
    ],
    exceptions: [
      "Modal particles are unstressed; stressing doch or ja reverses or sharpens the pragmatic meaning.",
    ],
    commonMistakes: [
      {
        wrong: "Diese Frage bedarf eine gründliche Analyse.",
        right: "Diese Frage bedarf einer gründlichen Analyse.",
        why: "bedürfen governs the Genitive case (einer gründlichen Analyse), not Accusative.",
      },
    ],
    exercises: [
      {
        id: "ex-c2-1",
        promptEn: "Apply C2 Genitive verb governance (bedürfen + feminine die Klärung):",
        sentenceDe: "Dieser Sachverhalt bedarf ___ unverzüglichen Klärung.",
        options: ["eine", "einer", "eines"],
        answer: "einer",
        explanation: "bedürfen strictly requires the Genitive; feminine indefinite is einer.",
      },
      {
        id: "ex-c2-2",
        promptEn: "Choose the elevated C2 concessive conjunction ('although'):",
        sentenceDe: "___ die Methodik überzeugt, bleiben methodische Zweifel bestehen.",
        options: ["Wenngleich", "Deshalb", "Infolgedessen"],
        answer: "Wenngleich",
        explanation: "Wenngleich introduces a formal C2 concessive subordinate clause ('although / albeit').",
      },
    ],
    relatedTopicIds: ["c1-participial-academic", "b2-konjunktiv1-nominal"],
    realWorldUsage: "C2 GDS essays, keynote debates, literary critique, and executive German leadership.",
    worldHref: "/lab",
    mistakeCategories: ["register", "case", "syntax"],
  },
];

/** Curated, Duden-verified A1–C2 Vocabulary Entries linked directly to DeutschAI World 3D props. */
export const ACADEMY_VOCABULARY: readonly AcademyVocabEntry[] = [
  {
    id: "v-kaffee",
    german: "Kaffee",
    english: "coffee",
    article: "der",
    plural: "Kaffees",
    genitive: "des Kaffees",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "restaurants",
    pronunciation: "/ˈkafe/",
    exampleDe: "Ich möchte bitte einen Kaffee mit Hafermilch.",
    exampleEn: "I would like a coffee with oat milk, please.",
    synonyms: ["der Espresso", "der Filterkaffee"],
    antonyms: ["der Tee"],
    relatedExpressions: ["Kaffee und Kuchen", "Kaffee trinken gehen"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "cafe",
    worldObjectKey: "coffee",
  },
  {
    id: "v-speisekarte",
    german: "Speisekarte",
    english: "menu",
    article: "die",
    plural: "Speisekarten",
    genitive: "der Speisekarte",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "restaurants",
    pronunciation: "/ˈʃpaɪ̯zəˌkaʁtə/",
    exampleDe: "Könnten Sie mir bitte die Speisekarte bringen?",
    exampleEn: "Could you please bring me the menu?",
    synonyms: ["das Menü", "die Karte"],
    antonyms: [],
    relatedExpressions: ["auf der Speisekarte stehen"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "cafe",
    worldObjectKey: "menu",
  },
  {
    id: "v-rechnung",
    german: "Rechnung",
    english: "bill / invoice",
    article: "die",
    plural: "Rechnungen",
    genitive: "der Rechnung",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "restaurants",
    pronunciation: "/ˈʁɛçnʊŋ/",
    exampleDe: "Die Rechnung, bitte! Wir zahlen getrennt.",
    exampleEn: "The bill, please! We are paying separately.",
    synonyms: ["der Beleg", "die Quittung"],
    antonyms: [],
    relatedExpressions: ["eine Rechnung begleichen", "auf Rechnung kaufen"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "cafe",
  },
  {
    id: "v-brot",
    german: "Brot",
    english: "bread",
    article: "das",
    plural: "Brote",
    genitive: "des Brotes",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "food-drinks",
    pronunciation: "/bʁoːt/",
    exampleDe: "In Deutschland gibt es über dreitausend Sorten Brot.",
    exampleEn: "In Germany there are over three thousand varieties of bread.",
    synonyms: ["das Vollkornbrot", "das Brötchen"],
    antonyms: [],
    relatedExpressions: ["Abendbrot essen", "sein täglich Brot"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "supermarket",
    worldObjectKey: "bread",
  },
  {
    id: "v-apfel",
    german: "Apfel",
    english: "apple",
    article: "der",
    plural: "Äpfel",
    genitive: "des Apfels",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "food-drinks",
    pronunciation: "/ˈapfl̩/",
    exampleDe: "Ich nehme ein Kilo rote Äpfel, bitte.",
    exampleEn: "I will take a kilo of red apples, please.",
    synonyms: ["das Obst"],
    antonyms: [],
    relatedExpressions: ["in den sauren Apfel beißen"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "supermarket",
    worldObjectKey: "apple",
  },
  {
    id: "v-einkaufswagen",
    german: "Einkaufswagen",
    english: "shopping cart",
    article: "der",
    plural: "Einkaufswagen",
    genitive: "des Einkaufswagens",
    partOfSpeech: "noun",
    cefrLevel: "A1",
    collectionId: "shopping",
    pronunciation: "/ˈaɪ̯nkaʊ̯fsˌvaːɡn̩/",
    exampleDe: "Für den Einkaufswagen braucht man eine Euro-Münze.",
    exampleEn: "You need a Euro coin for the shopping cart.",
    synonyms: ["der Einkaufskorb"],
    antonyms: [],
    relatedExpressions: ["den Einkaufswagen zurückbringen"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
    worldInteriorId: "supermarket",
    worldObjectKey: "cart",
  },
  {
    id: "v-fahrkartenautomat",
    german: "Fahrkartenautomat",
    english: "ticket machine",
    article: "der",
    plural: "Fahrkartenautomaten",
    genitive: "des Fahrkartenautomaten",
    partOfSpeech: "noun",
    cefrLevel: "A2",
    collectionId: "transportation",
    pronunciation: "/ˈfaːɐ̯kaʁtn̩ʔaʊ̯toˌmaːt/",
    exampleDe: "Ich kaufe meine Fahrkarte direkt am Fahrkartenautomaten.",
    exampleEn: "I buy my ticket directly at the ticket machine.",
    synonyms: ["der Ticketautomat"],
    antonyms: ["der Fahrkartenschalter"],
    relatedExpressions: ["eine Fahrkarte ziehen", "entwerten"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
    worldInteriorId: "station",
    worldObjectKey: "ticket_machine",
  },
  {
    id: "v-anzeigetafel",
    german: "Anzeigetafel",
    english: "departure board",
    article: "die",
    plural: "Anzeigetafeln",
    genitive: "der Anzeigetafel",
    partOfSpeech: "noun",
    cefrLevel: "A2",
    collectionId: "transportation",
    pronunciation: "/ˈantsaɪ̯ɡəˌtaːfl̩/",
    exampleDe: "Auf der Anzeigetafel steht ein Gleiswechsel.",
    exampleEn: "A platform change is displayed on the departure board.",
    synonyms: ["die Abfahrtstafel"],
    antonyms: [],
    relatedExpressions: ["Vorsicht bei der Einfahrt"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
    worldInteriorId: "station",
    worldObjectKey: "board",
  },
  {
    id: "v-anmeldung",
    german: "Anmeldung",
    english: "official address registration",
    article: "die",
    plural: "Anmeldungen",
    genitive: "der Anmeldung",
    partOfSpeech: "noun",
    cefrLevel: "B1",
    collectionId: "bureaucracy",
    pronunciation: "/ˈanˌmɛldʊŋ/",
    exampleDe: "Nach dem Umzug muss man die Anmeldung innerhalb von 14 Tagen erledigen.",
    exampleEn: "After moving, you must complete address registration within 14 days.",
    synonyms: ["die Registrierung", "die Wohnsitzanmeldung"],
    antonyms: ["die Abmeldung"],
    relatedExpressions: ["die Meldebescheinigung", "das Bürgeramt"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
  },
  {
    id: "v-nebenkosten",
    german: "Nebenkosten",
    english: "utility costs (rent)",
    article: "die",
    plural: "Nebenkosten (Plural)",
    genitive: "der Nebenkosten",
    partOfSpeech: "noun",
    cefrLevel: "B1",
    collectionId: "accommodation",
    pronunciation: "/ˈneːbn̩ˌkɔstn̩/",
    exampleDe: "Sind die Heizkosten in den Nebenkosten enthalten?",
    exampleEn: "Are heating costs included in the utility costs?",
    synonyms: ["die Betriebskosten"],
    antonyms: ["die Kaltmiete"],
    relatedExpressions: ["Warmmiete", "Nebenkostenabrechnung"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
  },
  {
    id: "v-vorstellungsgespraech",
    german: "Vorstellungsgespräch",
    english: "job interview",
    article: "das",
    plural: "Vorstellungsgespräche",
    genitive: "des Vorstellungsgesprächs",
    partOfSpeech: "noun",
    cefrLevel: "B2",
    collectionId: "employment",
    pronunciation: "/ˈfoːɐ̯ʃtɛlʊŋsɡəˌʃpʁɛːç/",
    exampleDe: "Vielen Dank für die Einladung zum Vorstellungsgespräch.",
    exampleEn: "Thank you very much for the invitation to the job interview.",
    synonyms: ["das Bewerbungsgespräch"],
    antonyms: ["die Absage"],
    relatedExpressions: ["der Lebenslauf", "die Einarbeitung"],
    frequencyBand: "high",
    provenance: "curated_curriculum",
    worldInteriorId: "office",
    worldObjectKey: "folder",
  },
  {
    id: "v-patientenakte",
    german: "Patientenakte",
    english: "patient medical record",
    article: "die",
    plural: "Patientenakten",
    genitive: "der Patientenakte",
    partOfSpeech: "noun",
    cefrLevel: "B2",
    collectionId: "health",
    pronunciation: "/paˈtsi̯ɛntn̩ˌʔaktə/",
    exampleDe: "Die aktuelle Medikation ist in der Patientenakte dokumentiert.",
    exampleEn: "The current medication is documented in the patient record.",
    synonyms: ["die Krankenakte"],
    antonyms: [],
    relatedExpressions: ["die Schichtübergabe", "die Verordnung"],
    frequencyBand: "academic",
    provenance: "curated_curriculum",
    worldInteriorId: "clinic",
    worldObjectKey: "chart",
  },
  {
    id: "v-rezept",
    german: "Rezept",
    english: "medical prescription / recipe",
    article: "das",
    plural: "Rezepte",
    genitive: "des Rezepts",
    partOfSpeech: "noun",
    cefrLevel: "A2",
    collectionId: "health",
    pronunciation: "/ʁeˈtsɛpt/",
    exampleDe: "Mit dem E-Rezept holen Sie das Medikament in der Apotheke ab.",
    exampleEn: "With the e-prescription you pick up the medication at the pharmacy.",
    synonyms: ["die Verschreibung"],
    antonyms: [],
    relatedExpressions: ["rezeptpflichtig", "ein Rezept einlösen"],
    frequencyBand: "core",
    provenance: "curated_curriculum",
    worldInteriorId: "clinic",
    worldObjectKey: "prescription",
  },
  {
    id: "v-hausarbeit",
    german: "Hausarbeit",
    english: "university term paper",
    article: "die",
    plural: "Hausarbeiten",
    genitive: "der Hausarbeit",
    partOfSpeech: "noun",
    cefrLevel: "C1",
    collectionId: "university",
    pronunciation: "/ˈhaʊ̯sʔaʁˌbaɪ̯t/",
    exampleDe: "In meiner Hausarbeit untersuche ich nachhaltige Stadtplanung.",
    exampleEn: "In my term paper I examine sustainable urban planning.",
    synonyms: ["die Seminararbeit"],
    antonyms: ["die Klausur"],
    relatedExpressions: ["das Literaturverzeichnis", "die Abgabefrist"],
    frequencyBand: "academic",
    provenance: "curated_curriculum",
    worldInteriorId: "university",
    worldObjectKey: "book",
  },
  {
    id: "v-sachverhalt",
    german: "Sachverhalt",
    english: "state of affairs / factual situation",
    article: "der",
    plural: "Sachverhalte",
    genitive: "des Sachverhalts",
    partOfSpeech: "noun",
    cefrLevel: "C2",
    collectionId: "academic-terms",
    pronunciation: "/ˈzaxfɛɐ̯ˌhalt/",
    exampleDe: "Dieser komplexe Sachverhalt bedarf einer differenzierten Betrachtung.",
    exampleEn: "This complex state of affairs requires a nuanced examination.",
    synonyms: ["die Sachlage", "der Tatbestand"],
    antonyms: ["die Vermutung"],
    relatedExpressions: ["einen Sachverhalt darlegen", "differenziert betrachten"],
    frequencyBand: "academic",
    provenance: "curated_curriculum",
  },
  {
    id: "v-fingerspitzengefuehl",
    german: "Fingerspitzengefühl",
    english: "tact / intuitive sensitivity",
    article: "das",
    plural: "— (uncountable)",
    genitive: "des Fingerspitzengefühls",
    partOfSpeech: "noun",
    cefrLevel: "C2",
    collectionId: "advanced-idioms",
    pronunciation: "/ˈfɪŋɐʃpɪtsn̩ɡəˌfyːl/",
    exampleDe: "Schwierige Verhandlungen erfordern diplomatisches Fingerspitzengefühl.",
    exampleEn: "Difficult negotiations require diplomatic tact and intuition.",
    synonyms: ["das Taktgefühl", "das Einfühlungsvermögen"],
    antonyms: ["die Taktlosigkeit"],
    relatedExpressions: ["mit viel Fingerspitzengefühl vorgehen"],
    frequencyBand: "idiomatic",
    provenance: "curated_curriculum",
  },
];

/** Official Examination Formats Overview (Original practice structures only — no reproduced papers). */
export const EXAM_PROVIDERS: readonly ExamProviderSpec[] = [
  {
    id: "goethe",
    name: "Goethe-Zertifikat",
    levels: "A1 · A2 · B1 · B2 · C1 · C2 (GDS)",
    audience: "Visa, university admission, family reunification & global career recognition",
    modules: ["Lesen", "Hören", "Schreiben", "Sprechen"],
    scoringNote: "Modular from B1–C2 (pass each skill at 60%+ independently); A1–A2 scored combined.",
    officialFocus: "Balanced real-world communication, structured writing, and pair/monologue speaking.",
  },
  {
    id: "telc",
    name: "telc Deutsch",
    levels: "A1 · A2 · B1 · B2 · C1 Hochschule · C2",
    audience: "German workplace integration, healthcare (B2 Medizin/Pflege), and German universities",
    modules: ["Lesen", "Sprachbausteine", "Hören", "Schreiben", "Sprechen"],
    scoringNote: "Includes dedicated Sprachbausteine (grammar & lexicon cloze) plus 60% written + oral pass marks.",
    officialFocus: "Practical European workplace, healthcare, and Hochschule academic readiness.",
  },
  {
    id: "testdaf",
    name: "TestDaF (digital & papierbasiert)",
    levels: "TDN 3 (B2) · TDN 4 (C1) · TDN 5 (C1+)",
    audience: "Direct admission to German-taught Bachelor's and Master's degrees in Germany",
    modules: ["Leseverstehen", "Hörverstehen", "Schriftlicher Ausdruck", "Mündlicher Ausdruck"],
    scoringNote: "TDN 4 in all four sections is the standard entry requirement across German universities.",
    officialFocus: "Academic graph description, summarizing lectures, weighing arguments, and seminar speaking.",
  },
  {
    id: "oesd",
    name: "ÖSD Zertifikat (Österreichisches Sprachdiplom)",
    levels: "A1 · A2 · B1 · B2 · C1 · C2",
    audience: "Recognized across Austria, Germany, and Switzerland (D-A-CH pluricentric German)",
    modules: ["Lesen", "Hören", "Schreiben", "Sprechen"],
    scoringNote: "Evaluates communicative competence across German, Austrian, and Swiss standard varieties.",
    officialFocus: "Pluricentric D-A-CH listening comprehension and practical communicative tasks.",
  },
];

/** Maps live backend `/v1/mistakes/summary` categories directly to canonical Academy & World remedies. */
export function recommendForMistakeCategory(category: string): {
  grammarTopic: AcademyGrammarTopic;
  worldHref: string;
  worldLabel: string;
  labTip: string;
} {
  const norm = category.toLowerCase();
  const matched =
    ACADEMY_GRAMMAR_KB.find((g) => g.mistakeCategories.some((c) => norm.includes(c))) ??
    ACADEMY_GRAMMAR_KB[1]!;
  return {
    grammarTopic: matched,
    worldHref: matched.worldHref ?? "/world/city",
    worldLabel: matched.worldHref === "/world/station" ? "Practise at 3D Bahnhof" : matched.worldHref === "/world/cafe" ? "Practise at 3D Café" : "Practise in 3D Open World",
    labTip: `Review ${matched.titleDe} (${matched.level}), complete its 2 exercises below, then reinforce it live in 3D.`,
  };
}

export interface ContentValidationIssue {
  entityId: string;
  severity: "error" | "warning";
  message: string;
}

export interface ContentValidationReport {
  valid: boolean;
  coursesCount: number;
  grammarTopicsCount: number;
  exercisesCount: number;
  collectionsCount: number;
  vocabularyCount: number;
  issues: ContentValidationIssue[];
}

/**
 * Automated Linguistic Content Quality Validator (Academy Spec Section 12):
 * Enforces missing article checks, missing plurals, duplicate lemmas, invalid CEFR tags,
 * missing answer keys/explanations, and broken cross-references.
 */
export function validateAcademyContent(): ContentValidationReport {
  const issues: ContentValidationIssue[] = [];
  const validLevels = new Set<string>(ALL_CEFR_LEVELS);
  const collectionIds = new Set(VOCABULARY_COLLECTIONS.map((c) => c.id));
  const grammarIds = new Set(ACADEMY_GRAMMAR_KB.map((g) => g.id));

  // 1. Validate Courses
  for (const c of ACADEMY_COURSES) {
    if (!validLevels.has(c.level)) {
      issues.push({ entityId: c.id, severity: "error", message: `Invalid CEFR level: ${c.level}` });
    }
    if (c.linkedGrammarId && !grammarIds.has(c.linkedGrammarId)) {
      issues.push({
        entityId: c.id,
        severity: "error",
        message: `Broken linkedGrammarId: ${c.linkedGrammarId}`,
      });
    }
  }

  // 2. Validate 12-field Grammar Knowledge Base
  let exercisesCount = 0;
  for (const g of ACADEMY_GRAMMAR_KB) {
    if (!validLevels.has(g.level)) {
      issues.push({ entityId: g.id, severity: "error", message: `Invalid CEFR level: ${g.level}` });
    }
    if (g.examplesDe.length === 0 || g.examplesDe.length !== g.examplesEn.length) {
      issues.push({
        entityId: g.id,
        severity: "error",
        message: "Mismatched or empty German/English examples",
      });
    }
    if (g.rules.length === 0 || g.exceptions.length === 0 || g.commonMistakes.length === 0) {
      issues.push({
        entityId: g.id,
        severity: "error",
        message: "Missing rules, exceptions, or common mistakes",
      });
    }
    for (const rel of g.relatedTopicIds) {
      if (!grammarIds.has(rel)) {
        issues.push({ entityId: g.id, severity: "error", message: `Broken relatedTopicId: ${rel}` });
      }
    }
    if (g.exercises.length < 2) {
      issues.push({
        entityId: g.id,
        severity: "error",
        message: "Grammar topic requires at least 2 validated exercises",
      });
    }
    for (const ex of g.exercises) {
      exercisesCount++;
      if (!ex.options.includes(ex.answer)) {
        issues.push({
          entityId: ex.id,
          severity: "error",
          message: `Exercise answer "${ex.answer}" missing from options`,
        });
      }
      if (!ex.explanation.trim()) {
        issues.push({ entityId: ex.id, severity: "error", message: "Missing answer explanation" });
      }
    }
  }

  // 3. Validate Vocabulary & Nouns
  const seenLemmas = new Set<string>();
  for (const v of ACADEMY_VOCABULARY) {
    const key = `${v.cefrLevel}:${v.german.toLowerCase()}`;
    if (seenLemmas.has(key)) {
      issues.push({ entityId: v.id, severity: "error", message: `Duplicate vocabulary entry: ${key}` });
    }
    seenLemmas.add(key);

    if (!validLevels.has(v.cefrLevel)) {
      issues.push({ entityId: v.id, severity: "error", message: `Invalid CEFR level: ${v.cefrLevel}` });
    }
    if (!collectionIds.has(v.collectionId)) {
      issues.push({
        entityId: v.id,
        severity: "error",
        message: `Unknown collectionId: ${v.collectionId}`,
      });
    }
    if (v.partOfSpeech === "noun") {
      if (!v.article || !["der", "die", "das"].includes(v.article)) {
        issues.push({ entityId: v.id, severity: "error", message: "Noun missing der/die/das article" });
      }
      if (!v.plural || !v.plural.trim()) {
        issues.push({ entityId: v.id, severity: "error", message: "Noun missing plural form" });
      }
    }
    if (!v.exampleDe.trim() || !v.exampleEn.trim()) {
      issues.push({ entityId: v.id, severity: "error", message: "Missing German/English example" });
    }
  }

  return {
    valid: issues.length === 0,
    coursesCount: ACADEMY_COURSES.length,
    grammarTopicsCount: ACADEMY_GRAMMAR_KB.length,
    exercisesCount,
    collectionsCount: VOCABULARY_COLLECTIONS.length,
    vocabularyCount: ACADEMY_VOCABULARY.length,
    issues,
  };
}
