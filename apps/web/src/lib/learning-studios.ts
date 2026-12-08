import type { CefrLevel } from "@/lib/api/queries";
import {
  ACADEMY_GRAMMAR_KB,
  ACADEMY_VOCABULARY,
  type AcademyGrammarTopic,
} from "@/lib/academy-curriculum";

/**
 * DeutschAI 3.0 Canonical Educational Dossiers, 18-Category Grammar Extensions,
 * 4-Skill Interactive Practice Activities (Speaking, Listening, Reading, Writing),
 * Evidence-Based Mastery Store, and Linguistic Quality Validator.
 */

export interface CityBuildingDossier {
  id: string;
  nameDe: string;
  nameEn: string;
  districtEn: string;
  cefr: CefrLevel;
  purpose: string;
  learningObjectives: readonly string[];
  activities: readonly {
    label: string;
    kind: "vocabulary" | "grammar" | "speaking" | "mission" | "listening" | "writing";
    targetRealm: "academy" | "grammar" | "vocab" | "tutor" | "skills" | "missions";
    topicId?: string;
  }[];
  linkedGrammarId: string;
  linkedVocabCollection: string;
  interiorRoute: string;
}

export const CITY_BUILDING_DOSSIERS: readonly CityBuildingDossier[] = [
  {
    id: "cafe-am-markt",
    nameDe: "Café am Markt",
    nameEn: "Market Square Café",
    districtEn: "City Centre",
    cefr: "A1",
    purpose: "Food, drinks, polite ordering, prices and everyday German café conversation.",
    learningObjectives: [
      "Order food & drinks politely using Konjunktiv II ('Ich hätte gern...')",
      "Apply masculine Akkusativ articles ('einen Kaffee', 'einen Apfelstrudel')",
      "Ask for the bill ('Die Rechnung, bitte') and tip naturally in Germany",
    ],
    activities: [
      { label: "Learn Food & Drink Vocabulary", kind: "vocabulary", targetRealm: "vocab", topicId: "food-drinks" },
      { label: "Study Akkusativ in Context", kind: "grammar", targetRealm: "grammar", topicId: "gram-a1-akkusativ" },
      { label: "Talk to the Waiter (AI Tutor)", kind: "speaking", targetRealm: "tutor" },
      { label: "Complete 6-Step Café Mission", kind: "mission", targetRealm: "missions" },
    ],
    linkedGrammarId: "gram-a1-akkusativ",
    linkedVocabCollection: "food-drinks",
    interiorRoute: "/world/cafe",
  },
  {
    id: "hauptbahnhof",
    nameDe: "Hauptbahnhof",
    nameEn: "Central Railway Station",
    districtEn: "Transport District",
    cefr: "A2",
    purpose: "Travel vocabulary, train announcements, ticket purchases, time expressions & directions.",
    learningObjectives: [
      "Understand platform (Gleis) & delay announcements",
      "Buy single & return tickets using W-Fragen and modal verbs",
      "Use 24-hour German time expressions accurately",
    ],
    activities: [
      { label: "Travel & Transport Vocabulary", kind: "vocabulary", targetRealm: "vocab", topicId: "transport" },
      { label: "Train Announcement Listening Lab", kind: "listening", targetRealm: "skills" },
      { label: "Modal Verbs & Questions Drill", kind: "grammar", targetRealm: "grammar", topicId: "gram-a1-modals" },
      { label: "Purchase a Ticket Mission", kind: "mission", targetRealm: "missions" },
    ],
    linkedGrammarId: "gram-a1-modals",
    linkedVocabCollection: "transport",
    interiorRoute: "/world/station",
  },
  {
    id: "supermarkt",
    nameDe: "Bio-Supermarkt",
    nameEn: "Neighbourhood Supermarket",
    districtEn: "Shopping District",
    cefr: "A1",
    purpose: "Groceries, quantities, packaging, prices, shopping dialogues & accusative nouns.",
    learningObjectives: [
      "Ask for weights and quantities ('200 Gramm Käse', 'eine Flasche Wasser')",
      "Distinguish 'der / die / das' and plural forms for everyday groceries",
      "Navigate German supermarket checkout phrases",
    ],
    activities: [
      { label: "Shopping & Groceries Vocab", kind: "vocabulary", targetRealm: "vocab", topicId: "shopping" },
      { label: "Articles & Gender Drill", kind: "grammar", targetRealm: "grammar", topicId: "gram-a1-articles" },
      { label: "Checkout Speaking Practice", kind: "speaking", targetRealm: "skills" },
    ],
    linkedGrammarId: "gram-a1-articles",
    linkedVocabCollection: "shopping",
    interiorRoute: "/world/supermarket",
  },
  {
    id: "wohnviertel",
    nameDe: "Berliner Wohnung",
    nameEn: "Residential Apartment",
    districtEn: "Residential District",
    cefr: "A2",
    purpose: "Home furniture, describing rooms, rental terms (Warmmiete/Kaution) & two-way prepositions.",
    learningObjectives: [
      "Name furniture with exact articles ('der Tisch', 'die Lampe', 'das Fenster')",
      "Use Wechselpräpositionen (in, auf, neben) with Dativ (location) vs Akkusativ (direction)",
      "Introduce yourself to neighbours and discuss daily routines",
    ],
    activities: [
      { label: "Inspect 3D Apartment Objects", kind: "vocabulary", targetRealm: "vocab", topicId: "home" },
      { label: "Wechselpräpositionen Grammar", kind: "grammar", targetRealm: "grammar", topicId: "gram-a2-prepositions" },
      { label: "Neighbour Small Talk (AI Tutor)", kind: "speaking", targetRealm: "tutor" },
    ],
    linkedGrammarId: "gram-a2-prepositions",
    linkedVocabCollection: "home",
    interiorRoute: "/vocabulary",
  },
  {
    id: "universitaet",
    nameDe: "Humboldt-Universität",
    nameEn: "University Campus",
    districtEn: "University District",
    cefr: "C1",
    purpose: "Academic vocabulary, seminar discussions, lecture comprehension & formal writing.",
    learningObjectives: [
      "Comprehend structured German academic arguments & Nominalstil",
      "Ask clarifying questions politely in a university seminar",
      "Write structured essays with academic connectors (dennoch, insofern)",
    ],
    activities: [
      { label: "Academic Vocabulary Studio", kind: "vocabulary", targetRealm: "vocab", topicId: "university" },
      { label: "Nominalstil & Advanced Syntax", kind: "grammar", targetRealm: "grammar", topicId: "gram-c1-nominalstil" },
      { label: "Academic Reading & Writing", kind: "writing", targetRealm: "skills" },
    ],
    linkedGrammarId: "gram-c1-nominalstil",
    linkedVocabCollection: "university",
    interiorRoute: "/world/university",
  },
  {
    id: "buero",
    nameDe: "Büro & Tech-Zentrum",
    nameEn: "Berlin Business Office",
    districtEn: "Business District",
    cefr: "B2",
    purpose: "Professional introductions, job interviews, business emails & workplace meetings.",
    learningObjectives: [
      "Present qualifications and career goals in formal 'Sie' register",
      "Draft clear German business emails and meeting summaries",
      "Use subordinate clauses ('obwohl', 'damit') and passive voice naturally",
    ],
    activities: [
      { label: "Business & Career Vocabulary", kind: "vocabulary", targetRealm: "vocab", topicId: "work" },
      { label: "Passive Voice & Formal Register", kind: "grammar", targetRealm: "grammar", topicId: "gram-b1-passiv" },
      { label: "Job Interview Simulation", kind: "speaking", targetRealm: "tutor" },
    ],
    linkedGrammarId: "gram-b1-passiv",
    linkedVocabCollection: "work",
    interiorRoute: "/world/office",
  },
  {
    id: "klinik",
    nameDe: "Klinik & Apotheke",
    nameEn: "Healthcare Clinic & Pharmacy",
    districtEn: "Healthcare District",
    cefr: "B1",
    purpose: "Body parts, describing symptoms, booking doctor appointments & pharmacy instructions.",
    learningObjectives: [
      "Describe symptoms clearly ('Ich habe seit zwei Tagen Kopfschmerzen')",
      "Book and confirm appointments with clinic receptionists",
      "Understand dosage instructions and prescriptions ('das Rezept')",
    ],
    activities: [
      { label: "Health & Medicine Vocabulary", kind: "vocabulary", targetRealm: "vocab", topicId: "health" },
      { label: "Dativ with Body & Feelings", kind: "grammar", targetRealm: "grammar", topicId: "gram-a2-dativ" },
      { label: "Doctor Appointment Dialogue", kind: "speaking", targetRealm: "tutor" },
    ],
    linkedGrammarId: "gram-a2-dativ",
    linkedVocabCollection: "health",
    interiorRoute: "/world/clinic",
  },
];

