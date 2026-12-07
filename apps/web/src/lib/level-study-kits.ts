import type { CefrLevel } from "@/lib/api/queries";
import { LEVEL_STUDY_EXTRAS } from "./level-study-readers";

/**
 * Complete Level-by-Level German Study Materials & Certification Kits (A1 through C1).
 * Gives every learner an exhaustive, exam-aligned study package for their target level:
 * - Official CEFR can-do competencies across Lesen, Hören, Schreiben & Sprechen
 * - Exact Goethe / telc / TestDaF / DSH exam blueprints, timings & pass thresholds
 * - Copyable Speaking & Writing Redemittel (phrasebanks)
 * - 4-Week structured mastery roadmap
 * - Printable / downloadable offline Markdown study guide builder
 */

export type StudyLevel = Exclude<CefrLevel, "C2">;

export interface ExamPart {
  module: "Lesen" | "Hören" | "Schreiben" | "Sprechen";
  duration: string;
  weight: string;
  tasks: string;
  tip: string;
}

export interface RedemittelGroup {
  category: string;
  phrases: readonly { de: string; en: string }[];
}

export interface StudyWeek {
  week: string;
  focus: string;
  deliverables: readonly string[];
}

export interface LevelStudyKit {
  level: StudyLevel;
  headline: string;
  summary: string;
  exams: readonly string[];
  studyHours: string;
  targetVocab: string;
  passMark: string;
  canDo: {
    lesen: string;
    hoeren: string;
    schreiben: string;
    sprechen: string;
  };
  coreGrammarChecklist: readonly string[];
  examBlueprint: readonly ExamPart[];
  redemittel: readonly RedemittelGroup[];
  fourWeekPlan: readonly StudyWeek[];
}

