import type { CefrLevel } from "@/lib/api/queries";

/**
 * Playable 3D Simulator Environments (Phases 5 & 6): pure domain data with zero Three.js
 * imports, shared between the 3D scene, the accessible 2D inspector, and the live AI Tutor
 * role-play loop. Every environment maps to a real backend scenario in `scenarios.yaml`.
 */

export type SimulatorId = "cafe" | "station" | "supermarket" | "university" | "office";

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
  /** World [x, y, z] position inside the 3D simulator room. */
  at: [number, number, number];
  height: number;
  radius: number;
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
      "Greet the waiter politely (Guten Tag)",
      "Order one drink and one pastry using Akkusativ (einen Kaffee / ein Croissant)",
      "Ask a question about the menu or make a special request",
      "Ask for the bill politely (Die Rechnung, bitte!)",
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
      "Ask when the next train departs to your destination",
      "Buy a single or return ticket (einfach / hin und zurück)",
      "Ask which platform (Gleis) the train leaves from",
      "Confirm whether you need to change trains (umsteigen)",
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
      "Use correct German quantities (ein Kilo, eine Packung, zwei Äpfel)",
      "Ask whether you can pay by card (Kann ich mit Karte zahlen?)",
      "Thank the cashier politely (Vielen Dank, schönen Tag noch!)",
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
      "Address the professor formally using Sie and Konjunktiv II (Ich hätte eine Frage)",
      "Explain your study subject or seminar topic clearly",
      "Ask about deadlines, sources, or exam registration (Prüfungsanmeldung)",
      "Summarize the next step politely before leaving",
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
      "Describe a strength or past project with structured connectors (außerdem, deshalb)",
      "Ask a thoughtful question about the team or onboarding",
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
        at: [-2.35, 0, -1.95],
        height: 1.25,
        radius: 0.35,
      },
    ],
  },
];

export function simulatorById(id: string): SimulatorEnvironment {
  return SIMULATOR_ENVIRONMENTS.find((env) => env.id === id) ?? SIMULATOR_ENVIRONMENTS[0]!;
}