/** All 18 Canonical Grammar Categories required by DeutschAI 3.0 Section 7. */
export const GRAMMAR_18_CATEGORIES = [
  { id: "all", label: "All 18 Categories" },
  { id: "articles", label: "1. Articles" },
  { id: "nouns", label: "2. Nouns & Plurals" },
  { id: "pronouns", label: "3. Pronouns" },
  { id: "cases", label: "4. Cases (Nom/Akk/Dat/Gen)" },
  { id: "verbs", label: "5. Verbs" },
  { id: "tenses", label: "6. Tenses" },
  { id: "modals", label: "7. Modal Verbs" },
  { id: "word-order", label: "8. Word Order" },
  { id: "prepositions", label: "9. Prepositions" },
  { id: "adjectives", label: "10. Adjectives" },
  { id: "adverbs", label: "11. Adverbs" },
  { id: "negation", label: "12. Negation" },
  { id: "conjunctions", label: "13. Conjunctions" },
  { id: "subordinate", label: "14. Subordinate Clauses" },
  { id: "passive", label: "15. Passive Voice" },
  { id: "konjunktiv", label: "16. Konjunktiv" },
  { id: "relative", label: "17. Relative Clauses" },
  { id: "advanced", label: "18. Advanced Syntax" },
] as const;

/** Additional pedagogically reviewed Grammar topics ensuring complete 18-category coverage. */
export const EXTRA_GRAMMAR_TOPICS: readonly AcademyGrammarTopic[] = [
  {
    id: "gram-a1-articles",
    level: "A1",
    titleDe: "Artikel & Genus (der, die, das, ein, kein)",
    englishTranslation: "Definite, Indefinite & Negative Articles",
    provenance: "curated_curriculum",
    explanation:
      "Every German noun has one of three grammatical genders: masculine (der), feminine (die), or neuter (das). Always learn the article together with the noun; noun suffixes (-ung, -heit, -keit, -chen, -lein) reliably predict gender.",
    examplesDe: [
      "Der Tisch ist aus Holz, und die Lampe leuchtet warm.",
      "Das Fenster ist offen, aber ich habe keine Jacke dabei.",
    ],
    examplesEn: [
      "The table is made of wood, and the lamp glows warmly.",
      "The window is open, but I don't have a jacket with me.",
    ],
    sentenceStructure: "Article (der/die/das/ein/kein) + Noun — Plural always uses 'die' in Nominativ.",
    rules: [
      "Nouns ending in -ung, -heit, -keit, -schaft, -tät, -ion are always feminine (die).",
      "Nouns ending in -chen or -lein (diminutives) are always neuter (das).",
      "Use 'kein/keine' to negate nouns (never 'nicht ein').",
    ],
    exceptions: [
      "Das Mädchen (girl) is grammatically neuter because of the -chen suffix.",
      "Der Käse (cheese) is masculine despite ending in -e.",
    ],
    commonMistakes: [
      {
        wrong: "Ich habe nicht ein Auto.",
        right: "Ich habe kein Auto.",
        why: "Use 'kein' (not 'nicht ein') before an indefinite noun.",
      },
      {
        wrong: "Der Zeitung liegt auf dem Tisch.",
        right: "Die Zeitung liegt auf dem Tisch.",
        why: "Nouns ending in -ung are always feminine (die).",
      },
    ],
    exercises: [
      {
        id: "ex-art-1",
        promptEn: "Choose the correct article for 'Übung' (ends in -ung).",
        sentenceDe: "___ Übung ist sehr hilfreich.",
        options: ["Der", "Die", "Das"],
        answer: "Die",
        explanation: "Every German noun ending in -ung is feminine, so Nominativ takes 'Die'.",
      },
      {
        id: "ex-art-2",
        promptEn: "Negate the noun 'Zeit' (feminine) correctly.",
        sentenceDe: "Tut mir leid, ich habe heute ___ Zeit.",
        options: ["nicht", "kein", "keine"],
        answer: "keine",
        explanation: "Feminine noun negation requires 'keine'.",
      },
    ],
    relatedTopicIds: ["gram-a1-akkusativ"],
    realWorldUsage: "Essential in every German conversation, shopping dialogue and vocabulary review.",
    worldHref: "/vocabulary",
    mistakeCategories: ["gender", "case"],
  },
  {
    id: "gram-a1-modals",
    level: "A1",
    titleDe: "Modalverben (können, müssen, wollen, dürfen, sollen, möchten)",
    englishTranslation: "Modal Verbs & Sentence Bracket",
    provenance: "curated_curriculum",
    explanation:
      "Modal verbs express ability, necessity, permission, or desire. The conjugated modal verb sits in Position 2, while the main verb moves to the very end of the sentence in its infinitive form (Satzklammer).",
    examplesDe: [
      "Ich möchte heute einen Kaffee bestellen.",
      "Wir müssen um acht Uhr am Hauptbahnhof sein.",
    ],
    examplesEn: [
      "I would like to order a coffee today.",
      "We have to be at the central station at eight o'clock.",
    ],
    sentenceStructure: "Subject (Pos 1) + Conjugated Modal (Pos 2) + Middle Field + Infinitive (End)",
    rules: [
      "1st and 3rd person singular have identical forms with NO ending (ich kann / er kann; ich muss / sie muss).",
      "The second verb stays in infinitive form at the end without 'zu'.",
    ],
    exceptions: [
      "'möchten' is technically the Konjunktiv II of 'mögen' and acts like a polite modal verb.",
    ],
    commonMistakes: [
      {
        wrong: "Ich kann sprechen gut Deutsch.",
        right: "Ich kann gut Deutsch sprechen.",
        why: "The infinitive 'sprechen' must move to the very end of the clause.",
      },
    ],
    exercises: [
      {
        id: "ex-mod-1",
        promptEn: "Complete the modal verb sentence correctly.",
        sentenceDe: "Er ___ sehr gut Deutsch sprechen.",
        options: ["kann", "kannt", "können"],
        answer: "kann",
        explanation: "3rd person singular of 'können' has a stem vowel change and no -t ending: 'er kann'.",
      },
    ],
    relatedTopicIds: ["gram-a1-v2"],
    realWorldUsage: "Used constantly at train stations, cafés, offices and doctor appointments.",
    worldHref: "/world/station",
    mistakeCategories: ["verb_position", "conjugation"],
  },
  {
    id: "gram-a2-prepositions",
    level: "A2",
    titleDe: "Wechselpräpositionen (in, an, auf, unter, über, vor, hinter, neben, zwischen)",
    englishTranslation: "Two-Way Prepositions (Akkusativ vs. Dativ)",
    provenance: "curated_curriculum",
    explanation:
      "Nine spatial prepositions take Akkusativ when describing movement toward a destination (Wohin? — Where to?) and Dativ when describing a static location (Wo? — Where?).",
    examplesDe: [
      "Ich stelle die Lampe auf den Tisch. (Wohin? → Akkusativ)",
      "Die Lampe steht auf dem Tisch. (Wo? → Dativ)",
    ],
    examplesEn: [
      "I put the lamp onto the table. (Motion → Akkusativ)",
      "The lamp is standing on the table. (Location → Dativ)",
    ],
    sentenceStructure: "Wohin? (stellen/legen/setzen) + Akkusativ | Wo? (stehen/liegen/sitzen) + Dativ",
    rules: [
      "Action verbs showing change of place (stellen, legen, hängen, gehen) trigger Akkusativ.",
      "Position verbs showing static state (stehen, liegen, sitzen, sein) trigger Dativ.",
    ],
    exceptions: [
      "Abstract uses like 'warten auf + Akkusativ' or 'denken an + Akkusativ' have fixed cases.",
    ],
    commonMistakes: [
      {
        wrong: "Das Buch liegt auf den Tisch.",
        right: "Das Buch liegt auf dem Tisch.",
        why: "'liegen' describes a static location (Wo?), which requires Dativ ('dem Tisch').",
      },
    ],
    exercises: [
      {
        id: "ex-prep-1",
        promptEn: "Static location (Wo?): The chair is next to the table (der Tisch).",
        sentenceDe: "Der Stuhl steht neben ___ Tisch.",
        options: ["der", "den", "dem"],
        answer: "dem",
        explanation: "'stehen' answers 'Wo?' (static position), so masculine 'der Tisch' becomes Dativ 'dem Tisch'.",
      },
    ],
    relatedTopicIds: ["gram-a1-akkusativ", "gram-a2-dativ"],
    realWorldUsage: "Describing apartments, furniture placement, and giving city directions.",
    worldHref: "/vocabulary",
    mistakeCategories: ["preposition", "case"],
  },
  {
    id: "gram-b1-relative",
    level: "B1",
    titleDe: "Relativsätze (der, die, das, denen, dessen)",
    englishTranslation: "Relative Clauses & Pronouns",
    provenance: "curated_curriculum",
    explanation:
      "Relative clauses describe a noun in more detail. The relative pronoun takes its gender/number from the noun it refers to, its case from its role inside the relative clause, and sends the verb to the end.",
    examplesDe: [
      "Das ist das Café, in dem wir gestern gelernt haben.",
      "Die Ärztin, die mir geholfen hat, spricht sehr deutlich.",
    ],
    examplesEn: [
      "That is the café in which we studied yesterday.",
      "The doctor who helped me speaks very clearly.",
    ],
    sentenceStructure: "Main Clause, + Relative Pronoun (Gender from antecedent, Case from clause) + ... + Verb (End)",
    rules: [
      "Always set a comma before and after an embedded relative clause.",
      "Dativ plural relative pronoun is 'denen' (not 'den').",
    ],
    exceptions: [
      "After 'alles', 'etwas', 'nichts', or a whole clause, use 'was' instead of 'das'.",
    ],
    commonMistakes: [
      {
        wrong: "Der Mann, den dort steht, ist mein Nachbar.",
        right: "Der Mann, der dort steht, ist mein Nachbar.",
        why: "Inside the relative clause, the man is the subject (Nominativ), so use 'der'.",
      },
    ],
    exercises: [
      {
        id: "ex-rel-1",
        promptEn: "Choose the Dativ plural relative pronoun for 'die Freunde'.",
        sentenceDe: "Das sind die Freunde, mit ___ ich Deutsch übe.",
        options: ["die", "den", "denen"],
        answer: "denen",
        explanation: "'mit' requires Dativ, and the Dativ plural relative pronoun is 'denen'.",
      },
    ],
    relatedTopicIds: ["gram-a2-nebensatz"],
    realWorldUsage: "Essential for B1–C2 reading comprehension, presentations and natural descriptions.",
    worldHref: "/grammar",
    mistakeCategories: ["case", "verb_position"],
  },
];