export const LEVEL_STUDY_KITS: Record<StudyLevel, LevelStudyKit> = {
  A1: {
    level: "A1",
    headline: "Start Deutsch 1 · Survival & Everyday Foundations",
    summary:
      "Everything you need to go from zero to passing Goethe-Zertifikat A1 or telc Deutsch A1: core sentence structure (V2), der/die/das articles, numbers/time, shopping, doctor visits, and filling official forms.",
    exams: ["Goethe-Zertifikat A1: Start Deutsch 1", "telc Deutsch A1", "ÖSD Zertifikat A1"],
    studyHours: "80–120 guided hours",
    targetVocab: "~650 active words",
    passMark: "60 / 100 points overall",
    canDo: {
      lesen: "Understand short personal notes, signs, timetables, menus and simple classified ads.",
      hoeren:
        "Catch prices, times, platform numbers and slow everyday announcements when spoken clearly.",
      schreiben:
        "Fill in registration/hotel forms and write a crisp 30-word email or postcard covering 3 points.",
      sprechen:
        "Introduce yourself, spell your name, ask simple everyday questions and make polite requests.",
    },
    coreGrammarChecklist: [
      "Personal pronouns (ich, du, er/sie/es, wir, ihr, sie/Sie) & Präsens conjugation",
      "Definite & indefinite articles (der/die/das, ein/eine, kein/keine) + plural forms",
      "Verb-second (V2) word order in statements & W-questions / Ja-Nein questions",
      "Akkusativ for direct objects (masculine der → den, ein → einen)",
      "Modal verbs (können, müssen, möchten, wollen, dürfen) + infinitive at the end",
      "Separable verbs (aufstehen, einkaufen, abfahren, anfangen) & imperative forms",
      "Negation with nicht vs. kein & basic local/temporal prepositions (in, am, um, von ... bis)",
    ],
    examBlueprint: [
      {
        module: "Hören",
        duration: "20 min",
        weight: "25%",
        tasks:
          "3 parts (15 items): everyday dialogues (played twice), public announcements (once), phone messages (twice).",
        tip: "Read the question stem before audio begins; watch for times, prices and corrected numbers.",
      },
      {
        module: "Lesen",
        duration: "25 min",
        weight: "25%",
        tasks:
          "3 parts (15 items): short emails (true/false), matching websites/ads, understanding public signs.",
        tip: "Match keywords carefully — opening hours and negation words (geschlossen, nur, kein) decide the answer.",
      },
      {
        module: "Schreiben",
        duration: "20 min",
        weight: "25%",
        tasks:
          "Part 1: fill 5 missing fields on a form. Part 2: 30-word email covering 3 bullet points.",
        tip: "Write one clean sentence per bullet point, plus greeting (Liebe/Sehr geehrte) and sign-off!",
      },
      {
        module: "Sprechen",
        duration: "15 min (group)",
        weight: "25%",
        tasks:
          "Part 1: self-introduction + spelling & phone number. Part 2: ask/answer topic cards. Part 3: picture requests.",
        tip: "Memorise your 6-sentence introduction cold and always answer partner requests politely with 'Ja, gern!'",
      },
    ],
    redemittel: [
      {
        category: "Self-Introduction (Sich vorstellen)",
        phrases: [
          { de: "Hallo, ich heiße … und komme aus …", en: "Hello, my name is … and I come from …" },
          { de: "Ich bin … Jahre alt und wohne in …", en: "I am … years old and live in …" },
          { de: "Von Beruf bin ich … / Ich studiere …", en: "By profession I am … / I study …" },
          {
            de: "Ich spreche Englisch und ein bisschen Deutsch.",
            en: "I speak English and a little German.",
          },
          {
            de: "In meiner Freizeit lese und koche ich gern.",
            en: "In my free time I like to read and cook.",
          },
        ],
      },
      {
        category: "Polite Requests & Everyday Shopping (Sprechen Teil 3)",
        phrases: [
          { de: "Könnten Sie mir bitte helfen?", en: "Could you please help me?" },
          {
            de: "Ich hätte gern einen Kaffee und ein Brötchen.",
            en: "I would like a coffee and a bread roll.",
          },
          { de: "Wie viel kostet das zusammen?", en: "How much does that cost altogether?" },
          {
            de: "Entschuldigung, können Sie das bitte buchstabieren?",
            en: "Excuse me, could you please spell that?",
          },
          {
            de: "Können Sie das bitte noch einmal langsamer sagen?",
            en: "Could you please say that once more slowly?",
          },
        ],
      },
      {
        category: "Short A1 Email Formulas (Schreiben Teil 2)",
        phrases: [
          {
            de: "Liebe Anna, / Sehr geehrte Damen und Herren,",
            en: "Dear Anna, / Dear Sir or Madam,",
          },
          { de: "Ich schreibe dir/Ihnen, weil …", en: "I am writing to you because …" },
          {
            de: "Hast du am Samstag um 15 Uhr Zeit?",
            en: "Do you have time on Saturday at 3 p.m.?",
          },
          {
            de: "Bitte schreib mir bald! Viele Grüße, …",
            en: "Please write to me soon! Best regards, …",
          },
          {
            de: "Vielen Dank im Voraus! Mit freundlichen Grüßen, …",
            en: "Many thanks in advance! Kind regards, …",
          },
        ],
      },
    ],
    fourWeekPlan: [
      {
        week: "Week 1",
        focus: "Core pronunciation, V2 word order & survival nouns",
        deliverables: [
          "Complete Chapters 1–2 of the A1 course",
          "Drill 15 minutes/day in the Der·Die·Das Trainer (A1 filter)",
          "Master Präsens of sein, haben, kommen, wohnen & numbers 1–1000",
        ],
      },
      {
        week: "Week 2",
        focus: "Akkusativ, modal verbs & daily routines",
        deliverables: [
          "Complete A1 Grammar Academy topics on Akkusativ & Modalverben",
          "Explore the 3D Kitchen & Restaurant Vocabulary Rooms",
          "Practise ordering & shopping in AI Tutor Role-Play",
        ],
      },
      {
        week: "Week 3",
        focus: "Listening comprehension & short email writing",
        deliverables: [
          "Complete the A1 Hören listening course (all native & voiced tracks)",
          "Write 3 timed 30-word A1 emails in Writing Studio",
          "Record 10 A1 Speaking Lab sentences and review feedback",
        ],
      },
      {
        week: "Week 4",
        focus: "Full Start Deutsch 1 exam simulation",
        deliverables: [
          "Take the Goethe A1 & telc A1 practice papers in Exams",
          "Clear all due Flashcards in Review & fix top mistake patterns",
          "Rehearse your 6-sentence self-introduction + spelling aloud",
        ],
      },
    ],
  },

  A2: {
    level: "A2",
    headline: "Elementary Fluency · Past Tense, Dative & Everyday Life in Germany",
    summary:
      "Build real independence for appointments, travel, housing and work routines: master Perfekt & Präteritum, Dative & two-way prepositions, subordinate clauses (weil, dass, wenn), and reflexive verbs.",
    exams: ["Goethe-Zertifikat A2", "telc Deutsch A2", "ÖSD Zertifikat A2"],
    studyHours: "160–200 cumulative hours",
    targetVocab: "~1,300 active words",
    passMark: "60 / 100 points (min. 45/75 written + 15/25 oral)",
    canDo: {
      lesen:
        "Understand everyday emails, workplace notices, timetables, brochures and short newspaper items.",
      hoeren:
        "Follow radio weather/traffic updates, everyday conversations and workplace instructions.",
      schreiben:
        "Write SMS/chat messages (~30–40 words) and polite semi-formal emails (~40–50 words) explaining reasons and plans.",
      sprechen:
        "Exchange everyday information, talk coherently about past events/hobbies, and arrange a meeting together.",
    },
    coreGrammarChecklist: [
      "Perfekt with haben vs. sein (movement / change of state) + Präteritum of sein, haben & modals",
      "Dativ articles (dem/der/dem/den + -n), Dativ verbs (helfen, danken, gefallen, gehören) & Dativ prepositions",
      "Two-way prepositions (Wechselpräpositionen: Wohin? → Akkusativ vs. Wo? → Dativ)",
      "Subordinate clauses with weil, dass, wenn, ob (conjugated verb goes to the very end!)",
      "Reflexive verbs (sich freuen, sich treffen, sich interessieren für) & comparative/superlative",
      "Basic adjective endings after definite/indefinite articles (der neue Kollege, ein gutes Buch)",
    ],
    examBlueprint: [
      {
        module: "Lesen",
        duration: "30 min",
        weight: "25%",
        tasks:
          "4 parts (20 items): short news blurbs, store/building directory, long email, matching classified ads.",
        tip: "For the directory task, scan floors/categories systematically before reading details.",
      },
      {
        module: "Hören",
        duration: "30 min",
        weight: "25%",
        tasks:
          "4 parts (20 items): radio/phone messages (twice), single conversation matching, 5 short dialogues, radio interview.",
        tip: "Listen for distractors — speakers often suggest one day/plan and then revise it.",
      },
      {
        module: "Schreiben",
        duration: "30 min",
        weight: "25%",
        tasks:
          "Part 1: informal SMS (30–40 words, 3 points). Part 2: semi-formal email (40–50 words, 3 points).",
        tip: "Use at least two connectors (weil, deshalb, aber) and check every verb position.",
      },
      {
        module: "Sprechen",
        duration: "15 min (pair)",
        weight: "25%",
        tasks:
          "Part 1: draw 4 keyword cards and ask/answer partner. Part 2: 2-minute monologue about your life. Part 3: negotiate a time/plan.",
        tip: "In Part 3, reject the first suggestion politely ('Am Montag kann ich leider nicht, weil …') and propose an alternative.",
      },
    ],
    redemittel: [
      {
        category: "Talking About Past Events & Experiences (Sprechen Teil 2)",
        phrases: [
          {
            de: "Letztes Wochenende bin ich nach … gefahren.",
            en: "Last weekend I travelled to …",
          },
          {
            de: "Früher habe ich …, aber heute mache ich …",
            en: "Previously I used to …, but today I do …",
          },
          { de: "Am besten hat mir … gefallen, weil …", en: "What I liked best was …, because …" },
          { de: "Ich finde es sehr wichtig, dass …", en: "I find it very important that …" },
        ],
      },
      {
        category: "Negotiating Times & Plans (Sprechen Teil 3)",
        phrases: [
          {
            de: "Wollen wir uns am Freitag um 18 Uhr treffen?",
            en: "Shall we meet on Friday at 6 p.m.?",
          },
          {
            de: "Am Freitag passt es mir leider nicht, weil ich arbeite.",
            en: "Friday doesn't suit me unfortunately, because I'm working.",
          },
          {
            de: "Wie wäre es stattdessen am Samstagvormittag?",
            en: "How about Saturday morning instead?",
          },
          {
            de: "Abgemacht! Dann sehen wir uns am Samstag.",
            en: "Agreed! Then we'll see each other on Saturday.",
          },
        ],
      },
      {
        category: "Semi-Formal A2 Emails (Schreiben Teil 2)",
        phrases: [
          {
            de: "Sehr geehrter Herr Müller, vielen Dank für Ihre Einladung.",
            en: "Dear Mr Müller, many thanks for your invitation.",
          },
          {
            de: "Leider kann ich nicht kommen, da ich krank bin.",
            en: "Unfortunately I cannot come, as I am ill.",
          },
          { de: "Ich möchte mich dafür entschuldigen.", en: "I would like to apologise for that." },
          { de: "Könnten Sie mir bitte Bescheid geben?", en: "Could you please let me know?" },
        ],
      },
    ],
    fourWeekPlan: [
      {
        week: "Week 1",
        focus: "Perfekt past tense & irregular participles",
        deliverables: [
          "Complete A2 Perfekt lessons + Verb Conjugator (filter: Perfekt sein)",
          "Drill 20 A2 vocabulary flashcards daily in Review",
        ],
      },
      {
        week: "Week 2",
        focus: "Dativ, Wechselpräpositionen & city vocabulary",
        deliverables: [
          "Master the Case & Declension Matrix (Dativ & Akkusativ rows) in Reference Lab",
          "Explore the 3D City Square Vocabulary Room",
        ],
      },
      {
        week: "Week 3",
        focus: "Subordinate clauses (weil, dass, wenn) & A2 listening",
        deliverables: [
          "Complete A2 Hören listening lessons and shadow transcripts",
          "Write 4 timed A2 SMS + semi-formal emails in Writing Studio",
        ],
      },
      {
        week: "Week 4",
        focus: "Spoken negotiation & full A2 readiness check",
        deliverables: [
          "Practise 3 appointment & cancellation role-plays in AI Tutor",
          "Complete A2 Grammar drills with >80% accuracy",
        ],
      },
    ],
  },

  B1: {
    level: "B1",
    headline: "Independent User · German Residence, Citizenship & Everyday Workplace",
    summary:
      "The milestone required for German permanent residence (Niederlassungserlaubnis), naturalisation, and vocational training (Ausbildung): master relative clauses, passive voice, Konjunktiv II, Genitive, and structured argumentation.",
    exams: ["Goethe-Zertifikat B1", "telc Deutsch B1", "Deutsch-Test für Zuwanderer (DTZ)"],
    studyHours: "350–450 cumulative hours",
    targetVocab: "~2,400 active words",
    passMark: "60% per module (each Goethe B1 module is graded & passable separately)",
    canDo: {
      lesen:
        "Follow blogs, newspaper reports, formal rules/house contracts and opinion columns accurately.",
      hoeren:
        "Understand everyday discussions, radio features, lectures and official announcements at natural speed.",
      schreiben:
        "Write structured informal letters (~80w), opinion forum posts (~80w) and formal apologies (~40w).",
      sprechen:
        "Plan an event collaboratively, deliver a 3-minute structured presentation and respond to partner questions.",
    },
    coreGrammarChecklist: [
      "Relativsätze in Nominativ, Akkusativ, Dativ (Plural denen!) & with prepositions",
      "Vorgangspassiv in Präsens & Präteritum (wird gemacht / wurde gemacht) + modal passive",
      "Konjunktiv II (wäre, hätte, könnte, sollte, würde + Infinitiv) for polite requests & unreal wishes",
      "Infinitiv mit zu (um ... zu, ohne ... zu, anstatt ... zu) & separable verb placement (abzuschicken)",
      "Concessive contrast: obwohl (Nebensatz) vs. trotzdem (Pos. 2) & als vs. wenn vs. wann",
      "Genitiv basics (des/der, wegen, trotz, während) & prepositional verbs + da-/wo- compounds",
    ],
    examBlueprint: [
      {
        module: "Lesen",
        duration: "65 min",
        weight: "25% (independent module)",
        tasks:
          "5 parts (30 items): blog post, 2 press articles, classified ads matching, 7 reader comments (pro/contra), official rules.",
        tip: "In Part 4 (pro/contra opinions), watch out for mixed statements — read the final sentence of each comment.",
      },
      {
        module: "Hören",
        duration: "40 min",
        weight: "25% (independent module)",
        tasks:
          "4 parts (30 items): 5 short texts (twice), museum/tour guide (once), café chat (once), radio debate (twice).",
        tip: "In the radio debate (Part 4), mark speaker initials (M = Moderator, G1, G2) beside each statement before audio starts.",
      },
      {
        module: "Schreiben",
        duration: "60 min",
        weight: "25% (independent module)",
        tasks:
          "Teil 1: informal email (~80w). Teil 2: forum opinion (~80w). Teil 3: formal apology/note (~40w).",
        tip: "Spend 25 min on Teil 1, 25 min on Teil 2, and 10 min on Teil 3. Use obwohl, trotzdem, deshalb & Konjunktiv II.",
      },
      {
        module: "Sprechen",
        duration: "15 min (pair)",
        weight: "25% (independent module)",
        tasks:
          "Teil 1: plan something together (~3 min). Teil 2: 3-minute topic presentation (5 slides). Teil 3: feedback + Q&A.",
        tip: "Memorise exact slide-transition Redemittel so you never pause awkwardly during your 3-minute talk.",
      },
    ],
    redemittel: [
      {
        category: "B1 Presentation Structure (Sprechen Teil 2)",
        phrases: [
          {
            de: "Ich möchte heute über das Thema „…“ sprechen.",
            en: "Today I would like to speak about the topic '…'.",
          },
          {
            de: "Zuerst berichte ich von meinen persönlichen Erfahrungen.",
            en: "First I will report on my personal experiences.",
          },
          {
            de: "In meinem Heimatland ist die Situation etwas anders: …",
            en: "In my home country the situation is somewhat different: …",
          },
          {
            de: "Einerseits hat das den Vorteil, dass …, andererseits …",
            en: "On the one hand it has the advantage that …, on the other hand …",
          },
          {
            de: "Zusammenfassend lässt sich sagen, dass … Vielen Dank für Ihre Aufmerksamkeit!",
            en: "In summary it can be said that … Thank you for your attention!",
          },
        ],
      },
      {
        category: "Weighing Opinions & Forum Writing (Schreiben Teil 2)",
        phrases: [
          {
            de: "Meiner Meinung nach ist dieses Thema sehr aktuell.",
            en: "In my opinion this topic is very topical.",
          },
          { de: "Ich bin davon überzeugt, dass …", en: "I am convinced that …" },
          {
            de: "Obwohl viele Menschen skeptisch sind, sehe ich große Chancen.",
            en: "Although many people are sceptical, I see great opportunities.",
          },
          {
            de: "Aus eigener Erfahrung kann ich bestätigen, dass …",
            en: "From my own experience I can confirm that …",
          },
        ],
      },
      {
        category: "Joint Planning & Polite Formal Notes (Sprechen Teil 1 / Schreiben Teil 3)",
        phrases: [
          {
            de: "Ich schlage vor, dass wir die Aufgaben gerecht aufteilen.",
            en: "I suggest that we divide the tasks fairly.",
          },
          {
            de: "Das ist eine tolle Idee, aber könnten wir auch … berücksichtigen?",
            en: "That's a great idea, but could we also take … into account?",
          },
          {
            de: "Leider muss ich den Termin kurzfristig absagen und bitte um Ihr Verständnis.",
            en: "Unfortunately I must cancel the appointment at short notice and ask for your understanding.",
          },
          {
            de: "Wäre es möglich, einen neuen Termin zu vereinbaren?",
            en: "Would it be possible to arrange a new appointment?",
          },
        ],
      },
    ],
    fourWeekPlan: [
      {
        week: "Week 1",
        focus: "Relativsätze, Passiv & workplace vocabulary",
        deliverables: [
          "Complete B1 Chapters 1–2 + B1 Grammar Academy topics",
          "Explore Relativsätze & Passiv in the 3D Knowledge Graph on /tutor",
        ],
      },
      {
        week: "Week 2",
        focus: "Konjunktiv II, Infinitiv mit zu & Modal Particles",
        deliverables: [
          "Complete B1 Chapter 3 + Modal Particles Tone Lab in Reference Lab",
          "Master 25 prepositional verbs (warten auf, teilnehmen an, sich freuen auf/über)",
        ],
      },
      {
        week: "Week 3",
        focus: "B1 Writing (Teil 1–3) & Opinion Building",
        deliverables: [
          "Complete B1 Chapter 4 (Prüfungsvorbereitung) lessons & exercises",
          "Submit 3 full B1 Schreiben sets to the AI Tutor / Writing Coach",
        ],
      },
      {
        week: "Week 4",
        focus: "B1 Presentation rehearsal & final audit",
        deliverables: [
          "Record 3 timed 3-minute B1 presentations using the Redemittel above",
          "Clear all B1 flashcards & run a 20-minute Der·Die·Das B1 sprint",
        ],
      },
    ],
  },

  B2: {
    level: "B2",
    headline: "Professional & Clinical Fluency · Pflege, Engineering & Business",
    summary:
      "The professional benchmark for German hospitals (Anerkennung / Fachsprachprüfung preparation), engineering teams, and skilled-worker visas: master Nominalisierung, Partizipialattribute, Passiversatzformen, Konjunktiv I, and N-Deklination.",
    exams: ["Goethe-Zertifikat B2", "telc Deutsch B2", "telc Deutsch B2+ Beruf / Medizin"],
    studyHours: "600–750 cumulative hours",
    targetVocab: "~4,000 active words",
    passMark: "60% per module (Goethe B2 modular; telc B2 written + oral)",
    canDo: {
      lesen:
        "Digest specialist articles, clinical protocols, complex workplace correspondence and abstract arguments.",
      hoeren:
        "Follow fast-paced workplace discussions, shift handovers, podcasts and expert interviews effortlessly.",
      schreiben:
        "Write nuanced 150-word argumentative forum essays and crisp formal complaints or statements.",
      sprechen:
        "Deliver structured 4-minute talks, defend viewpoints under questioning and negotiate compromises.",
    },
    coreGrammarChecklist: [
      "Nominalisierung & Verbalisierung (aufgrund, trotz, bezüglich, infolge + Genitiv)",
      "Partizipialattribute (Partizip I active: die steigende Zahl vs. Partizip II passive: der vereinbarte Termin)",
      "Passiversatzformen (sein + zu + Infinitiv, sich lassen + Infinitiv, -bar/-lich adjectives)",
      "Konjunktiv I in indirect speech & clinical/news reporting (sei, habe, könne + Konjunktiv II fallback)",
      "N-Deklination masculine nouns (der Patient → den/dem/des Patienten, der Kollege, der Experte)",
      "Two-part connectors (sowohl ... als auch, weder ... noch, zwar ... aber, je ... desto)",
    ],
    examBlueprint: [
      {
        module: "Lesen",
        duration: "65 min",
        weight: "25% (independent module)",
        tasks:
          "5 parts (30 items): 4 opinion statements, gap-sentence article, long specialist text, editorial viewpoints, formal regulations.",
        tip: "In Part 2 (sentence insertion), trace pronouns (dieser, sie, dabei) and logical connectors across paragraph edges.",
      },
      {
        module: "Hören",
        duration: "40 min",
        weight: "25% (independent module)",
        tasks:
          "4 parts (30 items): 5 workplace/everyday talks (once), radio interview (twice), panel discussion (once), expert lecture (twice).",
        tip: "Watch for attitude verbs (bezweifeln, betonen, widersprechen) rather than literal word repeats.",
      },
      {
        module: "Schreiben",
        duration: "75 min",
        weight: "25% (independent module)",
        tasks:
          "Teil 1: argumentative forum post (~150w, 4 points). Teil 2: formal workplace/apology message (~100w).",
        tip: "Use nominal style (Aufgrund der ...) and Passiversatzformen (lässt sich leicht umsetzen) to stand out cleanly at B2.",
      },
      {
        module: "Sprechen",
        duration: "15 min (pair)",
        weight: "25% (independent module)",
        tasks:
          "Teil 1: 4-minute structured presentation + Q&A. Teil 2: 5-minute controversial discussion & joint conclusion.",
        tip: "Engage directly with your partner's arguments ('Da muss ich Ihnen teilweise widersprechen, denn …').",
      },
    ],
    redemittel: [
      {
        category: "B2 Argumentation & Forum Essay (Schreiben Teil 1)",
        phrases: [
          {
            de: "In der aktuellen Debatte über … gehen die Meinungen stark auseinander.",
            en: "In the current debate about …, opinions diverge sharply.",
          },
          {
            de: "Meines Erachtens überwiegen die Vorteile, sofern klare Regeln eingehalten werden.",
            en: "In my view the advantages outweigh the drawbacks, provided clear rules are observed.",
          },
          {
            de: "Als sinnvolle Alternative lässt sich … in Betracht ziehen.",
            en: "As a sensible alternative, … can be taken into consideration.",
          },
          {
            de: "Zusammenfassend plädiere ich für einen ausgewogenen Kompromiss.",
            en: "In summary I advocate for a balanced compromise.",
          },
        ],
      },
      {
        category: "Formal Workplace Emails & Complaints (Schreiben Teil 2)",
        phrases: [
          {
            de: "Bezüglich unserer schriftlichen Vereinbarung vom … wende ich mich heute an Sie.",
            en: "Regarding our written agreement of …, I am contacting you today.",
          },
          {
            de: "Leider mussten wir feststellen, dass der vereinbarte Liefertermin nicht eingehalten wurde.",
            en: "Unfortunately we had to note that the agreed delivery date was not met.",
          },
          {
            de: "Um eine schnelle Lösung zu gewährleisten, schlage ich vor, dass …",
            en: "To ensure a swift solution, I propose that …",
          },
          {
            de: "Für eine verbindliche Rückmeldung bis Freitag wäre ich Ihnen sehr dankbar.",
            en: "I would be very grateful for a binding reply by Friday.",
          },
        ],
      },
      {
        category: "Debating & Reaching Consensus (Sprechen Teil 2)",
        phrases: [
          {
            de: "Ich möchte insbesondere hervorheben, dass …",
            en: "I would especially like to highlight that …",
          },
          {
            de: "Ihr Einwand ist nachvollziehbar; dennoch sollten wir bedenken, dass …",
            en: "Your objection is understandable; nevertheless we should keep in mind that …",
          },
          {
            de: "Könnten wir uns darauf einigen, dass wir zunächst … ausprobieren?",
            en: "Could we agree that we first try out …?",
          },
        ],
      },
    ],
    fourWeekPlan: [
      {
        week: "Week 1",
        focus: "Clinical/professional reporting, Konjunktiv I & N-Deklination",
        deliverables: [
          "Complete B2 Chapter 1 + Konjunktiv I & N-Deklination Grammar Academy lessons",
          "Review False Friends & Idioms in the Reference Lab",
        ],
      },
      {
        week: "Week 2",
        focus: "Nominalisierung, Partizipialattribute & Passiversatzformen",
        deliverables: [
          "Complete B2 Chapter 2 + all remaining B2 Grammar topics",
          "Use the 3D Knowledge Graph on /tutor to map Passiv → Nominalisierung links",
        ],
      },
      {
        week: "Week 3",
        focus: "B2 Writing & Formal Correspondence",
        deliverables: [
          "Complete B2 Chapter 3 (Prüfungstraining) lessons & drills",
          "Write 2 timed 150-word forum essays + 2 formal workplace complaints",
        ],
      },
      {
        week: "Week 4",
        focus: "B2 Debate Fluency & Precision Polish",
        deliverables: [
          "Deliver 3 timed 4-minute talks + counter-argument practice in AI Tutor",
          "Review all B2 vocabulary cards with 0 overdue reviews",
        ],
      },
    ],
  },

  C1: {
    level: "C1",
    headline: "Academic & University Mastery · TestDaF, DSH & Goethe-Zertifikat C1",
    summary:
      "University admission (Hochschulzugang) and near-native analytical fluency: master Funktionsverbgefüge, extended participial modifiers, C1 Genitive prepositions, chart/data analysis (Grafikbeschreibung), and objective Wissenschaftssprache.",
    exams: [
      "TestDaF (TDN 4–5)",
      "Goethe-Zertifikat C1",
      "DSH-2 / DSH-3",
      "telc Deutsch C1 Hochschule",
    ],
    studyHours: "850–1,000+ cumulative hours",
    targetVocab: "~6,000+ active words",
    passMark: "TDN 4 in all 4 TestDaF parts / ≥60% Goethe C1 / ≥67% DSH-2",
    canDo: {
      lesen:
        "Analyse academic papers, dense editorials, implicit bias and extended participial structures effortlessly.",
      hoeren:
        "Follow university lectures, complex panel debates and rapid implicit nuances without strain.",
      schreiben:
        "Produce cohesive, objective academic essays with statistical chart descriptions and counter-argument refutation.",
      sprechen:
        "Argue spontaneously in academic seminars, describe complex data orally and qualify nuanced theses.",
    },
    coreGrammarChecklist: [
      "Funktionsverbgefüge (in Betracht ziehen, zur Verfügung stellen, Stellung nehmen, Kritik üben, in Kraft treten)",
      "Extended left-branching Partizipialattribute & Gerundiv (das ernst zu nehmende Problem)",
      "C1 Genitive prepositions (anhand, hinsichtlich, ungeachtet, mittels, infolge, mangels)",
      "High-register connectors: wenngleich, wohingegen (Nebensatz) vs. infolgedessen, demzufolge, nichtsdestotrotz (Pos. 2)",
      "Wissenschaftlicher Stil: hedging, passive avoidance, objective attribution (zufolge, laut, zufolge einer Studie)",
    ],
    examBlueprint: [
      {
        module: "Lesen",
        duration: "65 min (Goethe C1) / 60 min (TestDaF)",
        weight: "25%",
        tasks:
          "Academic & journalistic texts: gap-word precision, paragraph matching, implicit stance & scientific detail comprehension.",
        tip: "Deconstruct long Linksattribute by locating the final head noun first, then reading its modifiers backwards.",
      },
      {
        module: "Hören",
        duration: "40 min",
        weight: "25%",
        tasks:
          "Campus dialogues, expert interviews, and university lectures with note-taking & synthesis items.",
        tip: "Jot abbreviated keywords (↑ rise, ↓ drop, → consequence, ≠ contrast) while listening to lectures.",
      },
      {
        module: "Schreiben",
        duration: "75 min (Goethe) / 60 min (TestDaF)",
        weight: "25%",
        tasks:
          "TestDaF: Intro + Grafikbeschreibung + Pro/Contra argumentation + home-country link + synthesis (~350–450 words).",
        tip: "Never invent numbers outside the chart; pair every claim with a concrete example or empirical mechanism.",
      },
      {
        module: "Sprechen",
        duration: "15–35 min",
        weight: "25%",
        tasks:
          "TestDaF: 7 timed audio-recorded university tasks (chart analysis, advising, hypothesising, weighing pros/cons).",
        tip: "Use clean structural signposts ('Zunächst zeigt die Grafik …', 'Demgegenüber lässt sich einwenden …') to keep flow under time pressure.",
      },
    ],
    redemittel: [
      {
        category: "Grafikbeschreibung & Data Analysis (TestDaF / DSH)",
        phrases: [
          {
            de: "Das vorliegende Schaubild veranschaulicht anhand von Daten aus dem Jahr …",
            en: "The chart provided illustrates, using data from the year …",
          },
          {
            de: "Auffällig ist insbesondere der sprunghafte Anstieg im Bereich …",
            en: "Particularly striking is the sharp rise in the area of …",
          },
          {
            de: "Während der Anteil von X kontinuierlich zunahm, ging Y weitgehend zurück.",
            en: "While the share of X rose continuously, Y largely declined.",
          },
          {
            de: "Zusammenfassend lässt sich ein eindeutiger Trend hin zu … erkennen.",
            en: "In summary a clear trend toward … can be discerned.",
          },
        ],
      },
      {
        category: "Academic Argumentation & Counter-Arguments (Essay / Kolloquium)",
        phrases: [
          {
            de: "Befürworter führen maßgeblich das Argument ins Feld, dass …",
            en: "Proponents chiefly put forward the argument that …",
          },
          {
            de: "Dieser Einwand lässt sich jedoch mit dem Hinweis entkräften, dass …",
            en: "This objection can however be countered by pointing out that …",
          },
          {
            de: "Hinsichtlich der langfristigen Rahmenbedingungen muss man differenzieren.",
            en: "With regard to the long-term framework conditions, one must differentiate.",
          },
          {
            de: "Infolgedessen halte ich eine schrittweise Reform für unabdingbar.",
            en: "Consequently I consider a gradual reform indispensable.",
          },
        ],
      },
      {
        category: "Funktionsverbgefüge Power Bank (C1 Register)",
        phrases: [
          {
            de: "eine wichtige Rolle spielen / zur Verfügung stellen",
            en: "to play an important role / to make available",
          },
          {
            de: "in Betracht ziehen / in Frage stellen",
            en: "to take into consideration / to call into question",
          },
          {
            de: "Stellung nehmen zu (+ Dat) / Kritik üben an (+ Dat)",
            en: "to take a stand on / to voice criticism of",
          },
          {
            de: "eine Schlussfolgerung ziehen / in Kraft treten",
            en: "to draw a conclusion / to enter into force",
          },
        ],
      },
    ],
    fourWeekPlan: [
      {
        week: "Week 1",
        focus: "Funktionsverbgefüge & Wissenschaftssprache",
        deliverables: [
          "Complete C1 Chapter 1 + Funktionsverbgefüge & Wissenschaftlicher Stil grammar topics",
          "Explore C1 ontology paths in the 3D Knowledge Graph on /tutor",
        ],
      },
      {
        week: "Week 2",
        focus: "C1 Genitive prepositions & complex subordination",
        deliverables: [
          "Complete C1 Chapter 2 + all C1 Grammar Academy exercises",
          "Drill all 60 C1 academic lexicon entries in Flashcards",
        ],
      },
      {
        week: "Week 3",
        focus: "Grafikbeschreibung & timed TestDaF / Goethe C1 essays",
        deliverables: [
          "Complete C1 Chapter 3 (Prüfungstraining) lessons & drills",
          "Write 2 full 400-word C1 essays with Grafikbeschreibung + synthesis",
        ],
      },
      {
        week: "Week 4",
        focus: "Seminar presentation, objection handling & precision polish",
        deliverables: [
          "Practise oral data summaries and refuting counter-arguments in AI Tutor",
          "Download & review the complete C1 Study Guide before exam day",
        ],
      },
    ],
  },
};

