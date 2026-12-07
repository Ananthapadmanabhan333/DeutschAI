import type { StudyLevel } from "./level-study-kits";

/**
 * Deep Level-by-Level German Study Extras (A1–C1):
 * 1. Authentic Graded Reading Passages / Dialogues with interactive comprehension checks
 * 2. Examiner-Annotated Model Exam Writing Samples (Goethe / telc / TestDaF)
 * 3. German Pronunciation Rules & Audio Shadowing Drills (playable in browser via de-DE TTS)
 */

export interface ComprehensionQuestion {
  question: string;
  options: readonly string[];
  answer: string;
  explanation: string;
}

export interface GradedReading {
  title: string;
  genre: string;
  paragraphsDe: readonly string[];
  paragraphsEn: readonly string[];
  keyVocab: readonly { de: string; en: string }[];
  questions: readonly ComprehensionQuestion[];
}

export interface ModelExamWriting {
  examTask: string;
  promptSummary: string;
  wordCount: string;
  textDe: string;
  textEn: string;
  examinerNotes: readonly string[];
}

export interface PronunciationRule {
  sound: string;
  guide: string;
  examples: readonly string[];
}

export interface ShadowingSentence {
  de: string;
  en: string;
  focus: string;
}

export interface LevelStudyExtras {
  reading: GradedReading;
  modelWriting: ModelExamWriting;
  pronunciationRules: readonly PronunciationRule[];
  shadowing: readonly ShadowingSentence[];
}