export const ALL_GRAMMAR_KB: readonly AcademyGrammarTopic[] = [
  ...EXTRA_GRAMMAR_TOPICS,
  ...ACADEMY_GRAMMAR_KB,
];

/** Maps any topic to one or more of the 18 grammar category IDs. */
export function grammarTopicMatchesCategory(topic: AcademyGrammarTopic, categoryId: string): boolean {
  if (categoryId === "all") return true;
  const text = `${topic.id} ${topic.titleDe} ${topic.englishTranslation} ${topic.explanation}`.toLowerCase();
  const map: Record<string, string[]> = {
    articles: ["artikel", "article", "der, die, das", "genus"],
    nouns: ["noun", "plural", "nominal", "genus"],
    pronouns: ["pronomen", "pronoun", "relativ"],
    cases: ["nominativ", "akkusativ", "dativ", "genitiv", "case"],
    verbs: ["verb", "trennbar", "reflexiv", "konjug"],
    tenses: ["perfekt", "präteritum", "plusquamperfekt", "tense", "past", "futur"],
    modals: ["modal", "können", "müssen", "möchten"],
    "word-order": ["v2", "word order", "satzklammer", "stellung", "position"],
    prepositions: ["präposition", "preposition", "wechsel"],
    adjectives: ["adjektiv", "adjective", "deklination"],
    adverbs: ["adverb", "tekamolo", "modalpartikel"],
    negation: ["negation", "kein", "nicht"],
    conjunctions: ["konjunktion", "weil", "obwohl", "dass", "wenn"],
    subordinate: ["nebensatz", "subordinate", "weil", "obwohl"],
    passive: ["passiv", "passive", "werden"],
    konjunktiv: ["konjunktiv", "würde", "hätte", "wäre", "indirect"],
    relative: ["relativ", "relative"],
    advanced: ["nominalstil", "partizip", "rhetor", "c1", "c2", "syntax"],
  };
  return (map[categoryId] ?? []).some((kw) => text.includes(kw));
}

