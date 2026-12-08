import type { CefrLevel } from "@/lib/api/queries";

/**
 * Playable 3D Simulator Environments (Cinematic & Top-Level Pedagogy): pure domain data with
 * zero Three.js imports, shared between the 3D scene, the spatial active-recall drill engine,
 * the accessible 2D inspector, and the live AI Tutor role-play loop. Every environment maps to
 * a real backend scenario in `scenarios.yaml`.
 */

export type SimulatorId =
  | "cafe"
  | "station"
  | "supermarket"
  | "university"
  | "office"
  | "clinic";

export type CharacterMood =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "success"
  | "encouragement";

export interface SimulatorObject {
  key: string;
  article: "der" | "die" | "das";
  noun: string;
  plural: string;
  english: string;
  exampleDe: string;
  exampleEn: string;
  /** Live German grammatical case showcase (Akkusativ / Dativ transformation). */
  caseHint: string;
  /** World [x, y, z] position inside the 3D simulator room. */
  at: [number, number, number];
  height: number;
  radius: number;
}

export interface SimulatorDrill {
  id: string;
  /** The 3D object this spatial challenge flies the camera directly to. */
  objectKey: string;
  focusTag: string;
  promptEn: string;
  sentenceDe: string;
  options: readonly [string, string, string];
  correct: string;
  fullSentenceDe: string;
  grammarRule: string;
}

export interface QuickPhrase {
  de: string;
  en: string;
  grammarTag: string;
}

export interface SimulatorEnvironment {
  id: SimulatorId;
  level: CefrLevel;
  titleDe: string;
  titleEn: string;
  subtitle: string;
  /** Real backend Tutor scenario code (`backend/src/deutschai/modules/tutor/scenarios.yaml`). */
  scenarioCode: string;
  character: {
    name: string;
    roleDe: string;
    roleEn: string;
    coatColor: string;
    accentColor: string;
    position: [number, number, number];
    rotationY: number;
  };
  missionTitle: string;
  starterPromptDe: string;
  starterPromptEn: string;
  objectives: readonly string[];
  /** Case-insensitive German tokens used to detect real-time objective mastery from learner turns. */
  objectiveSignals: readonly (readonly string[])[];
  culturalNote: {
    title: string;
    body: string;
  };
  quickPhrases: readonly QuickPhrase[];
  drills: readonly SimulatorDrill[];
  objects: readonly SimulatorObject[];
}