export const LEVEL_STUDY_EXTRAS: Record<StudyLevel, LevelStudyExtras> = {
  A1: {
    reading: {
      title: "Am Samstagmorgen am Bahnhof und in der Bäckerei",
      genre: "A1 Everyday Dialogue & Short Story",
      paragraphsDe: [
        "Am Samstagmorgen geht Ananthan um acht Uhr zum Hauptbahnhof. Er möchte seine Freundin in Augsburg besuchen. Am Schalter sagt er: „Guten Morgen! Eine Fahrkarte nach Augsburg und zurück, bitte. Wann fährt der nächste Zug?“",
        "Die Mitarbeiterin lächelt und antwortet: „Der Regionalexpress fährt um acht Uhr zwanzig von Gleis vier. Sie müssen nicht umsteigen. Die Fahrkarte kostet achtzehn Euro.“ Ananthan bezahlt mit Karte und sagt: „Vielen Dank!“",
        "Vor der Abfahrt kauft er in der Bäckerei einen Kaffee und zwei frische Brötchen. Er hat noch zehn Minuten Zeit und geht ruhig zu Gleis vier.",
      ],
      paragraphsEn: [
        "On Saturday morning at eight o'clock, Ananthan goes to the main station. He wants to visit his friend in Augsburg. At the counter he says: 'Good morning! One return ticket to Augsburg, please. When does the next train leave?'",
        "The clerk smiles and replies: 'The Regionalexpress leaves at 8:20 from platform four. You don't have to change trains. The ticket costs eighteen euros.' Ananthan pays by card and says: 'Thank you very much!'",
        "Before departure he buys a coffee and two fresh bread rolls at the bakery. He still has ten minutes and walks calmly to platform four.",
      ],
      keyVocab: [
        { de: "die Fahrkarte", en: "ticket" },
        { de: "hin und zurück", en: "return / round-trip" },
        { de: "das Gleis", en: "platform / track" },
        { de: "umsteigen", en: "to change trains" },
        { de: "die Abfahrt", en: "departure" },
      ],
      questions: [
        {
          question: "Von welchem Gleis fährt der Zug nach Augsburg ab?",
          options: ["Gleis zwei", "Gleis vier", "Gleis acht"],
          answer: "Gleis vier",
          explanation:
            "Die Mitarbeiterin sagt: „Der Regionalexpress fährt um acht Uhr zwanzig von Gleis vier.“",
        },
        {
          question: "Muss Ananthan auf dem Weg nach Augsburg umsteigen?",
          options: ["Ja, einmal.", "Nein, der Zug fährt direkt.", "Das steht nicht im Text."],
          answer: "Nein, der Zug fährt direkt.",
          explanation: "Im Text steht klar: „Sie müssen nicht umsteigen.“",
        },
      ],
    },
    modelWriting: {
      examTask: "Goethe-Zertifikat A1 · Schreiben Teil 2 (Model Answer)",
      promptSummary:
        "Write an email (~35 words) to your friend Lukas: (1) invite him to your birthday on Saturday, (2) say what time it starts, (3) ask him to bring something.",
      wordCount: "38 words · Full marks (10/10)",
      textDe:
        "Lieber Lukas,\n\nam Samstag habe ich Geburtstag und mache eine kleine Party bei mir zu Hause. Die Party beginnt um achtzehn Uhr. Kannst du bitte eine Flasche Saft mitbringen?\n\nIch freue mich auf dich!\nViele Grüße,\nAnanthan",
      textEn:
        "Dear Lukas,\n\nOn Saturday it is my birthday and I am having a small party at my home. The party starts at 6 p.m. Could you please bring a bottle of juice?\n\nI'm looking forward to seeing you!\nBest regards,\nAnanthan",
      examinerNotes: [
        "All 3 bullet points answered clearly in complete V2 sentences.",
        "Correct informal greeting ('Lieber Lukas,') and matching closing ('Viele Grüße,').",
        "Clean modal + separable verb bracket: 'Kannst du … mitbringen?'",
      ],
    },
    pronunciationRules: [
      {
        sound: "ei vs. ie",
        guide: "'ei' sounds like English 'eye' (mein, zwei); 'ie' is a long 'ee' (wie, Bier).",
        examples: ["zwei", "mein", "Bier", "Dienstag"],
      },
      {
        sound: "ä / ö / ü (Umlauts)",
        guide: "Say 'ee' and round your lips tightly for ü; say 'eh' and round lips for ö.",
        examples: ["Bäckerei", "Brötchen", "fünf", "München"],
      },
      {
        sound: "ch [ç] vs. [x]",
        guide:
          "After a, o, u, au use back-throat [x] (Buch, Nacht); after i, e, ä, ö, ü use soft front [ç] (ich, Milch).",
        examples: ["ich", "Milch", "Buch", "acht"],
      },
      {
        sound: "sp- / st- at start",
        guide: "At the start of a word/stem, 'sp' sounds like 'shp' and 'st' sounds like 'sht'.",
        examples: ["Straße", "Station", "sprechen", "spät"],
      },
    ],
    shadowing: [
      {
        de: "Guten Morgen! Ich hätte gern einen Kaffee und zwei frische Brötchen.",
        en: "Good morning! I would like a coffee and two fresh bread rolls.",
        focus: "Umlaut ö/ä + ch [ç]",
      },
      {
        de: "Entschuldigung, von welchem Gleis fährt der Zug nach München ab?",
        en: "Excuse me, from which platform does the train to Munich depart?",
        focus: "ei [aɪ] + ü + rising question pitch",
      },
      {
        de: "Ich komme aus Indien und wohne jetzt seit einem Monat in Berlin.",
        en: "I come from India and have now lived in Berlin for one month.",
        focus: "ie vs. ei contrast",
      },
      {
        de: "Am Wochenende gehe ich gern spazieren und koche mit Freunden.",
        en: "On the weekend I like going for a walk and cooking with friends.",
        focus: "sp- [ʃp] + ch [x]",
      },
      {
        de: "Könnten Sie das bitte noch einmal langsam buchstabieren?",
        en: "Could you please spell that slowly one more time?",
        focus: "ö + st [ʃt] polite cadence",
      },
    ],
  },

  A2: {
    reading: {
      title: "Mein Umzug nach Hamburg und der erste Monat",
      genre: "A2 Personal Blog Post",
      paragraphsDe: [
        "Vor vier Wochen bin ich wegen meiner neuen Arbeit nach Hamburg umgezogen. Am Anfang war alles ziemlich stressig, weil ich zuerst eine Wohnung finden und mich beim Bürgeramt anmelden musste. Zum Glück haben mir zwei neue Kollegen beim Umzug geholfen.",
        "Jetzt wohne ich in einer hellen Zweizimmerwohnung in der Nähe vom Bahnhof. Morgens fahre ich zwanzig Minuten mit der S-Bahn ins Büro. Wenn das Wetter schön ist, laufe ich nach der Arbeit gern an der Elbe entlang.",
        "Obwohl es in Norddeutschland oft regnet, gefällt mir die Stadt sehr gut. Am Samstag habe ich meine Nachbarn zum Kaffee eingeladen, und wir haben zwei Stunden lang auf Deutsch geplaudert.",
      ],
      paragraphsEn: [
        "Four weeks ago I moved to Hamburg because of my new job. At the beginning everything was fairly stressful, because first I had to find an apartment and register at the citizens' office. Luckily two new colleagues helped me with the move.",
        "Now I live in a bright two-room flat near the station. In the morning I take the S-Bahn twenty minutes to the office. When the weather is nice, I like walking along the Elbe after work.",
        "Although it often rains in northern Germany, I like the city very much. On Saturday I invited my neighbours for coffee, and we chatted in German for two hours.",
      ],
      keyVocab: [
        { de: "umziehen (ist umgezogen)", en: "to move house" },
        { de: "sich anmelden", en: "to register (address)" },
        { de: "zum Glück", en: "luckily / fortunately" },
        { de: "entlang", en: "along" },
        { de: "plaudern", en: "to chat casually" },
      ],
      questions: [
        {
          question: "Warum war der Anfang in Hamburg stressig?",
          options: [
            "Weil der Zug immer zu spät war.",
            "Weil er zuerst eine Wohnung suchen und sich anmelden musste.",
            "Weil er keine Kollegen hatte.",
          ],
          answer: "Weil er zuerst eine Wohnung suchen und sich anmelden musste.",
          explanation:
            "Im ersten Absatz steht: „weil ich zuerst eine Wohnung finden und mich beim Bürgeramt anmelden musste.“",
        },
        {
          question: "Wer hat beim Umzug geholfen?",
          options: ["Die Nachbarn", "Zwei neue Kollegen", "Seine Familie"],
          answer: "Zwei neue Kollegen",
          explanation: "„Zum Glück haben mir zwei neue Kollegen beim Umzug geholfen.“",
        },
      ],
    },
    modelWriting: {
      examTask: "Goethe-Zertifikat A2 · Schreiben Teil 2 (Semi-Formal Email)",
      promptSummary:
        "Write an email (~50 words) to your German teacher Frau Klein: (1) explain why you cannot come to class tomorrow, (2) ask for homework, (3) say when you will be back.",
      wordCount: "54 words · Full marks",
      textDe:
        "Sehr geehrte Frau Klein,\n\nleider kann ich morgen nicht zum Deutschkurs kommen, weil ich um zehn Uhr einen wichtigen Termin beim Arzt habe. Könnten Sie mir bitte die Hausaufgaben per E-Mail schicken? Am Donnerstag bin ich wieder im Unterricht.\n\nVielen Dank für Ihr Verständnis!\nMit freundlichen Grüßen,\nAnanthan",
      textEn:
        "Dear Ms Klein,\n\nUnfortunately I cannot come to the German course tomorrow because I have an important appointment at the doctor at ten o'clock. Could you please send me the homework by email? On Thursday I will be back in class.\n\nThank you very much for your understanding!\nKind regards,\nAnanthan",
      examinerNotes: [
        "Accurate formal register ('Sehr geehrte Frau Klein' + 'Sie/Ihr' + 'Mit freundlichen Grüßen').",
        "Subordinate clause 'weil … habe' places the verb cleanly at the end.",
        "Correct Dative contraction 'beim Arzt' and Akkusativ 'einen wichtigen Termin'.",
      ],
    },
    pronunciationRules: [
      {
        sound: "-ig at word end",
        guide:
          "Standard German pronounces final -ig like soft -ich [ɪç]: richtig, zwanzig, billig.",
        examples: ["zwanzig", "richtig", "wichtig", "günstig"],
      },
      {
        sound: "Separable prefix stress",
        guide:
          "ALWAYS stress the separable prefix (ANfangen, AUFstehen, EINladen); inseparable prefixes stay unstressed (verSTEHen, beKOMMen).",
        examples: ["AUFstehen", "EINladen", "verSTEHen", "beZAHLen"],
      },
      {
        sound: "Vocalised -er / -r",
        guide:
          "At the end of a syllable, -er relaxes into a soft 'uh' [ɐ]: Vater, immer, Zimmer, Bahnhof.",
        examples: ["immer", "Wetter", "Zimmer", "Bahnhof"],
      },
    ],
    shadowing: [
      {
        de: "Am Wochenende bin ich mit dem Zug nach Hamburg gefahren.",
        en: "On the weekend I travelled to Hamburg by train.",
        focus: "Perfekt rhythm + -en reductions",
      },
      {
        de: "Ich habe das Buch auf den Tisch gelegt; jetzt liegt es auf dem Tisch.",
        en: "I placed the book onto the table; now it lies on the table.",
        focus: "Akkusativ vs. Dativ contrast",
      },
      {
        de: "Leider kann ich morgen nicht kommen, weil ich einen Termin beim Arzt habe.",
        en: "Unfortunately I cannot come tomorrow because I have a doctor's appointment.",
        focus: "Nebensatz verb-final intonation",
      },
      {
        de: "Morgens stehe ich um halb sieben auf und bereite mein Frühstück vor.",
        en: "In the morning I get up at 6:30 and prepare my breakfast.",
        focus: "Separable prefix stress",
      },
      {
        de: "Es ist mir wirklich wichtig, jeden Tag zwanzig Minuten Deutsch zu hören.",
        en: "It is really important to me to listen to German twenty minutes every day.",
        focus: "Final -ig [ɪç] clarity",
      },
    ],
  },

  B1: {
    reading: {
      title: "Homeoffice oder Büro? Wie sich der Arbeitsalltag verändert",
      genre: "B1 Newspaper Feature",
      paragraphsDe: [
        "Immer mehr Unternehmen in Deutschland bieten ihren Mitarbeitenden an, zumindest an zwei oder drei Tagen pro Woche von zu Hause aus zu arbeiten. Einerseits sparen Berufstätige dadurch viel Zeit im morgendlichen Verkehr und können Familie und Beruf besser vereinbaren.",
        "Andererseits berichten viele Angestellte, die ausschließlich im Homeoffice arbeiten, dass ihnen der spontane Austausch mit Kolleginnen und Kollegen fehlt. Kurze Gespräche in der Kaffeeküche, bei denen oft kreative Lösungen entstehen, lassen sich per Videokonferenz nicht immer ersetzen.",
        "Deshalb setzen inzwischen zahlreiche Firmen auf ein hybrides Modell: Wichtige Besprechungen finden gemeinsam im Büro statt, während konzentrierte Aufgaben ruhig zu Hause erledigt werden können. Obwohl dieses System klare Absprachen erfordert, steigt laut aktuellen Umfragen die Zufriedenheit im Team deutlich.",
      ],
      paragraphsEn: [
        "More and more companies in Germany offer their employees the option to work from home at least two or three days per week. On the one hand, professionals save a great deal of time in morning traffic and can better balance family and career.",
        "On the other hand, many employees who work exclusively from home report that they miss spontaneous exchanges with colleagues. Brief chats in the office kitchen, where creative solutions often emerge, cannot always be replaced via video conference.",
        "Therefore numerous companies now rely on a hybrid model: important meetings take place together in the office, while focused tasks can be completed quietly at home. Although this system requires clear agreements, team satisfaction rises noticeably according to recent surveys.",
      ],
      keyVocab: [
        { de: "vereinbaren (Beruf & Familie)", en: "to reconcile / balance" },
        { de: "ausschließlich", en: "exclusively" },
        { de: "der Austausch", en: "exchange / interaction" },
        { de: "erledigen", en: "to complete / get done" },
        { de: "die Absprache", en: "agreement / coordination" },
      ],
      questions: [
        {
          question: "Welchen Nachteil nennt der Text für reines Homeoffice?",
          options: [
            "Man hat morgens mehr Verkehr.",
            "Der spontane Austausch mit Kollegen fehlt oft.",
            "Videokonferenzen sind zu kurz.",
          ],
          answer: "Der spontane Austausch mit Kollegen fehlt oft.",
          explanation:
            "Im zweiten Absatz steht, dass Angestellten im reinen Homeoffice der spontane Austausch fehlt.",
        },
        {
          question: "Wie funktioniert das hybride Modell laut Text?",
          options: [
            "Alle arbeiten nur noch im Büro.",
            "Besprechungen finden im Büro statt, konzentrierte Aufgaben zu Hause.",
            "Man arbeitet nur am Wochenende.",
          ],
          answer: "Besprechungen finden im Büro statt, konzentrierte Aufgaben zu Hause.",
          explanation:
            "„Wichtige Besprechungen finden gemeinsam im Büro statt, während konzentrierte Aufgaben ruhig zu Hause erledigt werden können.“",
        },
      ],
    },
    modelWriting: {
      examTask: "Goethe-Zertifikat B1 · Schreiben Teil 2 (Forum Opinion)",
      promptSummary:
        "Write an ~85-word forum contribution on whether smartphones should be banned in schools: state your opinion, give a reason, mention one counter-point, and propose a practical rule.",
      wordCount: "88 words · Full marks",
      textDe:
        "Meiner Meinung nach sollte man Smartphones im Unterricht nicht komplett verbieten, sondern sinnvoll nutzen. Einerseits lenken Nachrichten und soziale Medien viele Jugendliche ab, sodass sie sich schlechter konzentrieren können. Andererseits bieten Lern-Apps und digitale Wörterbücher hervorragende Möglichkeiten für den Unterricht.\n\nDeshalb schlage ich vor, dass Handys während normaler Stunden in der Tasche bleiben, aber bei gezielten Projekten eingesetzt werden dürfen. So lernen Schülerinnen und Schüler früh, verantwortungsbewusst mit digitalen Medien umzugehen.",
      textEn:
        "In my opinion smartphones should not be completely banned in class, but rather used sensibly. On the one hand messages and social media distract many teenagers so they concentrate less well. On the other hand learning apps and digital dictionaries offer outstanding opportunities for lessons.\n\nTherefore I suggest that phones stay in bags during normal lessons, yet may be used for targeted projects. That way students learn early to handle digital media responsibly.",
      examinerNotes: [
        "Rich B1 connectors: 'Meiner Meinung nach', 'Einerseits … Andererseits', 'sodass', 'Deshalb'.",
        "Modal passive ('eingesetzt werden dürfen') and separable infinitive with zu ('umzugehen').",
        "Clear 2-paragraph structure with balanced argumentation and concrete proposal.",
      ],
    },
    pronunciationRules: [
      {
        sound: "Compound noun primary stress",
        guide:
          "In German compound nouns (ARbeitsvertrag, MELdebescheinigung, KRANkenkasse), always stress the FIRST component!",
        examples: ["ARbeitsvertrag", "MIETvertrag", "MELdebescheinigung", "DEUTSCHlandticket"],
      },
      {
        sound: "Nebensatz rising-falling arc",
        guide:
          "Keep pitch slightly raised at the comma after a fronted 'Obwohl / Wenn'-clause, then drop cleanly on the final verb.",
        examples: ["Obwohl es regnet, ↗ fahre ich Fahrrad. ↘"],
      },
      {
        sound: "Modal particle de-stressing",
        guide:
          "Keep modal particles (mal, doch, denn, ja) short and unstressed inside the sentence middle field.",
        examples: ["Komm doch mal rein!", "Was machst du denn da?"],
      },
    ],
    shadowing: [
      {
        de: "Obwohl die Wohnung etwas außerhalb liegt, komme ich mit der S-Bahn schnell ins Zentrum.",
        en: "Although the flat is slightly outside the centre, I get downtown quickly by S-Bahn.",
        focus: "Fronted Nebensatz pitch arc",
      },
      {
        de: "Könnten Sie mir mal kurz erklären, welche Unterlagen ich für die Anmeldung brauche?",
        en: "Could you just briefly explain which documents I need for registration?",
        focus: "Unstressed modal particle 'mal'",
      },
      {
        de: "Die Kollegin, mit der ich gestern gesprochen habe, hat mir gute Tipps gegeben.",
        en: "The colleague with whom I spoke yesterday gave me good tips.",
        focus: "Relative clause pausing",
      },
      {
        de: "Wegen der kurzen Frist wurde der Antrag direkt online eingereicht.",
        en: "Because of the short deadline the application was submitted directly online.",
        focus: "Genitive + passive rhythm",
      },
      {
        de: "Einerseits schätze ich die Ruhe im Homeoffice, andererseits vermisse ich mein Team.",
        en: "On the one hand I appreciate the quiet of working from home; on the other hand I miss my team.",
        focus: "Contrastive stress on einerseits/andererseits",
      },
    ],
  },

  B2: {
    reading: {
      title: "Digitalisierung in deutschen Kliniken: Entlastung gegen den Fachkräftemangel",
      genre: "B2 Professional & Clinical Article",
      paragraphsDe: [
        "Angesichts des zunehmenden Fachkräftemangels im Gesundheitswesen stehen deutsche Krankenhäuser unter erheblichem Reformdruck. Laut einer aktuellen Erhebung verbringen Pflegefachkräfte noch immer fast ein Drittel ihrer Arbeitszeit mit handschriftlicher Dokumentation statt am Patientenbett.",
        "Durch die konsequente Einführung digitaler Patientenakten und sprachgestützter Übergabesysteme lassen sich Routineabläufe jedoch spürbar beschleunigen. Die Stationsleitung einer Berliner Klinik berichtete, der dokumentarische Aufwand habe sich innerhalb eines halben Jahres um rund zwanzig Prozent reduziert, während gleichzeitig Übertragungsfehler deutlich zurückgegangen seien.",
        "Dennoch warnen Datenschützer davor, sensible Gesundheitsdaten ohne umfassende Sicherheitskonzepte zu vernetzen. Entscheidend für den langfristigen Erfolg sei daher nicht allein die technische Schnittstelle, sondern eine praxisnahe Einarbeitung aller Mitarbeitenden unter Einhaltung strenger Datenschutzvorgaben.",
      ],
      paragraphsEn: [
        "In view of the growing shortage of skilled workers in healthcare, German hospitals face considerable pressure to reform. According to a recent survey, registered nurses still spend almost a third of their working time on handwritten documentation rather than at the patient's bedside.",
        "Through the consistent introduction of digital patient records and voice-assisted handover systems, however, routine workflows can be noticeably accelerated. The ward manager of a Berlin clinic reported that documentation effort had fallen by around twenty percent within six months, while transcription errors had declined sharply at the same time.",
        "Nevertheless, data protection advocates warn against networking sensitive health data without comprehensive security frameworks. Decisive for long-term success is therefore not the technical interface alone, but practical onboarding of all staff in compliance with strict data protection standards.",
      ],
      keyVocab: [
        { de: "der Fachkräftemangel", en: "shortage of skilled workers" },
        { de: "spürbar beschleunigen", en: "to noticeably accelerate" },
        { de: "der Übertragungsfehler", en: "transcription / transfer error" },
        { de: "die Schnittstelle", en: "interface" },
        { de: "unter Einhaltung (+ Gen)", en: "in compliance with" },
      ],
      questions: [
        {
          question: "Welchen Effekt berichtete die Stationsleitung in Berlin?",
          options: [
            "Der Aufwand stieg um zwanzig Prozent.",
            "Der Dokumentationsaufwand sank und Übertragungsfehler gingen zurück.",
            "Es wurden keine digitalen Akten mehr verwendet.",
          ],
          answer: "Der Dokumentationsaufwand sank und Übertragungsfehler gingen zurück.",
          explanation:
            "Im Konjunktiv I wird berichtet, der Aufwand habe sich um 20 % reduziert und Übertragungsfehler seien zurückgegangen.",
        },
        {
          question: "Was ist laut letztem Absatz zusätzlich zur Technik entscheidend?",
          options: [
            "Längere Schichten",
            "Praxisnahe Einarbeitung unter Einhaltung des Datenschutzes",
            "Weniger Patientenakten",
          ],
          answer: "Praxisnahe Einarbeitung unter Einhaltung des Datenschutzes",
          explanation:
            "Der Schlussabsatz betont „eine praxisnahe Einarbeitung aller Mitarbeitenden unter Einhaltung strenger Datenschutzvorgaben“.",
        },
      ],
    },
    modelWriting: {
      examTask: "Goethe-Zertifikat B2 · Schreiben Teil 1 (Argumentative Forum Post)",
      promptSummary:
        "Write a ~150-word forum post on 'Four-day work week in Germany': state your view, explain why it is debated now, weigh pros/cons, and propose a flexible alternative.",
      wordCount: "148 words · Top B2 score",
      textDe:
        "In der aktuellen Debatte über eine gesunde Work-Life-Balance gewinnt die Vier-Tage-Woche rasant an Aufmerksamkeit. Meines Erachtens bietet dieses Modell eine zeitgemäße Antwort auf steigenden Arbeitsdruck, sofern es branchenspezifisch umgesetzt wird.\n\nEinerseits zeigen Pilotprojekte, dass ausgeruhte Beschäftigte deutlich effizienter arbeiten und seltener ausfallen. Andererseits lässt sich eine verkürzte Arbeitswoche im Schichtdienst — etwa in der Pflege oder Logistik — aufgrund des akuten Fachkräftemangels nicht ohne Weiteres realisieren.\n\nAls tragfähige Alternative schlage ich flexible Arbeitszeitkonten sowie die Möglichkeit zum mobilen Arbeiten vor. Dadurch profitieren Mitarbeitende von mehr Selbstbestimmung, während Betriebe ihre Verlässlichkeit gewährleisten können. Zusammenfassend plädiere ich für differenzierte Lösungen statt einer starren Einheitsregel.",
      textEn:
        "In the current debate over a healthy work-life balance, the four-day week is rapidly gaining attention. In my view this model offers a modern answer to rising work pressure, provided it is implemented in a sector-specific way.\n\nOn the one hand, pilot projects show that well-rested employees work significantly more efficiently and are absent less often. On the other hand, a shortened work week in shift-based roles — such as care or logistics — cannot easily be realised due to the acute shortage of skilled workers.\n\nAs a viable alternative I propose flexible working-time accounts as well as remote-work options. As a result, staff benefit from greater autonomy while companies can guarantee reliability. In summary, I advocate tailored solutions rather than a rigid one-size-fits-all rule.",
      examinerNotes: [
        "Exemplary B2 nominal style ('aufgrund des akuten Fachkräftemangels', 'statt einer starren Einheitsregel').",
        "Passiversatzform ('lässt sich … nicht ohne Weiteres realisieren') and conditional 'sofern'.",
        "All 4 Goethe B2 prompt tasks addressed seamlessly with zero filler.",
      ],
    },
    pronunciationRules: [
      {
        sound: "Clear consonant clusters",
        guide:
          "Articulate final clusters (-fts, -kts, -nst: Fachkräftemangel, Dienstplan) cleanly without swallowing endings in clinical handovers.",
        examples: ["Dienstplan", "Schweigepflicht", "Qualitätssicherung"],
      },
      {
        sound: "Konjunktiv I vowel clarity",
        guide:
          "Distinguish spoken Konjunktiv I cleanly from indicative (sei vs. ist, habe vs. hat, werde vs. wird) in formal reports.",
        examples: ["er sei stabil", "sie habe berichtet", "es werde geprüft"],
      },
    ],
    shadowing: [
      {
        de: "Die Ärztin erklärte, der Zustand des Patienten sei über Nacht stabil geblieben.",
        en: "The doctor stated that the patient's condition had remained stable overnight.",
        focus: "Konjunktiv I + N-Deklination",
      },
      {
        de: "Aufgrund der hohen Anforderungen lässt sich der Liefertermin leider nicht einhalten.",
        en: "Due to the high requirements, the delivery date unfortunately cannot be kept.",
        focus: "Nominal phrase chunking",
      },
      {
        de: "Die heute verabschiedeten Hygienevorschriften sind von allen Mitarbeitenden einzuhalten.",
        en: "The hygiene rules passed today must be observed by all staff.",
        focus: "Partizipialattribut flow",
      },
      {
        de: "Ihr Einwand ist nachvollziehbar; dennoch müssen wir die langfristigen Auswirkungen berücksichtigen.",
        en: "Your objection is understandable; nevertheless we must take long-term impacts into account.",
        focus: "Professional debate cadence",
      },
      {
        de: "Bezüglich Ihrer Reklamation übermitteln wir Ihnen heute eine verbindliche Stellungnahme.",
        en: "Regarding your claim we are transmitting a binding statement to you today.",
        focus: "Formal business register",
      },
    ],
  },

  C1: {
    reading: {
      title:
        "Internationale Studienmobilität: Empirische Befunde und sprachliche Rahmenbedingungen",
      genre: "C1 Academic Abstract & Commentary",
      paragraphsDe: [
        "Infolge der fortschreitenden Internationalisierung des europäischen Hochschulraums verzeichnen deutsche Universitäten seit einem Jahrzehnt eine kontinuierlich steigende Zahl ausländischer Studierender. Das vorliegende Gutachten zieht Daten aus einer repräsentativen Stichprobe von zwölftausend Erstsemestern heran, um den Zusammenhang zwischen sprachlicher Vorbereitung und Studienerfolg zu beleuchten.",
        "Die empirischen Befunde konstatieren eine hochsignifikante Korrelation: Studierende, die bereits vor Studienbeginn über das Sprachniveau C1 verfügen, schließen ihr Bachelorstudium im Schnitt anderthalb Semester schneller ab als Kommilitonen, die parallel zu den Fachvorlesungen noch Sprachkurse besuchen müssen. Wenngleich fachliche Vorkenntnisse und finanzielle Rahmenbedingungen ebenfalls eine zentrale Rolle spielen, erweist sich die sichere Beherrschung der Wissenschaftssprache als ausschlaggebender Schlüsselfaktor.",
        "Kritiker wenden mitunter ein, strenge Sprachhürden könnten begabte Bewerber abschrecken. Dieser Einwand lässt sich jedoch insofern entkräften, als gezielte digitale Vorbereitungskurse den Zugang nicht erschweren, sondern langfristig Studienabbrüche verhindern. Demzufolge besteht angesichts des globalen Wettbewerbs um Talente ein klarer Handlungsbedarf, strukturierte C1-Brückenprogramme auszubauen.",
      ],
      paragraphsEn: [
        "As a result of the ongoing internationalisation of the European higher-education area, German universities have recorded a continuously rising number of international students over the past decade. The present report draws on data from a representative sample of twelve thousand first-semester students to shed light on the link between language preparation and academic success.",
        "The empirical findings note a highly significant correlation: students who already possess C1 proficiency before beginning their studies complete their bachelor's degree on average one and a half semesters faster than peers who must attend language courses alongside subject lectures. Although subject background and financial framework conditions also play a central role, confident command of academic language proves to be a decisive key factor.",
        "Critics occasionally object that strict language thresholds could deter gifted applicants. This objection can however be countered insofar as targeted digital prep courses do not obstruct access, but prevent drop-outs over the long run. Accordingly, in view of global competition for talent, there is a clear need for action to expand structured C1 bridge programmes.",
      ],
      keyVocab: [
        { de: "heranziehen (Daten)", en: "to draw upon / consult" },
        { de: "konstatieren", en: "to state / observe formally" },
        { de: "sich erweisen als", en: "to prove to be" },
        { de: "entkräften (einen Einwand)", en: "to refute / counter" },
        { de: "der Studienabbruch", en: "university drop-out" },
      ],
      questions: [
        {
          question: "Welchen zentralen Befund zeigt die Stichprobe von 12.000 Erstsemestern?",
          options: [
            "Sprachkenntnisse haben keinen Einfluss auf die Studiendauer.",
            "Studierende mit C1 vor Studienbeginn schließen deutlich schneller ab.",
            "Finanzielle Bedingungen sind der einzige Faktor.",
          ],
          answer: "Studierende mit C1 vor Studienbeginn schließen deutlich schneller ab.",
          explanation: "Sie schließen laut Text „im Schnitt anderthalb Semester schneller ab“.",
        },
        {
          question: "Wie wird der Einwand der Kritiker im Schlussabsatz entkräftet?",
          options: [
            "Sprachhürden sollten komplett abgeschafft werden.",
            "Gezielte Vorbereitungskurse verhindern langfristig Studienabbrüche.",
            "Ausländische Studierende brauchen keine Vorlesungen.",
          ],
          answer: "Gezielte Vorbereitungskurse verhindern langfristig Studienabbrüche.",
          explanation:
            "„insofern entkräften, als gezielte digitale Vorbereitungskurse … langfristig Studienabbrüche verhindern.“",
        },
      ],
    },
    modelWriting: {
      examTask: "TestDaF (TDN 5) / Goethe C1 · Grafikbeschreibung & Stellungnahme",
      promptSummary:
        "Summarise a trend showing rapid growth in AI-assisted language learning (2020–2026), weigh human vs. AI tutoring, and deliver a nuanced academic verdict.",
      wordCount: "178 words · TDN 5 / C1 'sehr gut'",
      textDe:
        "Das vorliegende Schaubild veranschaulicht anhand einer Erhebung unter europäischen Lernenden den sprunghaften Anstieg KI-gestützter Sprachplattformen zwischen 2020 und 2026. Während klassische Präsenzkurse weitgehend stagnierten, verdreifachte sich der Anteil adaptiver Lernsysteme — ein Trend, der maßgeblich auf zeitliche Flexibilität zurückzuführen ist.\n\nVor diesem Hintergrund stellt sich die Grundsatzfrage, inwiefern digitale Tutoren menschliche Lehrkräfte ersetzen können. Befürworter heben stichhaltig hervor, dass algorithmische Rückmeldungen rund um die Uhr zur Verfügung stehen und individuelle Fehlerprofile präzise erfassen. Kritiker geben hingegen zu bedenken, dass echte kulturelle Empathie und spontane Gruppendynamik bislang kaum vollständig simuliert werden können.\n\nDieser scheinbare Widerspruch lässt sich jedoch auflösen, indem man beide Ansätze komplementär kombiniert: Automatisierte Wissensgraphen übernehmen das tägliche Grammatik- und Vokabeltraining, wohingegen Lehrkräfte sich auf freie Debatten und Feinschliff konzentrieren. Infolgedessen ziehe ich hybride Lehrkonzepte als zukunftsweisendes Modell ausdrücklich in Betracht.",
      textEn:
        "The chart provided illustrates, based on a survey of European learners, the sharp surge in AI-supported language platforms between 2020 and 2026. While traditional in-person courses largely stagnated, the share of adaptive learning systems tripled — a trend largely attributable to scheduling flexibility.\n\nAgainst this backdrop the fundamental question arises as to what extent digital tutors can replace human instructors. Proponents validly highlight that algorithmic feedback is available around the clock and captures individual error profiles precisely. Critics point out in contrast that genuine cultural empathy and spontaneous group dynamics can scarcely be fully simulated so far.\n\nThis apparent contradiction can however be resolved by combining both approaches complementarily: automated knowledge graphs take over daily grammar and vocabulary training, whereas instructors focus on open debates and fine polish. Consequently, I explicitly regard hybrid teaching models as the path forward.",
      examinerNotes: [
        "Seamless Grafikbeschreibung → Fragestellung → Pro/Contra → Synthese arc.",
        "Multiple C1 Funktionsverbgefüge ('zur Verfügung stehen', 'in Betracht ziehen') & Genitive prepositions ('anhand').",
        "High-register connectors ('Während', 'hingegen', 'wohingegen', 'Infolgedessen') with flawless verb placement.",
      ],
    },
    pronunciationRules: [
      {
        sound: "Linksattribut rhythmic chunking",
        guide:
          "Read extended participial attributes as one breath unit leading up to the head noun: 'die weltweit [steigende] NAchfrage'.",
        examples: ["die gestern veröffentlichte STUdie", "ein ernst zu nehmendes proBLEM"],
      },
      {
        sound: "Rhetorical contrast pauses",
        guide:
          "Insert a crisp micro-pause before 'hingegen', 'infolgedessen', and 'nichtsdestotrotz' in C1 seminar talks.",
        examples: ["Die Daten sind eindeutig; — demzufolge handeln wir jetzt."],
      },
    ],
    shadowing: [
      {
        de: "Angesichts der empirischen Befunde lässt sich diese Hypothese zweifellos belegen.",
        en: "In view of the empirical findings, this hypothesis can undoubtedly be substantiated.",
        focus: "C1 Genitive opening + passive cadence",
      },
      {
        de: "Wenngleich das Verfahren vielschichtig ist, liefert es dennoch stichhaltige Erkenntnisse.",
        en: "Although the procedure is multi-layered, it nonetheless delivers valid insights.",
        focus: "Formal concessive intonation",
      },
      {
        de: "Eine statistische Korrelation beweist keineswegs automatisch eine direkte Kausalität.",
        en: "A statistical correlation by no means automatically proves direct causality.",
        focus: "Emphasis on 'keineswegs' & Latin suffixes",
      },
      {
        de: "Dieser Einwand lässt sich entkräften, indem man die langfristigen Rahmenbedingungen in Betracht zieht.",
        en: "This objection can be countered by taking the long-term framework conditions into consideration.",
        focus: "Funktionsverbgefüge fluency",
      },
      {
        de: "Die gestern veröffentlichte Studie stellt bisherige Annahmen maßgeblich in Frage.",
        en: "The study published yesterday significantly calls previous assumptions into question.",
        focus: "Left-branching participle breath control",
      },
    ],
  },
};