/** 4-Skill Interactive Practice Activities (Section 11 — Speaking, Listening, Reading, Writing). */
export interface SkillActivity {
  id: string;
  skill: "speaking" | "listening" | "reading" | "writing";
  cefr: CefrLevel;
  title: string;
  instruction: string;
  germanText: string;
  englishSupport: string;
  highlightedWords?: readonly { de: string; en: string }[];
  question: string;
  options?: readonly string[];
  answer?: string;
  explanation: string;
  rubricKeywords?: readonly string[];
}

export const FOUR_SKILL_ACTIVITIES: readonly SkillActivity[] = [
  {
    id: "speak-a1-intro",
    skill: "speaking",
    cefr: "A1",
    title: "Guided Self-Introduction & Café Order",
    instruction: "Listen to the model pronunciation, repeat aloud, then pick the most natural spoken response.",
    germanText: "Guten Tag! Ich heiße Alex und ich komme aus Indien. Ich hätte gern einen Kaffee, bitte.",
    englishSupport: "Good day! My name is Alex and I come from India. I would like a coffee, please.",
    question: "How do you politely ask for the menu in spoken German?",
    options: [
      "Könnte ich bitte die Speisekarte haben?",
      "Ich will Speisekarte jetzt.",
      "Wo ist essen?",
    ],
    answer: "Könnte ich bitte die Speisekarte haben?",
    explanation: "'Könnte ich bitte ... haben?' uses polite Konjunktiv II and is standard across Germany, Austria and Switzerland.",
  },
  {
    id: "speak-b1-opinion",
    skill: "speaking",
    cefr: "B1",
    title: "Expressing an Opinion (Remote Work)",
    instruction: "Practice stating and justifying a balanced viewpoint using 'einerseits ... andererseits'.",
    germanText: "Meiner Meinung nach spart Homeoffice viel Zeit, weil man nicht pendeln muss.",
    englishSupport: "In my opinion, working from home saves a lot of time because you don't have to commute.",
    question: "Which sentence puts the verb in the correct position after 'weil'?",
    options: [
      "Ich finde es gut, weil ich flexibler arbeiten kann.",
      "Ich finde es gut, weil ich kann flexibler arbeiten.",
      "Ich finde es gut, weil arbeiten ich flexibel.",
    ],
    answer: "Ich finde es gut, weil ich flexibler arbeiten kann.",
    explanation: "'weil' introduces a subordinate clause (Nebensatz), sending the conjugated verb 'kann' to the very end.",
  },
  {
    id: "listen-a2-station",
    skill: "listening",
    cefr: "A2",
    title: "Deutsche Bahn Platform Announcement",
    instruction: "Press 'Play German Audio' to hear the station announcement, then answer the comprehension question.",
    germanText: "Achtung auf Gleis vier! Der ICE fünfhundertzwölf nach München Hauptbahnhof hat heute fünfzehn Minuten Verspätung. Bitte beachten Sie: Der Zug fährt heute von Gleis sieben ab.",
    englishSupport: "Attention on platform 4! ICE 512 to Munich Central Station is 15 minutes delayed today. Please note: today the train departs from platform 7.",
    question: "From which platform does the ICE to Munich depart today?",
    options: ["Gleis 4", "Gleis 7", "Gleis 15"],
    answer: "Gleis 7",
    explanation: "The announcement states 'Der Zug fährt heute von Gleis sieben ab' (platform 7), with 15 minutes delay.",
  },
  {
    id: "listen-b1-clinic",
    skill: "listening",
    cefr: "B1",
    title: "Pharmacy Dosage Instructions",
    instruction: "Listen carefully to the pharmacist's instructions before answering.",
    germanText: "Nehmen Sie diese Tabletten bitte zweimal täglich nach dem Essen mit einem Glas Wasser ein. Fahren Sie danach bitte kein Auto.",
    englishSupport: "Please take these tablets twice daily after meals with a glass of water. Please do not drive a car afterwards.",
    question: "When should you take the tablets?",
    options: ["Twice daily after meals", "Once before breakfast", "Three times before sleep"],
    answer: "Twice daily after meals",
    explanation: "'zweimal täglich nach dem Essen' means twice a day after eating.",
  },
  {
    id: "read-a2-berlin",
    skill: "reading",
    cefr: "A2",
    title: "Wohnen in einer Berliner Altbauwohnung",
    instruction: "Read the German passage, inspect the highlighted vocabulary, and answer the inference question.",
    germanText: "Seit März wohnt Mira in einer hellen Altbauwohnung im dritten Stock. Die Wohnung hat hohe Decken, große Fenster und einen kleinen Balkon. Obwohl die Warmmiete etwas hoch ist, liebt sie die ruhige Straße und die Bäckerei direkt gegenüber.",
    englishSupport: "Since March Mira has lived in a bright historic apartment on the third floor. It has high ceilings, large windows and a small balcony. Although the all-inclusive rent is somewhat high, she loves the quiet street and the bakery directly across.",
    highlightedWords: [
      { de: "die Altbauwohnung", en: "historic pre-war apartment" },
      { de: "die Warmmiete", en: "rent including heating/utilities" },
      { de: "gegenüber", en: "across the street / opposite" },
    ],
    question: "Why does Mira enjoy her apartment despite the high rent?",
    options: [
      "It is on a quiet street right across from a bakery and has bright rooms.",
      "It includes free parking and a swimming pool.",
      "Her employer pays the entire rent.",
    ],
    answer: "It is on a quiet street right across from a bakery and has bright rooms.",
    explanation: "'Obwohl die Warmmiete etwas hoch ist, liebt sie die ruhige Straße und die Bäckerei direkt gegenüber.'",
  },
  {
    id: "write-a2-email",
    skill: "writing",
    cefr: "A2",
    title: "Write a Polite Appointment Email",
    instruction: "Write 2–3 German sentences asking to reschedule a doctor or office appointment (include 'Sehr geehrte', 'Termin', and 'bitte').",
    germanText: "Sehr geehrte Damen und Herren, ich muss meinen Termin am Dienstag leider verschieben. Hätten Sie am Donnerstag Zeit? Vielen Dank!",
    englishSupport: "Dear Sir or Madam, I unfortunately have to reschedule my appointment on Tuesday. Would you have time on Thursday? Many thanks!",
    question: "Write your German message below and run the live structure & grammar check.",
    explanation: "Formal German emails open with 'Sehr geehrte...', use 'Sie', and end with 'Mit freundlichen Grüßen' or 'Vielen Dank'.",
    rubricKeywords: ["termin", "bitte", "sehr geehrte", "hallo", "guten tag", "danke", "verschieben", "zeit"],
  },
];