export const SIMULATOR_ENVIRONMENTS: readonly SimulatorEnvironment[] = [
  {
    id: "cafe",
    level: "A1",
    titleDe: "das Café",
    titleEn: "German Café Simulator",
    subtitle: "Order coffee & pastries, explore café nouns in 3D, and converse live with your AI waiter.",
    scenarioCode: "restaurant",
    character: {
      name: "Lukas",
      roleDe: "der Kellner",
      roleEn: "Café Waiter",
      coatColor: "#173C30",
      accentColor: "#D7B56D",
      position: [-1.1, 0, -1.3],
      rotationY: 0.32,
    },
    missionTitle: "Order coffee & a pastry in German",
    starterPromptDe: "Ich möchte bitte einen Kaffee und ein Croissant.",
    starterPromptEn: "I would like a coffee and a croissant, please.",
    objectives: [
      "Greet the waiter politely (Guten Tag / Hallo)",
      "Order a drink & pastry using Akkusativ (einen Kaffee / ein Croissant)",
      "Ask about the menu or make a polite request (mit Milch / ohne Zucker)",
      "Ask for the bill politely (Die Rechnung, bitte / Zahlen, bitte)",
    ],
    objectiveSignals: [
      ["guten tag", "guten morgen", "hallo", "servus", "moin"],
      ["einen kaffee", "ein croissant", "möchte", "hätte gern", "kuchen", "wasser"],
      ["speisekarte", "milch", "zucker", "hafermilch", "empfehlen", "gibt es", "bitte"],
      ["rechnung", "zahlen", "bezahlen", "karte", "bar", "danke"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Trinkgeld & Bezahlen in Deutschland",
      body: "In German cafés, waiters rarely bring the bill until you say „Die Rechnung, bitte!“ or „Wir möchten gern zahlen.“ Instead of leaving coins on the table, state the rounded total when paying (e.g., „Stimmt so“ or „Machen Sie 10 Euro“).",
    },
    quickPhrases: [
      { de: "Guten Tag! Kann ich bitte die Speisekarte sehen?", en: "Hello! May I see the menu please?", grammarTag: "Modal verb + Infinitiv" },
      { de: "Ich hätte gern einen Kaffee mit Milch und ein Croissant.", en: "I'd like a coffee with milk and a croissant.", grammarTag: "Konjunktiv II + Akkusativ" },
      { de: "Welchen Kuchen können Sie heute empfehlen?", en: "Which cake can you recommend today?", grammarTag: "Akkusativ Maskulin (welchen)" },
      { de: "Die Rechnung, bitte! Kann ich mit Karte zahlen?", en: "The bill, please! May I pay by card?", grammarTag: "Polite checkout" },
    ],
    drills: [
      {
        id: "cafe-1",
        objectKey: "coffee",
        focusTag: "Akkusativ Maskulin",
        promptEn: "Order a coffee politely (der Kaffee → Akkusativ):",
        sentenceDe: "Ich möchte bitte ___ Kaffee mit Milch.",
        options: ["ein", "einen", "eine"],
        correct: "einen",
        fullSentenceDe: "Ich möchte bitte einen Kaffee mit Milch.",
        grammarRule: "Kaffee is masculine (der Kaffee). After möchte/nehmen (Akkusativ), ein changes to einen.",
      },
      {
        id: "cafe-2",
        objectKey: "croissant",
        focusTag: "Neutrum Artikel",
        promptEn: "Choose the right article for the pastry on the plate:",
        sentenceDe: "___ Croissant ist heute ganz frisch.",
        options: ["Der", "Die", "Das"],
        correct: "Das",
        fullSentenceDe: "Das Croissant ist heute ganz frisch.",
        grammarRule: "Croissant is a French loanword that takes the neuter article das in German (das Croissant).",
      },
      {
        id: "cafe-3",
        objectKey: "menu",
        focusTag: "Kompositum-Genus",
        promptEn: "Ask to see the menu (die Speise + die Karte):",
        sentenceDe: "Kann ich bitte ___ Speisekarte sehen?",
        options: ["den", "die", "das"],
        correct: "die",
        fullSentenceDe: "Kann ich bitte die Speisekarte sehen?",
        grammarRule: "Compound nouns always inherit the gender of the final word: die Karte → die Speisekarte.",
      },
      {
        id: "cafe-4",
        objectKey: "water",
        focusTag: "Adjektivendung Neutrum",
        promptEn: "Order still water cleanly:",
        sentenceDe: "Ich nehme ___ stilles Wasser, bitte.",
        options: ["ein", "eine", "einen"],
        correct: "ein",
        fullSentenceDe: "Ich nehme ein stilles Wasser, bitte.",
        grammarRule: "Wasser is neuter (das Wasser). In the Akkusativ, neuter indefinite remains ein.",
      },
    ],
    objects: [
      {
        key: "coffee",
        article: "der",
        noun: "Kaffee",
        plural: "Kaffees",
        english: "coffee",
        exampleDe: "Ich möchte bitte einen Kaffee mit Milch.",
        exampleEn: "I would like a coffee with milk, please.",
        caseHint: "Akkusativ: einen Kaffee · Dativ: mit einem Kaffee",
        at: [0.9, 0.78, 0.7],
        height: 0.22,
        radius: 0.14,
      },
      {
        key: "croissant",
        article: "das",
        noun: "Croissant",
        plural: "Croissants",
        english: "croissant",
        exampleDe: "Das Croissant ist heute ganz frisch.",
        exampleEn: "The croissant is very fresh today.",
        caseHint: "Akkusativ: ein Croissant · Dativ: zu dem Croissant",
        at: [1.35, 0.78, 0.82],
        height: 0.14,
        radius: 0.16,
      },
      {
        key: "menu",
        article: "die",
        noun: "Speisekarte",
        plural: "Speisekarten",
        english: "menu",
        exampleDe: "Kann ich bitte die Speisekarte sehen?",
        exampleEn: "May I please see the menu?",
        caseHint: "Akkusativ: die Speisekarte · Dativ: auf der Speisekarte",
        at: [0.65, 0.78, 1.02],
        height: 0.26,
        radius: 0.16,
      },
      {
        key: "cake",
        article: "der",
        noun: "Kuchen",
        plural: "Kuchen",
        english: "cake",
        exampleDe: "Ein Stück Apfelkuchen, bitte!",
        exampleEn: "A slice of apple cake, please!",
        caseHint: "Akkusativ: den Kuchen · Dativ: von dem Kuchen",
        at: [-0.25, 1.06, -1.95],
        height: 0.24,
        radius: 0.22,
      },
      {
        key: "espresso",
        article: "die",
        noun: "Kaffeemaschine",
        plural: "Kaffeemaschinen",
        english: "espresso machine",
        exampleDe: "Die Kaffeemaschine macht frischen Espresso.",
        exampleEn: "The espresso machine makes fresh espresso.",
        caseHint: "Akkusativ: die Kaffeemaschine · Dativ: mit der Kaffeemaschine",
        at: [-2.05, 1.06, -2.05],
        height: 0.56,
        radius: 0.38,
      },
      {
        key: "water",
        article: "das",
        noun: "Wasser",
        plural: "Wässer",
        english: "water",
        exampleDe: "Ein stilles Wasser, bitte.",
        exampleEn: "A still water, please.",
        caseHint: "Akkusativ: ein Wasser · Dativ: mit kaltem Wasser",
        at: [1.45, 0.78, 0.45],
        height: 0.28,
        radius: 0.1,
      },
    ],
  },
  {
    id: "station",
    level: "A2",
    titleDe: "der Bahnhof",
    titleEn: "German Railway Station",
    subtitle: "Inspect departures, interact with the arriving Regionalbahn doors, and buy tickets in German.",
    scenarioCode: "travel",
    character: {
      name: "Frau Weber",
      roleDe: "die Schaffnerin",
      roleEn: "DB Ticket Agent",
      coatColor: "#1D3549",
      accentColor: "#B85C38",
      position: [-1.4, 0, -1.2],
      rotationY: 0.42,
    },
    missionTitle: "Buy a train ticket & find your platform",
    starterPromptDe: "Guten Tag! Wann fährt der nächste Zug nach München ab?",
    starterPromptEn: "Hello! When does the next train to Munich depart?",
    objectives: [
      "Ask when the next train departs to your destination (abfahren)",
      "Buy a single or return ticket (einfach / hin und zurück)",
      "Ask which platform (Gleis) the train leaves from",
      "Confirm whether you need to change trains (umsteigen)",
    ],
    objectiveSignals: [
      ["wann", "abfahrt", "fährt", "nächste zug", "nach"],
      ["fahrkarte", "ticket", "einfach", "hin und zurück", "zweite klasse", "erste klasse"],
      ["gleis", "bahnsteig", "welchem", "wo fährt"],
      ["umsteigen", "direkt", "verbindung", "verspätung"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Gleiswechsel & Entwerter bei der Bahn",
      body: "Always watch the blue departure board (Anzeigetafel) for sudden Gleiswechsel (platform changes) and listen for „Vorsicht bei der Einfahrt!“. For regional paper tickets, validate them at the little orange/blue Entwerter box before boarding.",
    },
    quickPhrases: [
      { de: "Wann fährt der nächste Zug nach München ab?", en: "When does the next train to Munich depart?", grammarTag: "Separable verb ab·fahren" },
      { de: "Eine Fahrkarte nach München, hin und zurück, bitte.", en: "A return ticket to Munich, please.", grammarTag: "Travel idioms" },
      { de: "Von welchem Gleis fährt der Zug ab?", en: "Which platform does the train leave from?", grammarTag: "Dativ after von" },
      { de: "Muss ich unterwegs umsteigen oder fährt er direkt?", en: "Do I have to change trains or is it direct?", grammarTag: "Modal + separable verb" },
    ],
    drills: [
      {
        id: "station-1",
        objectKey: "train",
        focusTag: "Trennbare Verben",
        promptEn: "Complete the separable verb abfahren (depart):",
        sentenceDe: "Der Zug nach Berlin fährt auf Gleis vier ___.",
        options: ["ab", "auf", "um"],
        correct: "ab",
        fullSentenceDe: "Der Zug nach Berlin fährt auf Gleis vier ab.",
        grammarRule: "In main clauses, the separable prefix of abfahren moves to the very end of the sentence (Satzklammer).",
      },
      {
        id: "station-2",
        objectKey: "board",
        focusTag: "Wechselpräposition + Dativ",
        promptEn: "Location on the board (static → Dativ Feminin):",
        sentenceDe: "Auf ___ Anzeigetafel steht die Abfahrtszeit.",
        options: ["die", "der", "dem"],
        correct: "der",
        fullSentenceDe: "Auf der Anzeigetafel steht die Abfahrtszeit.",
        grammarRule: "Anzeigetafel is feminine (die Tafel). Answering Wo? (location) requires Dativ: die → der.",
      },
      {
        id: "station-3",
        objectKey: "ticket_machine",
        focusTag: "Präposition an + dem",
        promptEn: "Say you buy the ticket at the ticket machine:",
        sentenceDe: "Ich kaufe die Fahrkarte ___ Fahrkartenautomaten.",
        options: ["am", "im", "auf"],
        correct: "am",
        fullSentenceDe: "Ich kaufe die Fahrkarte am Fahrkartenautomaten.",
        grammarRule: "an + dem contracts to am (at the machine). Automat is also a weak masculine noun (+en in Dativ).",
      },
      {
        id: "station-4",
        objectKey: "suitcase",
        focusTag: "Possessivartikel Maskulin",
        promptEn: "Describe your heavy suitcase (der Koffer):",
        sentenceDe: "___ Koffer ist heute sehr schwer.",
        options: ["Mein", "Meine", "Meinen"],
        correct: "Mein",
        fullSentenceDe: "Mein Koffer ist heute sehr schwer.",
        grammarRule: "As the Nominativ subject, masculine der Koffer takes mein without an ending.",
      },
    ],
    objects: [
      {
        key: "train",
        article: "der",
        noun: "Zug",
        plural: "Züge",
        english: "train (click to open doors!)",
        exampleDe: "Der Zug nach Berlin fährt auf Gleis vier ab.",
        exampleEn: "The train to Berlin departs from platform four.",
        caseHint: "Akkusativ: den Zug · Dativ: mit dem Zug",
        at: [1.9, 0, -2.6],
        height: 1.55,
        radius: 1.6,
      },
      {
        key: "ticket_machine",
        article: "der",
        noun: "Fahrkartenautomat",
        plural: "Fahrkartenautomaten",
        english: "ticket machine",
        exampleDe: "Ich kaufe die Fahrkarte am Automaten.",
        exampleEn: "I buy the ticket at the ticket machine.",
        caseHint: "N-Deklination: am Fahrkartenautomaten",
        at: [-2.45, 0, -1.9],
        height: 1.75,
        radius: 0.45,
      },
      {
        key: "board",
        article: "die",
        noun: "Anzeigetafel",
        plural: "Anzeigetafeln",
        english: "departure board",
        exampleDe: "Auf der Anzeigetafel steht die Abfahrtszeit.",
        exampleEn: "The departure time is shown on the departure board.",
        caseHint: "Dativ (Wo?): auf der Anzeigetafel",
        at: [0.15, 2.25, -2.25],
        height: 0.65,
        radius: 0.9,
      },
      {
        key: "suitcase",
        article: "der",
        noun: "Koffer",
        plural: "Koffer",
        english: "suitcase",
        exampleDe: "Mein Koffer ist heute sehr schwer.",
        exampleEn: "My suitcase is very heavy today.",
        caseHint: "Akkusativ: meinen Koffer · Dativ: mit dem Koffer",
        at: [0.85, 0, 0.95],
        height: 0.65,
        radius: 0.28,
      },
      {
        key: "clock",
        article: "die",
        noun: "Bahnhofsuhr",
        plural: "Bahnhofsuhren",
        english: "station clock",
        exampleDe: "Die Bahnhofsuhr zeigt genau zwölf Uhr.",
        exampleEn: "The station clock shows exactly twelve o'clock.",
        caseHint: "Akkusativ: die Bahnhofsuhr · Dativ: unter der Bahnhofsuhr",
        at: [-2.4, 2.35, 0.35],
        height: 0.55,
        radius: 0.28,
      },
    ],
  },
  {
    id: "supermarket",
    level: "A1",
    titleDe: "der Supermarkt",
    titleEn: "German Biomarkt Simulator",
    subtitle: "Inspect fresh German groceries, master der/die/das food articles, and check out in German.",
    scenarioCode: "shopping",
    character: {
      name: "Hannah",
      roleDe: "die Verkäuferin",
      roleEn: "Market Cashier",
      coatColor: "#2F5D4A",
      accentColor: "#D7B56D",
      position: [-1.55, 0, -1.1],
      rotationY: 0.48,
    },
    missionTitle: "Shop for groceries & ask for prices",
    starterPromptDe: "Entschuldigung, wie viel kostet das frische Brot?",
    starterPromptEn: "Excuse me, how much does the fresh bread cost?",
    objectives: [
      "Ask where a food item is located or how much it costs",
      "Use German quantities (ein Kilo, eine Packung, vier Äpfel)",
      "Ask whether you can pay by card (Kann ich mit Karte zahlen?)",
      "Thank the cashier politely (Vielen Dank, schönen Tag noch!)",
    ],
    objectiveSignals: [
      ["wo finde", "wie viel", "kostet", "kosten", "wo ist", "gibt es"],
      ["kilo", "gramm", "packung", "stück", "äpfel", "brot", "milch", "nehme"],
      ["karte", "bar", "zahlen", "bezahlen", "tüte", "kassenbon"],
      ["danke", "vielen dank", "schönen tag", "tschüss", "wiedersehen"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Pfand, Einkaufstasche & schnelles Einpacken",
      body: "Bring your own reusable bag (Stoffbeutel) and a 1-Euro coin for the Einkaufswagen! Most bottles include Pfand (deposit, 8–25 cents) returned at the Pfandautomat. At the Kasse, pack quickly — Germans value efficient checkout!",
    },
    quickPhrases: [
      { de: "Entschuldigung, wo finde ich bitte die frische Milch?", en: "Excuse me, where can I find the fresh milk?", grammarTag: "Polite question" },
      { de: "Ich nehme ein Kilo Äpfel und ein Vollkornbrot.", en: "I'll take a kilo of apples and a whole-grain loaf.", grammarTag: "Quantities + Akkusativ" },
      { de: "Kann ich hier mit Karte zahlen? Ich brauche keine Tüte.", en: "Can I pay by card? I don't need a bag.", grammarTag: "Negation keine (Fem.)" },
      { de: "Vielen Dank! Ich wünsche Ihnen noch einen schönen Tag.", en: "Thank you! Have a lovely day.", grammarTag: "Dativ Ihnen + Akkusativ" },
    ],
    drills: [
      {
        id: "market-1",
        objectKey: "cart",
        focusTag: "Präposition für + Akkusativ",
        promptEn: "für ALWAYS takes Akkusativ (der Einkaufswagen):",
        sentenceDe: "Für ___ Einkaufswagen braucht man eine Münze.",
        options: ["der", "den", "dem"],
        correct: "den",
        fullSentenceDe: "Für den Einkaufswagen braucht man eine Münze.",
        grammarRule: "The preposition für always governs the Akkusativ case. Masculine der changes to den.",
      },
      {
        id: "market-2",
        objectKey: "checkout",
        focusTag: "Dativ Feminin (Wo?)",
        promptEn: "Say you pay at the checkout counter (die Kasse):",
        sentenceDe: "Ich bezahle an ___ Kasse mit Karte.",
        options: ["die", "der", "den"],
        correct: "der",
        fullSentenceDe: "Ich bezahle an der Kasse mit Karte.",
        grammarRule: "Answering Wo? (static location) puts feminine die Kasse into the Dativ: an der Kasse.",
      },
      {
        id: "market-3",
        objectKey: "apple",
        focusTag: "Umlaut-Plural",
        promptEn: "Pick the correct plural form of der Apfel:",
        sentenceDe: "Ich nehme vier rote ___, bitte.",
        options: ["Apfel", "Apfels", "Äpfel"],
        correct: "Äpfel",
        fullSentenceDe: "Ich nehme vier rote Äpfel, bitte.",
        grammarRule: "der Apfel forms its plural with an Umlaut shift: die Äpfel (never Apfels!).",
      },
      {
        id: "market-4",
        objectKey: "bread",
        focusTag: "Genus Neutrum",
        promptEn: "Choose the article for whole-grain bread:",
        sentenceDe: "___ Vollkornbrot riecht heute wunderbar.",
        options: ["Der", "Die", "Das"],
        correct: "Das",
        fullSentenceDe: "Das Vollkornbrot riecht heute wunderbar.",
        grammarRule: "das Brot is neuter, so every compound bread (das Vollkornbrot, das Bauernbrot) is also das.",
      },
    ],
    objects: [
      {
        key: "apple",
        article: "der",
        noun: "Apfel",
        plural: "Äpfel",
        english: "apple",
        exampleDe: "Ich nehme vier rote Äpfel, bitte.",
        exampleEn: "I'll take four red apples, please.",
        caseHint: "Akkusativ: einen Apfel · Plural: die Äpfel",
        at: [1.45, 0.85, -1.65],
        height: 0.2,
        radius: 0.16,
      },
      {
        key: "bread",
        article: "das",
        noun: "Brot",
        plural: "Brote",
        english: "bread",
        exampleDe: "Das Vollkornbrot riecht wunderbar.",
        exampleEn: "The whole-grain bread smells wonderful.",
        caseHint: "Akkusativ: ein Brot · Dativ: mit frischem Brot",
        at: [0.45, 0.85, -1.65],
        height: 0.22,
        radius: 0.22,
      },
      {
        key: "milk",
        article: "die",
        noun: "Milch",
        plural: "— (uncountable)",
        english: "milk",
        exampleDe: "Wo finde ich bitte die frische Milch?",
        exampleEn: "Where can I find the fresh milk, please?",
        caseHint: "Akkusativ: die Milch · Dativ: mit kalter Milch",
        at: [2.25, 0.92, -0.45],
        height: 0.34,
        radius: 0.12,
      },
      {
        key: "cart",
        article: "der",
        noun: "Einkaufswagen",
        plural: "Einkaufswagen",
        english: "shopping cart",
        exampleDe: "Für den Einkaufswagen braucht man eine Münze.",
        exampleEn: "You need a coin for the shopping cart.",
        caseHint: "Akkusativ: für den Einkaufswagen",
        at: [0.85, 0, 1.05],
        height: 0.88,
        radius: 0.48,
      },
      {
        key: "checkout",
        article: "die",
        noun: "Kasse",
        plural: "Kassen",
        english: "checkout counter",
        exampleDe: "Ich bezahle an der Kasse mit Karte.",
        exampleEn: "I pay by card at the checkout counter.",
        caseHint: "Dativ (Wo?): an der Kasse",
        at: [-1.45, 0, -0.1],
        height: 0.95,
        radius: 0.65,
      },
    ],
  },
  {
    id: "university",
    level: "C1",
    titleDe: "die Universität",
    titleEn: "German Lecture Hall & Library",
    subtitle: "Step into a German Hörsaal, review academic nouns, and practise university discussions.",
    scenarioCode: "university",
    character: {
      name: "Prof. Dr. Becker",
      roleDe: "der Professor",
      roleEn: "University Lecturer",
      coatColor: "#3A312A",
      accentColor: "#D7B56D",
      position: [-0.9, 0, -1.65],
      rotationY: 0.2,
    },
    missionTitle: "Discuss a seminar topic & ask academic questions",
    starterPromptDe: "Guten Tag, Herr Professor. Ich hätte eine Frage zur Hausarbeit.",
    starterPromptEn: "Good afternoon, Professor. I have a question about the term paper.",
    objectives: [
      "Address the professor formally using Sie and Konjunktiv II (Ich hätte / Könnten Sie)",
      "Explain your study subject, thesis, or seminar topic clearly",
      "Ask about deadlines, sources, or exam registration (Abgabefrist / Literatur)",
      "Summarize the next step politely before concluding",
    ],
    objectiveSignals: [
      ["herr professor", "hätte", "könnten", "dürfte", "sprechstunde"],
      ["hausarbeit", "seminar", "thema", "studium", "these", "forschung", "fakultät"],
      ["frist", "abgabe", "quellen", "literatur", "prüfung", "anmeldung", "umfang"],
      ["vielen dank", "zusammenfassen", "nächsten schritt", "werde ich", "verstanden"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Klopfen im Hörsaal & das akademische Viertel (c.t.)",
      body: "At German universities, students knock politely on wooden desks (Klopfen) rather than clapping at the end of a lecture. Also watch for „c.t.“ (cum tempore): a lecture listed for 10 Uhr c.t. actually starts at 10:15!",
    },
    quickPhrases: [
      { de: "Guten Tag, Herr Professor. Hätten Sie kurz Zeit für eine Rückfrage?", en: "Good day, Professor. Would you have a moment for a follow-up question?", grammarTag: "Konjunktiv II Formal" },
      { de: "In meiner Hausarbeit untersuche ich die Auswirkungen auf den Arbeitsmarkt.", en: "In my term paper I examine the effects on the labour market.", grammarTag: "C1 Academic Verb" },
      { de: "Welche Primärquellen würden Sie mir für das Literaturverzeichnis empfehlen?", en: "Which primary sources would you recommend for my bibliography?", grammarTag: "Dativ + Konjunktiv II" },
      { de: "Vielen Dank für die hilfreichen Hinweise — ich überarbeite die Gliederung bis Freitag.", en: "Thank you for the helpful pointers — I'll revise the outline by Friday.", grammarTag: "Academic closing" },
    ],
    drills: [
      {
        id: "uni-1",
        objectKey: "book",
        focusTag: "Trennbare Verben + Dativ",
        promptEn: "Complete the academic library sentence (ausleihen):",
        sentenceDe: "Ich leihe das Fachbuch in ___ Bibliothek aus.",
        options: ["die", "der", "dem"],
        correct: "der",
        fullSentenceDe: "Ich leihe das Fachbuch in der Bibliothek aus.",
        grammarRule: "die Bibliothek is feminine. Static location (Wo?) triggers Dativ: in der Bibliothek.",
      },
      {
        id: "uni-2",
        objectKey: "lectern",
        focusTag: "Dativ-Kontraktion",
        promptEn: "Say where the professor is standing (das Pult):",
        sentenceDe: "Der Professor steht ___ Pult vor dem Hörsaal.",
        options: ["am", "im", "zum"],
        correct: "am",
        fullSentenceDe: "Der Professor steht am Pult vor dem Hörsaal.",
        grammarRule: "Standing right next to/at a lectern uses an + dem (Dativ neuter) → am Pult.",
      },
      {
        id: "uni-3",
        objectKey: "board",
        focusTag: "Superlativ-Deklination",
        promptEn: "Agree the superlative adjective with plural die Begriffe:",
        sentenceDe: "Die ___ Begriffe stehen an der Tafel.",
        options: ["wichtigste", "wichtigsten", "wichtigster"],
        correct: "wichtigsten",
        fullSentenceDe: "Die wichtigsten Begriffe stehen an der Tafel.",
        grammarRule: "After definite plural article die, every adjective takes the weak -en ending: die wichtigsten Begriffe.",
      },
      {
        id: "uni-4",
        objectKey: "bookshelf",
        focusTag: "Konjunktiv II Höflichkeit",
        promptEn: "Ask the professor politely using Konjunktiv II:",
        sentenceDe: "Ich ___ noch eine Frage zur Literaturliste.",
        options: ["habe", "hätte", "hatte"],
        correct: "hätte",
        fullSentenceDe: "Ich hätte noch eine Frage zur Literaturliste.",
        grammarRule: "In formal German academia, Konjunktiv II (ich hätte / könnten Sie) softens direct requests.",
      },
    ],
    objects: [
      {
        key: "lectern",
        article: "das",
        noun: "Pult",
        plural: "Pulte",
        english: "lectern / podium",
        exampleDe: "Der Professor steht am Pult vor dem Hörsaal.",
        exampleEn: "The professor stands at the lectern in front of the lecture hall.",
        caseHint: "Dativ: am Pult (an + dem)",
        at: [-0.15, 0, -1.35],
        height: 1.12,
        radius: 0.42,
      },
      {
        key: "board",
        article: "die",
        noun: "Tafel",
        plural: "Tafeln",
        english: "chalkboard",
        exampleDe: "Die wichtigsten Begriffe stehen an der Tafel.",
        exampleEn: "The most important terms are written on the board.",
        caseHint: "Dativ (Wo?): an der Tafel · Akkusativ (Wohin?): an die Tafel",
        at: [0.2, 1.35, -2.35],
        height: 1.15,
        radius: 1.2,
      },
      {
        key: "bookshelf",
        article: "das",
        noun: "Bücherregal",
        plural: "Bücherregale",
        english: "library bookshelf",
        exampleDe: "Im Bücherregal stehen deutsche Fachbücher.",
        exampleEn: "German specialist books stand on the bookshelf.",
        caseHint: "Dativ: im Bücherregal (in + dem)",
        at: [-2.5, 0, -1.5],
        height: 2.0,
        radius: 0.55,
      },
      {
        key: "book",
        article: "das",
        noun: "Fachbuch",
        plural: "Fachbücher",
        english: "textbook",
        exampleDe: "Ich leihe das Fachbuch in der Bibliothek aus.",
        exampleEn: "I borrow the textbook from the library.",
        caseHint: "Akkusativ: das Fachbuch · Genitiv: des Fachbuches",
        at: [1.15, 0.78, 0.75],
        height: 0.14,
        radius: 0.22,
      },
      {
        key: "laptop",
        article: "der",
        noun: "Laptop",
        plural: "Laptops",
        english: "laptop",
        exampleDe: "Ich schreibe meine Mitschriften am Laptop.",
        exampleEn: "I write my lecture notes on my laptop.",
        caseHint: "Dativ: am Laptop · Akkusativ: den Laptop",
        at: [0.45, 0.78, 0.85],
        height: 0.28,
        radius: 0.26,
      },
    ],
  },
  {
    id: "office",
    level: "B2",
    titleDe: "das Büro",
    titleEn: "Professional Germany & Interview Room",
    subtitle: "Enter a modern Berlin meeting room and practise job interviews and workplace German live.",
    scenarioCode: "job_interview",
    character: {
      name: "Frau Lindner",
      roleDe: "die Personalreferentin",
      roleEn: "Hiring Manager",
      coatColor: "#15362B",
      accentColor: "#D7B56D",
      position: [-0.85, 0, -1.3],
      rotationY: 0.25,
    },
    missionTitle: "Succeed in a German job interview",
    starterPromptDe: "Vielen Dank für die Einladung zum Vorstellungsgespräch.",
    starterPromptEn: "Thank you very much for inviting me to the job interview.",
    objectives: [
      "Introduce your professional background confidently in German",
      "Explain why you want to work in Germany and at this company",
      "Describe a strength or project using connectors (außerdem, deshalb, obwohl)",
      "Ask a thoughtful question about the team, culture, or onboarding",
    ],
    objectiveSignals: [
      ["einladung", "erfahrung", "gearbeitet", "beruf", "lebenslauf", "studiert"],
      ["unternehmen", "stelle", "position", "deutschland", "interessiere", "bewerbe"],
      ["außerdem", "deshalb", "obwohl", "darüber hinaus", "projekt", "stärke", "verantwortung"],
      ["team", "einarbeitung", "aufgaben", "wie sieht", "nächsten schritte", "frage"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Vorstellungsgespräch & Pünktlichkeit in Berlin",
      body: "Arrive 5–10 minutes early (fünf Minuten vor der Zeit ist des Deutschen Pünktlichkeit!), keep Sie until explicitly offered Du, and structure answers clearly with connectors like „Darüber hinaus…“ and „Zusammenfassend…“.",
    },
    quickPhrases: [
      { de: "Vielen Dank für die Einladung — ich freue mich sehr auf unser Gespräch.", en: "Thank you for the invitation — I look forward to our conversation.", grammarTag: "sich freuen auf + Akk." },
      { de: "In meiner letzten Position war ich für internationale Projekte verantwortlich.", en: "In my previous role I was responsible for international projects.", grammarTag: "Präteritum + für" },
      { de: "Darüber hinaus arbeite ich gern strukturiert im Team.", en: "Furthermore, I enjoy working in a structured way in a team.", grammarTag: "B2 Konnektor (V2 inversion)" },
      { de: "Wie sieht die Einarbeitung in den ersten drei Monaten aus?", en: "What does onboarding look like in the first three months?", grammarTag: "Separable verb aus·sehen" },
    ],
    drills: [
      {
        id: "office-1",
        objectKey: "folder",
        focusTag: "Adjektivdeklination Maskulin",
        promptEn: "Present your up-to-date CV (der Lebenslauf):",
        sentenceDe: "Hier ist mein ___ Lebenslauf.",
        options: ["aktuelle", "aktueller", "aktuellen"],
        correct: "aktueller",
        fullSentenceDe: "Hier ist mein aktueller Lebenslauf.",
        grammarRule: "After ein/mein (zero ending in masculine Nominativ), the adjective carries the masculine signal -er: mein aktueller Lebenslauf.",
      },
      {
        id: "office-2",
        objectKey: "desk",
        focusTag: "Wechselpräposition + Dativ",
        promptEn: "Static location on the conference table (der Konferenztisch):",
        sentenceDe: "Alle Unterlagen liegen auf ___ Konferenztisch.",
        options: ["den", "der", "dem"],
        correct: "dem",
        fullSentenceDe: "Alle Unterlagen liegen auf dem Konferenztisch.",
        grammarRule: "liegen (lying) indicates static position → Dativ. Masculine der Konferenztisch becomes dem Konferenztisch.",
      },
      {
        id: "office-3",
        objectKey: "laptop",
        focusTag: "Höflichkeitsform Dativ",
        promptEn: "Tell the hiring manager you will email the files to her:",
        sentenceDe: "Ich schicke ___ die Unterlagen noch heute per E-Mail.",
        options: ["Sie", "Ihnen", "Ihr"],
        correct: "Ihnen",
        fullSentenceDe: "Ich schicke Ihnen die Unterlagen noch heute per E-Mail.",
        grammarRule: "schicken takes a Dativ recipient (to whom?). Formal Sie becomes capitalized Ihnen in Dativ.",
      },
      {
        id: "office-4",
        objectKey: "screen",
        focusTag: "Nomen auf -tion",
        promptEn: "Select the gender of Präsentation:",
        sentenceDe: "___ Präsentation beginnt pünktlich um zehn Uhr.",
        options: ["Der", "Die", "Das"],
        correct: "Die",
        fullSentenceDe: "Die Präsentation beginnt pünktlich um zehn Uhr.",
        grammarRule: "100% of German nouns ending in -tion (Präsentation, Position, Organisation) are feminine: die.",
      },
    ],
    objects: [
      {
        key: "screen",
        article: "die",
        noun: "Präsentation",
        plural: "Präsentationen",
        english: "presentation screen",
        exampleDe: "Unsere Präsentation beginnt um zehn Uhr.",
        exampleEn: "Our presentation begins at ten o'clock.",
        caseHint: "Endung -tion → immer feminin (die)",
        at: [0.15, 1.35, -2.35],
        height: 1.05,
        radius: 1.15,
      },
      {
        key: "desk",
        article: "der",
        noun: "Konferenztisch",
        plural: "Konferenztische",
        english: "conference table",
        exampleDe: "Alle Unterlagen liegen auf dem Konferenztisch.",
        exampleEn: "All documents are lying on the conference table.",
        caseHint: "Dativ (Wo?): auf dem Konferenztisch",
        at: [0.65, 0, 0.55],
        height: 0.76,
        radius: 1.15,
      },
      {
        key: "laptop",
        article: "der",
        noun: "Laptop",
        plural: "Laptops",
        english: "work laptop",
        exampleDe: "Ich schicke Ihnen die Unterlagen per E-Mail.",
        exampleEn: "I will send you the documents by email.",
        caseHint: "Akkusativ: meinen Laptop · Dativ: am Laptop",
        at: [0.95, 0.78, 0.6],
        height: 0.28,
        radius: 0.26,
      },
      {
        key: "folder",
        article: "der",
        noun: "Lebenslauf",
        plural: "Lebensläufe",
        english: "CV / résumé portfolio",
        exampleDe: "Hier ist mein aktueller Lebenslauf.",
        exampleEn: "Here is my current résumé.",
        caseHint: "Akkusativ: meinen Lebenslauf · Dativ: im Lebenslauf",
        at: [0.25, 0.78, 0.75],
        height: 0.08,
        radius: 0.22,
      },
      {
        key: "plant",
        article: "die",
        noun: "Pflanze",
        plural: "Pflanzen",
        english: "office plant",
        exampleDe: "Die grüne Pflanze macht das Büro freundlich.",
        exampleEn: "The green plant makes the office welcoming.",
        caseHint: "Akkusativ: die grüne Pflanze · Dativ: neben der Pflanze",
        at: [-2.35, 0, -1.95],
        height: 1.25,
        radius: 0.35,
      },
    ],
  },
  {
    id: "clinic",
    level: "B2",
    titleDe: "die Klinik",
    titleEn: "German Healthcare Clinic & Pharmacy",
    subtitle: "Enter a Charité-inspired German clinic & pharmacy, inspect medical nouns in 3D, and practise clinical German live.",
    scenarioCode: "hospital_handover",
    character: {
      name: "Dr. Hartmann",
      roleDe: "die Oberärztin",
      roleEn: "Senior Physician",
      coatColor: "#F2EEE6",
      accentColor: "#B85C38",
      position: [-1.05, 0, -1.35],
      rotationY: 0.32,
    },
    missionTitle: "Conduct a German clinic consultation & pharmacy handover",
    starterPromptDe: "Guten Tag, Frau Doktor. Der Zustand des Patienten ist über Nacht stabil geblieben.",
    starterPromptEn: "Good day, Doctor. The patient's condition remained stable overnight.",
    objectives: [
      "Report symptoms or patient vital signs clearly (Blutdruck / Fieber / Zustand)",
      "Use Konjunktiv I to report patient statements neutrally (sie habe Schmerzen)",
      "Discuss medication or prescriptions (Verordnung / Rezept / Apotheke)",
      "Confirm the next check-up time clearly in German",
    ],
    objectiveSignals: [
      ["zustand", "stabil", "blutdruck", "fieber", "puls", "schmerzen"],
      ["berichtete", "habe", "sei", "sagte", "patientin", "patient"],
      ["verordnung", "rezept", "medikament", "apotheke", "dosis", "tabletten"],
      ["uhr", "kontrolle", "kontrolliert", "termin", "danke", "verstanden"],
    ],
    culturalNote: {
      title: "Kultur-Tipp: Krankenkasse, Rezept & Apotheken-Notdienst",
      body: "In Germany, always carry your Versichertenkarte (health insurance card) to every clinic appointment. Prescription medicine (das Rezept) is collected exclusively at an Apotheke — marked by the iconic red Gothic A — never at supermarkets.",
    },
    quickPhrases: [
      { de: "Der Zustand des Patienten ist über Nacht stabil geblieben.", en: "The patient's condition stayed stable overnight.", grammarTag: "Genitiv Maskulin" },
      { de: "Die Patientin berichtete, sie habe heute Morgen leichte Schmerzen gehabt.", en: "The patient reported she had slight pain this morning.", grammarTag: "Konjunktiv I" },
      { de: "Die neue Verordnung ist in der Patientenakte dokumentiert.", en: "The new prescription is documented in the patient chart.", grammarTag: "Zustandspassiv" },
      { de: "Um 16 Uhr muss der Blutdruck erneut kontrolliert werden.", en: "At 4 p.m. blood pressure must be checked again.", grammarTag: "Passiv mit Modalverb" },
    ],
    drills: [
      {
        id: "clinic-1",
        objectKey: "chart",
        focusTag: "Genitiv Maskulin (N-Deklination)",
        promptEn: "Complete the formal medical report (der Patient → Genitiv):",
        sentenceDe: "Der Zustand ___ Patienten ist über Nacht stabil geblieben.",
        options: ["der", "den", "des"],
        correct: "des",
        fullSentenceDe: "Der Zustand des Patienten ist über Nacht stabil geblieben.",
        grammarRule: "Masculine der Patient is a weak N-declension noun; in Genitiv it takes des Patienten.",
      },
      {
        id: "clinic-2",
        objectKey: "monitor",
        focusTag: "Passiv mit Modalverb",
        promptEn: "Express that blood pressure must be checked again:",
        sentenceDe: "Um 16 Uhr muss der Blutdruck erneut kontrolliert ___.",
        options: ["sein", "werden", "haben"],
        correct: "werden",
        fullSentenceDe: "Um 16 Uhr muss der Blutdruck erneut kontrolliert werden.",
        grammarRule: "Process passive with a modal verb always ends with Partizip II + werden (kontrolliert werden).",
      },
      {
        id: "clinic-3",
        objectKey: "prescription",
        focusTag: "Dativ Feminin",
        promptEn: "Say where you pick up the prescription (die Apotheke):",
        sentenceDe: "Ich hole das Medikament mit dem Rezept in ___ Apotheke ab.",
        options: ["die", "der", "dem"],
        correct: "der",
        fullSentenceDe: "Ich hole das Medikament mit dem Rezept in der Apotheke ab.",
        grammarRule: "die Apotheke is feminine. Answering Wo? (location) triggers Dativ: in der Apotheke.",
      },
      {
        id: "clinic-4",
        objectKey: "medicine",
        focusTag: "Konjunktiv I (Indirekte Rede)",
        promptEn: "Report the patient's words neutrally in medical German:",
        sentenceDe: "Die Patientin berichtete, sie ___ heute Morgen leichte Schmerzen.",
        options: ["hat", "habe", "hatte"],
        correct: "habe",
        fullSentenceDe: "Die Patientin berichtete, sie habe heute Morgen leichte Schmerzen.",
        grammarRule: "Formal medical handovers use Konjunktiv I (sie habe / er sei) to report statements objectively.",
      },
    ],
    objects: [
      {
        key: "monitor",
        article: "der",
        noun: "Monitor",
        plural: "Monitore",
        english: "vital signs monitor",
        exampleDe: "Der Monitor zeigt Puls und Blutdruck an.",
        exampleEn: "The monitor displays pulse and blood pressure.",
        caseHint: "Akkusativ: den Monitor · Dativ: auf dem Monitor",
        at: [0.35, 1.18, -2.15],
        height: 0.62,
        radius: 0.42,
      },
      {
        key: "bed",
        article: "das",
        noun: "Krankenbett",
        plural: "Krankenbetten",
        english: "examination bed",
        exampleDe: "Das Krankenbett steht im ruhigen Behandlungszimmer.",
        exampleEn: "The examination bed is in the quiet treatment room.",
        caseHint: "Dativ (Wo?): am Krankenbett",
        at: [1.35, 0, -0.35],
        height: 0.78,
        radius: 1.05,
      },
      {
        key: "chart",
        article: "die",
        noun: "Patientenakte",
        plural: "Patientenakten",
        english: "patient chart",
        exampleDe: "Die neue Verordnung steht in der Patientenakte.",
        exampleEn: "The new prescription is written in the patient chart.",
        caseHint: "Dativ (Wo?): in der Patientenakte",
        at: [-0.85, 0.88, -0.45],
        height: 0.16,
        radius: 0.24,
      },
      {
        key: "medicine",
        article: "das",
        noun: "Medikament",
        plural: "Medikamente",
        english: "medication cabinet",
        exampleDe: "Das Medikament wird zweimal täglich eingenommen.",
        exampleEn: "The medication is taken twice daily.",
        caseHint: "Akkusativ: das Medikament · Plural: die Medikamente",
        at: [-2.45, 0.95, -1.75],
        height: 0.85,
        radius: 0.42,
      },
      {
        key: "prescription",
        article: "das",
        noun: "Rezept",
        plural: "Rezepte",
        english: "medical prescription",
        exampleDe: "Mit diesem Rezept erhalten Sie die Tabletten in der Apotheke.",
        exampleEn: "With this prescription you receive the tablets at the pharmacy.",
        caseHint: "Dativ: mit dem Rezept · Akkusativ: ein Rezept",
        at: [-0.35, 0.88, -0.32],
        height: 0.08,
        radius: 0.18,
      },
    ],
  },
];

export function simulatorById(id: string): SimulatorEnvironment {
  return SIMULATOR_ENVIRONMENTS.find((env) => env.id === id) ?? SIMULATOR_ENVIRONMENTS[0]!;
}

/**
 * Evaluates which conversation objectives a learner has demonstrated across their real
 * German messages in the live AI Tutor session.
 */
export function detectCompletedObjectives(
  env: SimulatorEnvironment,
  learnerMessages: readonly string[],
): boolean[] {
  const joined = learnerMessages.join(" ").toLowerCase();
  return env.objectiveSignals.map((signals) =>
    signals.some((token) => joined.includes(token.toLowerCase())),
  );
}