/** Generates a clean, printable offline Markdown study guide for the chosen CEFR level. */
export function buildLevelStudyGuideMarkdown(
  kit: LevelStudyKit,
  grammarTitles: string[],
  vocabSamples: { article: string | null; lemma: string; plural: string | null; meaning: string }[],
): string {
  const lines: string[] = [
    `# DeutschAI Complete Study Guide — CEFR ${kit.level}`,
    `## ${kit.headline}`,
    "",
    kit.summary,
    "",
    `- **Target Certifications:** ${kit.exams.join(" · ")}`,
    `- **Estimated Study Time:** ${kit.studyHours}`,
    `- **Target Active Lexicon:** ${kit.targetVocab}`,
    `- **Pass Threshold:** ${kit.passMark}`,
    "",
    "---",
    "",
    "## 1. Official CEFR Can-Do Checklist",
    `- **Lesen (Reading):** ${kit.canDo.lesen}`,
    `- **Hören (Listening):** ${kit.canDo.hoeren}`,
    `- **Schreiben (Writing):** ${kit.canDo.schreiben}`,
    `- **Sprechen (Speaking):** ${kit.canDo.sprechen}`,
    "",
    "## 2. Exam Blueprint & Strategy",
    "| Module | Duration | Weight | Tasks | Strategy Tip |",
    "| --- | --- | --- | --- | --- |",
    ...kit.examBlueprint.map(
      (p) => `| **${p.module}** | ${p.duration} | ${p.weight} | ${p.tasks} | ${p.tip} |`,
    ),
    "",
    "## 3. Core Grammar Syllabus",
    ...kit.coreGrammarChecklist.map((g) => `- [ ] ${g}`),
    "",
  ];

  if (grammarTitles.length > 0) {
    lines.push("### Published Grammar Academy Modules", ...grammarTitles.map((t) => `- ${t}`), "");
  }

  lines.push("## 4. Speaking & Writing Phrasebank (Redemittel)");
  for (const group of kit.redemittel) {
    lines.push(`### ${group.category}`);
    for (const p of group.phrases) {
      lines.push(`- **${p.de}** — ${p.en}`);
    }
    lines.push("");
  }

  lines.push("## 5. 4-Week Mastery Study Plan");
  for (const w of kit.fourWeekPlan) {
    lines.push(`### ${w.week}: ${w.focus}`);
    for (const d of w.deliverables) {
      lines.push(`- [ ] ${d}`);
    }
    lines.push("");
  }

  if (vocabSamples.length > 0) {
    lines.push(`## 6. Core ${kit.level} Vocabulary Pack (${vocabSamples.length} entries)`);
    lines.push("| German | Plural | English |");
    lines.push("| --- | --- | --- |");
    for (const v of vocabSamples) {
      const term = v.article ? `${v.article} ${v.lemma}` : v.lemma;
      lines.push(`| ${term} | ${v.plural ?? "—"} | ${v.meaning} |`);
    }
    lines.push("");
  }

  const extras = LEVEL_STUDY_EXTRAS[kit.level];
  if (extras) {
    lines.push(
      `## 7. Graded Reading: ${extras.reading.title}`,
      ...extras.reading.paragraphsDe.flatMap((p) => [p, ""]),
      `## 8. Model Exam Writing (${extras.modelWriting.examTask})`,
      `> Prompt: ${extras.modelWriting.promptSummary}`,
      "",
      extras.modelWriting.textDe,
      "",
      "### Examiner Notes",
      ...extras.modelWriting.examinerNotes.map((n) => `- ${n}`),
      "",
      "## 9. Audio Shadowing & Pronunciation Sentences",
      ...extras.shadowing.map((s) => `- **${s.de}** — ${s.en} *(${s.focus})*`),
      "",
    );
  }

  lines.push("---", "*Generated by DeutschAI (https://deutschai-liart.vercel.app)*");
  return lines.join("\n");
}