/** Evidence-Based Mastery Store (Section 14: Never infer mastery from page visits). */
const EVIDENCE_KEY = "deutschai.evidence.mastery.v1";

export interface EvidenceMasteryState {
  completedGrammarIds: string[];
  masteredVocabIds: string[];
  completedSkillIds: string[];
  completedMissions: string[];
  errorCategories: Record<string, number>;
  xpEarned: number;
}

export const EMPTY_EVIDENCE: EvidenceMasteryState = {
  completedGrammarIds: [],
  masteredVocabIds: [],
  completedSkillIds: [],
  completedMissions: [],
  errorCategories: {},
  xpEarned: 0,
};

export function loadEvidenceMastery(): EvidenceMasteryState {
  if (typeof window === "undefined") return EMPTY_EVIDENCE;
  try {
    const raw = window.localStorage.getItem(EVIDENCE_KEY);
    if (!raw) return EMPTY_EVIDENCE;
    return { ...EMPTY_EVIDENCE, ...(JSON.parse(raw) as Partial<EvidenceMasteryState>) };
  } catch {
    return EMPTY_EVIDENCE;
  }
}

export function saveEvidenceMastery(state: EvidenceMasteryState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EVIDENCE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/** Real linguistic feedback engine for public & contextual AI Tutor / Writing checks. */
export function analyzeGermanInput(
  input: string,
  mode: "learning" | "immersion" | "grammar" | "vocabulary" | "exam",
): { replyDe: string; feedbackEn: string; detectedMistake?: string } {
  const clean = input.trim();
  const lower = clean.toLowerCase();

  if (lower.includes("nicht ein")) {
    return {
      replyDe: "Fast richtig! Auf Deutsch sagt man statt 'nicht ein' immer 'kein / keine / keinen'.",
      feedbackEn: "Negation rule: Replace 'nicht ein' with 'kein' (e.g., 'Ich habe kein Auto').",
      detectedMistake: "case",
    };
  }
  if (lower.includes("ich will ein ")) {
    return {
      replyDe: "Tipp für Höflichkeit und Akkusativ: Sag lieber 'Ich hätte gern einen ...' (maskulin Akkusativ)!",
      feedbackEn: "Use polite Konjunktiv II ('Ich hätte gern...') and masculine accusative 'einen' for direct objects.",
      detectedMistake: "case",
    };
  }
  if (lower.includes("weil ich kann") || lower.includes("weil ich habe") || lower.includes("weil ich bin")) {
    return {
      replyDe: "Achtung bei der Wortstellung! Nach 'weil' geht das konjugierte Verb immer ans Satzende.",
      feedbackEn: "Subordinate clause rule: After 'weil', move the conjugated verb to the end (e.g., '... weil ich Deutsch lernen kann').",
      detectedMistake: "verb_position",
    };
  }
  if (lower.includes("habe") && (lower.includes("gefahren") || lower.includes("gegangen"))) {
    return {
      replyDe: "Verben der Bewegung wie 'fahren' und 'gehen' bilden das Perfekt mit 'sein': 'Ich bin gefahren / gegangen.'",
      feedbackEn: "Perfekt auxiliary rule: Verbs of movement use 'sein', not 'haben'.",
      detectedMistake: "conjugation",
    };
  }

  // Vocabulary lookup against real reviewed ACADEMY_VOCABULARY
  const matchedWord = ACADEMY_VOCABULARY.find(
    (w) => lower.includes(w.german.toLowerCase()) || lower.includes(w.english.toLowerCase()),
  );
  if (mode === "vocabulary" && matchedWord) {
    return {
      replyDe: `${matchedWord.article ? `${matchedWord.article} ` : ""}${matchedWord.german} (${matchedWord.plural ? `Pl.: ${matchedWord.plural}` : matchedWord.partOfSpeech}) — Beispiel: „${matchedWord.exampleDe}“`,
      feedbackEn: `Meaning: ${matchedWord.english} (${matchedWord.cefrLevel}). Pronunciation: ${matchedWord.pronunciation}.`,
    };
  }

  // Grammar topic lookup against ALL_GRAMMAR_KB
  const matchedGram = ALL_GRAMMAR_KB.find(
    (g) =>
      lower.includes("akkusativ") && g.id.includes("akkusativ") ||
      lower.includes("dativ") && g.id.includes("dativ") ||
      lower.includes("perfekt") && g.id.includes("perfekt") ||
      lower.includes("artikel") && g.id.includes("articles") ||
      lower.includes("modal") && g.id.includes("modals") ||
      lower.includes("passiv") && g.id.includes("passiv"),
  );
  if ((mode === "grammar" || mode === "learning") && matchedGram) {
    return {
      replyDe: `${matchedGram.titleDe} (${matchedGram.level}): „${matchedGram.examplesDe[0]}“`,
      feedbackEn: `${matchedGram.explanation} Structure: ${matchedGram.sentenceStructure}`,
    };
  }

  if (mode === "immersion") {
    return {
      replyDe: `Sehr interessant! Du hast gesagt: „${clean}“. Magst du mir noch ein bisschen mehr darüber auf Deutsch erzählen?`,
      feedbackEn: "Immersion Mode: Keep speaking naturally! Switch to Learning Mode anytime for instant sentence-by-sentence corrections.",
    };
  }

  if (mode === "exam") {
    return {
      replyDe: `Prüfungs-Check: Dein Satz „${clean}“ ist klar verständlich. Achte für Goethe/telc auf Verbposition (Pos. 2 / Ende nach 'weil') und präzise Artikel.`,
      feedbackEn: "Exam Mode tip: Aim for varied connectors (obwohl, deshalb, außerdem) and accurate gender articles to score above 85%.",
    };
  }

  return {
    replyDe: `Gut gemacht! „${clean}“ — möchtest du dazu eine Grammatikregel, ein Beispiel oder eine Übung sehen?`,
    feedbackEn: "Try asking about 'Akkusativ', 'Dativ', 'Perfekt', 'Artikel', or write a German sentence with 'weil' to test live grammar detection.",
  };
}

/** Content Quality Validator (Section 15) verifying zero empty/broken curriculum records. */
export function validateDeutschAI3Content() {
  const issues: string[] = [];
  const seenGram = new Set<string>();
  for (const g of ALL_GRAMMAR_KB) {
    if (seenGram.has(g.id)) issues.push(`Duplicate grammar id: ${g.id}`);
    seenGram.add(g.id);
    if (!g.explanation.trim()) issues.push(`Missing explanation: ${g.id}`);
    if (g.exercises.length === 0) issues.push(`Missing exercises: ${g.id}`);
    for (const ex of g.exercises) {
      if (!ex.options.includes(ex.answer)) issues.push(`Answer not in options: ${ex.id}`);
    }
  }
  const seenVocab = new Set<string>();
  for (const v of ACADEMY_VOCABULARY) {
    if (seenVocab.has(v.id)) issues.push(`Duplicate vocab id: ${v.id}`);
    seenVocab.add(v.id);
    if (!v.english.trim() || !v.exampleDe.trim()) issues.push(`Incomplete vocab: ${v.id}`);
    if (v.partOfSpeech === "noun" && !v.article) issues.push(`Noun missing article: ${v.id}`);
  }
  return {
    valid: issues.length === 0,
    grammarTopicCount: ALL_GRAMMAR_KB.length,
    grammarCategoryCount: GRAMMAR_18_CATEGORIES.length - 1,
    vocabCount: ACADEMY_VOCABULARY.length,
    buildingDossierCount: CITY_BUILDING_DOSSIERS.length,
    fourSkillActivityCount: FOUR_SKILL_ACTIVITIES.length,
    issues,
  };
}
