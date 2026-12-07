# ruff: noqa: E501
"""German Linguistic Knowledge Graph & Multi-Hop GraphRAG Engine for the AI Tutor.

Combines:
1. A curated A1-C1 German linguistic ontology (case governance, verb syntax, gender morphology,
   high-frequency learner traps, and exam register) connected by typed directed edges.
2. Live curriculum hydration from PostgreSQL (`content.grammar_topics` and
   `content.vocabulary_items` across A1-C1).
3. Multi-hop BFS traversal to retrieve prerequisite rules, contrasting traps, and verified
   vocabulary for any learner query.
4. A deterministic GraphRAG Tutor synthesizer so every Tutor tool and role play stays grounded
   and functional even when no external LLM API key is configured.
"""

from __future__ import annotations

import re
from collections import deque
from dataclasses import dataclass
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import TaskResult
from deutschai.modules.ai.outputs import (
    BuiltSentence,
    Correction,
    CorrectionError,
    Example,
    ExerciseItem,
    ExerciseSet,
    GrammarExplanation,
    GrammarRule,
    PracticeItem,
    SentenceBuilding,
    Translation,
    WordExplanation,
)
from deutschai.modules.ai.types import Provider, Usage
from deutschai.modules.content.models import GrammarTopic, VocabularyItem
from deutschai.modules.tutor.scenarios import Scenario
from deutschai.platform.types import PublicationStatus

NodeKind = Literal["grammar", "vocabulary", "trap", "case", "morphology", "register"]
EdgeRelation = Literal[
    "PREREQUISITE_OF",
    "GOVERNS_CASE",
    "CONTRASTS_WITH",
    "COMMON_MISTAKE_FOR",
    "TEACHES_VOCAB",
    "CURRICULUM_LINK",
]


@dataclass(frozen=True)
class ConceptRule:
    rule: str
    de: str
    en: str


@dataclass(frozen=True)
class ConceptPractice:
    instruction: str
    question: str
    answer: str
    options: tuple[str, ...] = ()


@dataclass(frozen=True)
class OntologyNode:
    id: str
    label: str
    german_term: str
    level: str
    kind: NodeKind
    summary: str
    keywords: tuple[str, ...]
    rules: tuple[ConceptRule, ...]
    mistakes: tuple[str, ...]
    practice: tuple[ConceptPractice, ...]


@dataclass(frozen=True)
class OntologyEdge:
    source: str
    target: str
    relation: EdgeRelation
    note: str


# ---------------------------------------------------------------------------
# Curated German Linguistic Knowledge Graph (A1 -> C1)
# ---------------------------------------------------------------------------

ONTOLOGY_NODES: tuple[OntologyNode, ...] = (
    OntologyNode(
        id="artikel-der-die-das",
        label="Noun genders & articles",
        german_term="der, die, das (Genus)",
        level="A1",
        kind="morphology",
        summary=(
            "Every German noun carries a grammatical gender (der masculine, die feminine, das neuter). "
            "Learn each noun with its article and use reliable suffix rules to predict gender."
        ),
        keywords=(
            "der",
            "die",
            "das",
            "article",
            "artikel",
            "gender",
            "genus",
            "noun",
            "ung",
            "heit",
            "keit",
            "chen",
        ),
        rules=(
            ConceptRule(
                "Nouns ending in -ung, -heit, -keit, -schaft, -tion or -tät are always feminine (die).",
                "die Entscheidung, die Gesundheit, die Möglichkeit, die Anerkennung",
                "the decision, the health, the possibility, the recognition",
            ),
            ConceptRule(
                "Diminutives ending in -chen or -lein and infinitives used as nouns are always neuter (das).",
                "das Mädchen, das Gespräch, das Lernen, das Essen",
                "the girl, the conversation, learning, the food",
            ),
            ConceptRule(
                "Days, months, seasons, weather and nouns ending in -er (agent), -ling or -ismus are masculine (der).",
                "der Montag, der Sommer, der Vermieter, der Vertrag",
                "Monday, summer, the landlord, the contract",
            ),
        ),
        mistakes=(
            "Learning bare nouns like 'Vertrag' without 'der Vertrag'.",
            "Assuming natural logic decides gender (e.g. das Mädchen is neuter because of -chen).",
            "Forgetting that ALL plural nouns take 'die' in the Nominative regardless of singular gender.",
        ),
        practice=(
            ConceptPractice(
                "Choose the correct article for a noun ending in -ung.",
                "___ Anerkennung meines Abschlusses läuft bereits.",
                "Die",
                ("Der", "Die", "Das"),
            ),
            ConceptPractice(
                "Choose the correct article for a noun ending in -keit.",
                "___ Möglichkeit ist sehr gut.",
                "Die",
                ("Der", "Die", "Das"),
            ),
        ),
    ),
    OntologyNode(
        id="verbposition-v2",
        label="Main-clause V2 word order",
        german_term="Verbposition II (Hauptsatz)",
        level="A1",
        kind="grammar",
        summary=(
            "In a German statement, the conjugated verb always stands in position 2 — even when time, "
            "place or an adverb comes first, which pushes the subject to position 3 (inversion)."
        ),
        keywords=(
            "word order",
            "verbposition",
            "position",
            "inversion",
            "syntax",
            "satzbau",
            "v2",
            "heute",
            "morgen",
            "deshalb",
            "trotzdem",
        ),
        rules=(
            ConceptRule(
                "Position 1 can hold any single element (subject, time, place); position 2 MUST hold the conjugated verb.",
                "Morgen habe ich ein Vorstellungsgespräch in München.",
                "Tomorrow I have a job interview in Munich.",
            ),
            ConceptRule(
                "With two-part verb brackets (modal verbs, Perfekt, separable verbs), the second part closes the sentence at the end.",
                "Ich möchte heute einen Termin vereinbaren.",
                "I would like to arrange an appointment today.",
            ),
        ),
        mistakes=(
            "English word order after a time phrase: 'Morgen ich habe...' instead of 'Morgen habe ich...'.",
            "Putting the infinitive or participle right next to the modal/auxiliary verb instead of at the end.",
        ),
        practice=(
            ConceptPractice(
                "Put the verb in position 2 after 'Heute'.",
                "Heute ___ ich meinen Arbeitsvertrag.",
                "unterschreibe",
                ("ich unterschreibe", "unterschreibe", "unterschreiben"),
            ),
        ),
    ),
    OntologyNode(
        id="akkusativ",
        label="Accusative case (direct object)",
        german_term="Akkusativ (Wen oder was?)",
        level="A1",
        kind="case",
        summary=(
            "The Accusative marks the direct object of most verbs (haben, kaufen, suchen, unterschreiben) "
            "and follows durch, für, gegen, ohne, um. Only masculine singular changes: der → den, ein → einen."
        ),
        keywords=(
            "akkusativ",
            "accusative",
            "den",
            "einen",
            "keinen",
            "meinen",
            "für",
            "ohne",
            "durch",
            "gegen",
            "um",
            "object",
            "case",
        ),
        rules=(
            ConceptRule(
                "Only masculine singular changes in the Accusative: der → den, ein → einen, kein → keinen.",
                "Ich habe einen Termin beim Bürgeramt.",
                "I have an appointment at the citizens' office.",
            ),
            ConceptRule(
                "Prepositions durch, für, gegen, ohne, um ALWAYS require the Accusative.",
                "Vielen Dank für den freundlichen Empfang!",
                "Many thanks for the friendly welcome!",
            ),
        ),
        mistakes=(
            "Writing 'Ich habe ein Termin' instead of 'Ich habe einen Termin' (der Termin → einen).",
            "Using Accusative after 'sein' (sein always takes Nominative: Er ist ein guter Arzt).",
        ),
        practice=(
            ConceptPractice(
                "Choose the masculine Accusative article after 'haben'.",
                "Ich brauche ___ neuen Mietvertrag.",
                "einen",
                ("ein", "einen", "einem"),
            ),
            ConceptPractice(
                "Choose the right article after 'für' (der Antrag).",
                "Das Formular ist für ___ Antrag.",
                "den",
                ("der", "den", "dem"),
            ),
        ),
    ),
    OntologyNode(
        id="dativ",
        label="Dative case (indirect object)",
        german_term="Dativ (Wem?)",
        level="A2",
        kind="case",
        summary=(
            "The Dative marks the recipient (Wem?) and follows Dative verbs (helfen, danken, gehören, gefallen) "
            "plus the core prepositions aus, bei, mit, nach, seit, von, zu."
        ),
        keywords=(
            "dativ",
            "dative",
            "dem",
            "einem",
            "einer",
            "denen",
            "mit",
            "aus",
            "nach",
            "seit",
            "von",
            "zu",
            "bei",
            "helfen",
            "danken",
            "gefallen",
        ),
        rules=(
            ConceptRule(
                "Dative articles: der/das → dem (einem), die → der (einer), plural → den (+ -n on the noun).",
                "Ich helfe dem Patienten und spreche mit der Ärztin.",
                "I help the patient and speak with the doctor.",
            ),
            ConceptRule(
                "Prepositions aus, außer, bei, mit, nach, seit, von, zu ALWAYS govern the Dative.",
                "Nach der Schicht fahre ich mit dem Zug nach Hause.",
                "After the shift I take the train home.",
            ),
        ),
        mistakes=(
            "Saying 'Ich helfe dich' instead of 'Ich helfe dir' (helfen takes Dative).",
            "Forgetting the -n on Dative plural nouns: 'mit meinen Freunden' (not 'Freunde').",
        ),
        practice=(
            ConceptPractice(
                "Choose the Dative article after 'mit' (der Zug).",
                "Ich fahre jeden Morgen mit ___ Zug zur Arbeit.",
                "dem",
                ("der", "den", "dem"),
            ),
            ConceptPractice(
                "Choose the Dative article after 'nach' (die Prüfung).",
                "Nach ___ Prüfung war ich sehr erleichtert.",
                "der",
                ("die", "der", "den"),
            ),
        ),
    ),
    OntologyNode(
        id="wechselpraepositionen",
        label="Two-way prepositions (Wo? vs. Wohin?)",
        german_term="Wechselpräpositionen (in, an, auf, unter, über, vor, hinter, neben, zwischen)",
        level="A2",
        kind="case",
        summary=(
            "Nine spatial prepositions take Dative for a static location (Wo? — where?) and Accusative "
            "for movement into a new place (Wohin? — where to?)."
        ),
        keywords=(
            "wechselpräpositionen",
            "wechselpraepositionen",
            "wo",
            "wohin",
            "in",
            "im",
            "ins",
            "auf",
            "an",
            "neben",
            "unter",
            "über",
            "vor",
            "hinter",
            "zwischen",
            "stehen",
            "stellen",
            "liegen",
            "legen",
        ),
        rules=(
            ConceptRule(
                "Wo? (static location: sein, stehen, sitzen, liegen, arbeiten) → Dative (im, am, auf dem).",
                "Der Dienstplan hängt im Stationszimmer.",
                "The shift schedule hangs in the nurses' station.",
            ),
            ConceptRule(
                "Wohin? (direction/movement: gehen, fahren, stellen, legen, hängen) → Accusative (ins, ans, auf den).",
                "Ich gehe jetzt ins Krankenhaus.",
                "I am going into the hospital now.",
            ),
        ),
        mistakes=(
            "Writing 'Ich bin ins Büro' instead of 'Ich bin im Büro' (static location → Dative).",
            "Confusing stehen/stellen and liegen/legen.",
        ),
        practice=(
            ConceptPractice(
                "Static location (Wo?): choose Dative or Accusative.",
                "Die Unterlagen liegen auf ___ Tisch (der Tisch).",
                "dem",
                ("dem", "den", "der"),
            ),
        ),
    ),
    OntologyNode(
        id="perfekt",
        label="Conversational past (Perfekt: haben vs. sein)",
        german_term="Perfekt (haben / sein + Partizip II)",
        level="A2",
        kind="grammar",
        summary=(
            "Use Perfekt to talk about the past in conversation: haben or sein in position 2 and Partizip II "
            "at the end. Verbs of movement (fahren, fliegen, gehen) and state change (aufstehen, bleiben, werden) take sein."
        ),
        keywords=(
            "perfekt",
            "past",
            "partizip",
            "haben",
            "sein",
            "gegangen",
            "gefahren",
            "gemacht",
            "gesehen",
            "vergangenheit",
        ),
        rules=(
            ConceptRule(
                "Most verbs use haben + Partizip II; movement/change-of-state verbs + sein/bleiben/passieren use sein.",
                "Wir haben den Kölner Dom besichtigt und sind mit dem Zug zurückgefahren.",
                "We visited Cologne Cathedral and travelled back by train.",
            ),
            ConceptRule(
                "Verbs ending in -ieren and verbs with inseparable prefixes (be-, er-, ver-, ent-) never take ge-.",
                "Ich habe den Vertrag unterschrieben und mich online informiert.",
                "I signed the contract and found out online.",
            ),
        ),
        mistakes=(
            "Adding ge- to -ieren or be-/ver- verbs: 'geinformiert' or 'gebesichtigt' (wrong → informiert, besichtigt).",
            "Using haben with fahren/gehen/kommen instead of sein: 'Ich bin nach Berlin gefahren'.",
        ),
        practice=(
            ConceptPractice(
                "Choose the correct auxiliary for 'fliegen'.",
                "Mein Flug ___ pünktlich in Frankfurt gelandet.",
                "ist",
                ("hat", "ist", "war"),
            ),
        ),
    ),
    OntologyNode(
        id="nebensaetze",
        label="Subordinate clauses (weil, dass, wenn, obwohl)",
        german_term="Nebensätze (Verb am Ende)",
        level="A2",
        kind="grammar",
        summary=(
            "Subordinating conjunctions (weil, dass, wenn, ob, obwohl, damit, sobald) kick the conjugated "
            "verb to the very end of the clause, separated by a comma."
        ),
        keywords=(
            "nebensatz",
            "nebensaetze",
            "weil",
            "dass",
            "wenn",
            "ob",
            "obwohl",
            "damit",
            "sobald",
            "subordinate",
            "conjunction",
            "verb am ende",
        ),
        rules=(
            ConceptRule(
                "After weil, dass, wenn, ob, obwohl, place the conjugated verb at the very end.",
                "Ich lerne Deutsch, weil ich in Deutschland arbeiten möchte.",
                "I am learning German because I want to work in Germany.",
            ),
            ConceptRule(
                "If the Nebensatz comes first, the main clause starts immediately with its verb (Verb-Komma-Verb).",
                "Weil ich bald die Prüfung habe, übe ich jeden Abend.",
                "Because I have the exam soon, I practise every evening.",
            ),
        ),
        mistakes=(
            "Keeping V2 order after weil: 'weil ich habe keine Zeit' (wrong → 'weil ich keine Zeit habe').",
            "Forgetting the comma before weil/dass/obwohl.",
        ),
        practice=(
            ConceptPractice(
                "Place the verb correctly in a weil-clause.",
                "Ich bin zufrieden, weil ich die Prüfung ___.",
                "bestanden habe",
                ("habe bestanden", "bestanden habe", "bestehe habe"),
            ),
        ),
    ),
    OntologyNode(
        id="relativsaetze",
        label="Relative clauses (Relativsätze)",
        german_term="Relativsätze (der, die, das, denen)",
        level="B1",
        kind="grammar",
        summary=(
            "A relative pronoun borrows gender and number from the noun before the comma, and takes its "
            "case from its grammatical role inside the relative clause — with the verb at the end."
        ),
        keywords=(
            "relativsatz",
            "relativsaetze",
            "relative",
            "pronoun",
            "denen",
            "dessen",
            "deren",
        ),
        rules=(
            ConceptRule(
                "Gender/number come from the antecedent noun; case comes from the verb/preposition inside the relative clause.",
                "Das ist der Vertrag, den ich gestern unterschrieben habe.",
                "That is the contract that I signed yesterday.",
            ),
            ConceptRule(
                "Dative plural is 'denen' (not 'den'), and Genitive is dessen (m/n) / deren (f/pl).",
                "Die Kollegen, mit denen ich arbeite, sind sehr hilfsbereit.",
                "The colleagues with whom I work are very helpful.",
            ),
        ),
        mistakes=(
            "Using 'den' instead of 'denen' for Dative plural relative pronouns.",
            "Choosing the case from the main clause instead of the relative clause.",
        ),
        practice=(
            ConceptPractice(
                "Pick the Dative plural relative pronoun.",
                "Die Freunde, mit ___ wir feiern, kommen aus Kochi.",
                "denen",
                ("die", "den", "denen"),
            ),
        ),
    ),
    OntologyNode(
        id="passiv",
        label="Passive voice & passive alternatives",
        german_term="Passiv (werden + Partizip II / sich lassen / sein + zu)",
        level="B1",
        kind="grammar",
        summary=(
            "Focus on the process or rule using werden + Partizip II (Präsens: wird, Präteritum: wurde) "
            "or B2 alternatives like sich lassen + infinitive and sein + zu + infinitive."
        ),
        keywords=(
            "passiv",
            "passive",
            "werden",
            "wird",
            "wurde",
            "wurden",
            "sich lassen",
            "passiversatz",
            "einzuhalten",
        ),
        rules=(
            ConceptRule(
                "Process passive: werden (conjugated) + Partizip II at the end. Agent takes von + Dative.",
                "Der Antrag wurde von der Behörde innerhalb von zwei Wochen geprüft.",
                "The application was reviewed by the authority within two weeks.",
            ),
            ConceptRule(
                "B2 alternatives: 'lässt sich klären' (= kann geklärt werden) and 'ist einzuhalten' (= muss eingehalten werden).",
                "Die Hygienevorschriften sind strikt einzuhalten.",
                "The hygiene regulations must be strictly observed.",
            ),
        ),
        mistakes=(
            "Confusing 'wurde' (past passive) with 'würde' (Konjunktiv II).",
            "Using 'sein' instead of 'werden' for an ongoing action (Passiv vs. Zustandspassiv).",
        ),
        practice=(
            ConceptPractice(
                "Complete the past passive (plural).",
                "Alle Unterlagen ___ rechtzeitig eingereicht.",
                "wurden",
                ("wird", "wurde", "wurden"),
            ),
        ),
    ),
    OntologyNode(
        id="konjunktiv-ii",
        label="Konjunktiv II (polite requests & unreal conditions)",
        german_term="Konjunktiv II (könnte, würde, hätte, wäre)",
        level="B1",
        kind="grammar",
        summary=(
            "Use Konjunktiv II for polite requests (Könnten Sie ...?), advice (Du solltest ...), "
            "and hypothetical conditions (Wenn ich mehr Zeit hätte, würde ich ...)."
        ),
        keywords=(
            "konjunktiv",
            "konjunktiv ii",
            "würde",
            "könnte",
            "hätte",
            "wäre",
            "polite",
            "höflich",
            "wish",
            "if",
            "wenn",
        ),
        rules=(
            ConceptRule(
                "Use direct Konjunktiv II forms for sein (wäre), haben (hätte) and modals (könnte, sollte, müsste).",
                "Könnten Sie mir bitte eine schriftliche Bestätigung schicken?",
                "Could you please send me a written confirmation?",
            ),
            ConceptRule(
                "For most other verbs, use würde + infinitive at the end of the clause.",
                "Ich würde den Termin gern auf Donnerstag verschieben.",
                "I would like to move the appointment to Thursday.",
            ),
        ),
        mistakes=(
            "Writing 'Wenn ich Zeit würde haben' instead of 'Wenn ich Zeit hätte'.",
            "Mixing up 'wurde' (passive past) and 'würde' (Konjunktiv II).",
        ),
        practice=(
            ConceptPractice(
                "Choose the polite Konjunktiv II form.",
                "___ es möglich, den Termin auf Freitag zu legen?",
                "Wäre",
                ("War", "Wäre", "Würde"),
            ),
        ),
    ),
    OntologyNode(
        id="genitiv",
        label="Genitive case & formal prepositions",
        german_term="Genitiv (des / der; wegen, trotz, während, aufgrund, anhand)",
        level="B1",
        kind="case",
        summary=(
            "The Genitive expresses possession and follows formal B1-C1 prepositions: wegen, trotz, "
            "während, statt, aufgrund, bezüglich, anhand, hinsichtlich, ungeachtet."
        ),
        keywords=(
            "genitiv",
            "genitive",
            "des",
            "wegen",
            "trotz",
            "während",
            "statt",
            "aufgrund",
            "bezüglich",
            "anhand",
            "hinsichtlich",
            "ungeachtet",
            "infolge",
        ),
        rules=(
            ConceptRule(
                "Masculine and neuter nouns take 'des' + -(e)s on the noun; feminine and plural take 'der'.",
                "Aufgrund der hohen Nachfrage und trotz des engen Zeitplans schaffen wir es.",
                "Due to high demand and despite the tight schedule we will make it.",
            ),
            ConceptRule(
                "C1 academic prepositions (anhand, hinsichtlich, infolge, ungeachtet, mittels) all govern Genitive.",
                "Anhand aktueller Befunde lässt sich die Hypothese belegen.",
                "On the basis of current findings the hypothesis can be substantiated.",
            ),
        ),
        mistakes=(
            "Forgetting the -s/-es on masculine/neuter Genitive nouns: 'des Monat' (wrong → 'des Monats').",
            "Using 'trotzdem' before a noun instead of 'trotz' ('trotz des Regens', not 'trotzdem des Regens').",
        ),
        practice=(
            ConceptPractice(
                "Choose the Genitive article after 'trotz' (der Regen).",
                "Trotz ___ starken Regens gingen wir spazieren.",
                "des",
                ("dem", "den", "des"),
            ),
        ),
    ),
    OntologyNode(
        id="nominalisierung",
        label="Nominal style & Funktionsverbgefüge (B2-C1)",
        german_term="Nominalisierung & Funktionsverbgefüge",
        level="B2",
        kind="register",
        summary=(
            "Compress clauses into crisp prepositional noun phrases and formal noun-verb collocations "
            "(in Betracht ziehen, zur Verfügung stellen, Stellung nehmen) for B2/C1 exams and workplace writing."
        ),
        keywords=(
            "nominalisierung",
            "nominal",
            "funktionsverb",
            "funktionsverbgefüge",
            "stellung nehmen",
            "in betracht",
            "zur verfügung",
            "formal",
            "essay",
            "testdaf",
            "c1",
            "b2",
        ),
        rules=(
            ConceptRule(
                "Transform weil/obwohl/während clauses into aufgrund/trotz/während + Genitive noun phrases.",
                "Nach Abschluss der Weiterbildung übernehme ich mehr Verantwortung.",
                "After completing the further training I take on more responsibility.",
            ),
            ConceptRule(
                "Pair fixed abstract nouns with their light verb: in Betracht ziehen, Kritik üben an + Dativ, Stellung nehmen zu + Dativ.",
                "Im Essay sollen Sie begründet zu der These Stellung nehmen.",
                "In the essay you are asked to take a reasoned stand on the thesis.",
            ),
        ),
        mistakes=(
            "Swapping light verbs: 'eine Entscheidung machen' (wrong → 'eine Entscheidung treffen').",
            "Using 'in Frage nehmen' instead of 'in Frage stellen' or 'in Betracht ziehen'.",
        ),
        practice=(
            ConceptPractice(
                "Complete the C1 Funktionsverbgefüge.",
                "Die Universität stellt allen Studierenden ein Sprachlabor zur ___.",
                "Verfügung",
                ("Betracht", "Verfügung", "Frage"),
            ),
        ),
    ),
    OntologyNode(
        id="n-deklination",
        label="N-declension (der Patient → den Patienten)",
        german_term="N-Deklination",
        level="B2",
        kind="morphology",
        summary=(
            "Masculine nouns like der Patient, der Kollege, der Kunde, der Mensch and der Name add -(e)n "
            "in Accusative, Dative and Genitive singular."
        ),
        keywords=(
            "n-deklination",
            "patient",
            "patienten",
            "kollege",
            "kollegen",
            "kunde",
            "mensch",
            "herr",
            "name",
            "pflege",
        ),
        rules=(
            ConceptRule(
                "Masculine nouns ending in -e (Kollege, Kunde) and -ent/-ant/-ist/-oge (Patient, Praktikant) take -(e)n outside Nominative singular.",
                "Ich informiere den Patienten und spreche mit dem Kollegen.",
                "I inform the patient and speak with the colleague.",
            ),
        ),
        mistakes=("Writing 'Ich frage den Patient' instead of 'Ich frage den Patienten'.",),
        practice=(
            ConceptPractice(
                "Decline 'der Patient' in the Dative singular.",
                "Die Ärztin erklärt dem ___ die Dosierung.",
                "Patienten",
                ("Patient", "Patienten", "Patients"),
            ),
        ),
    ),
    OntologyNode(
        id="kennen-vs-wissen",
        label="Trap: kennen vs. wissen vs. können",
        german_term="kennen vs. wissen",
        level="A2",
        kind="trap",
        summary=(
            "Use kennen for people, places and things (noun object); use wissen for facts and clauses "
            "(dass/wo/wann); use können for skills and languages."
        ),
        keywords=("kennen", "wissen", "know", "können", "difference", "unterschied"),
        rules=(
            ConceptRule(
                "kennen + noun (be familiar with a person, city, book, word).",
                "Ich kenne München gut, aber ich kenne den neuen Kollegen noch nicht.",
                "I know Munich well, but I don't know the new colleague yet.",
            ),
            ConceptRule(
                "wissen + fact/clause (es, das, dass ..., wo ..., wann ...).",
                "Ich weiß nicht, wann der Zug abfährt.",
                "I don't know when the train departs.",
            ),
        ),
        mistakes=(
            "Saying 'Ich weiß Berlin' (wrong → 'Ich kenne Berlin').",
            "Saying 'Ich kenne, dass...' (wrong → 'Ich weiß, dass...').",
        ),
        practice=(
            ConceptPractice(
                "Choose kennen or wissen before a dass-clause.",
                "___ du, ob die Behörde heute geöffnet hat?",
                "Weißt",
                ("Kennst", "Weißt", "Kannst"),
            ),
        ),
    ),
    OntologyNode(
        id="seit-vs-vor",
        label="Trap: seit vs. vor (time expressions)",
        german_term="seit (+ Präsens) vs. vor (+ Vergangenheit)",
        level="A2",
        kind="trap",
        summary=(
            "Use seit + Dative with the present tense for actions that started in the past and are STILL "
            "happening now; use vor + Dative with past tense for completed events 'ago'."
        ),
        keywords=("seit", "vor", "ago", "since", "for", "zeit", "duration"),
        rules=(
            ConceptRule(
                "seit + Dative + Präsens = ongoing until now.",
                "Ich lerne seit sechs Monaten Deutsch.",
                "I have been learning German for six months.",
            ),
            ConceptRule(
                "vor + Dative + Perfekt/Präteritum = '... ago' (finished).",
                "Ich bin vor einem Jahr nach Deutschland gezogen.",
                "I moved to Germany a year ago.",
            ),
        ),
        mistakes=(
            "Translating 'for 6 months' with 'für' when the action is still ongoing ('Ich wohne seit einem Jahr hier').",
        ),
        practice=(
            ConceptPractice(
                "Choose seit or vor for an ongoing action in the present tense.",
                "Ananthan lernt ___ drei Monaten jeden Tag Deutsch.",
                "seit",
                ("seit", "vor", "für"),
            ),
        ),
    ),
    OntologyNode(
        id="als-vs-wenn",
        label="Trap: als vs. wenn vs. wann",
        german_term="als vs. wenn vs. wann",
        level="B1",
        kind="trap",
        summary=(
            "Use als for a SINGLE completed event in the past; use wenn for present/future 'if/whenever' "
            "and repeated past events; use wann ONLY for direct or indirect time questions."
        ),
        keywords=("als", "wenn", "wann", "when", "if", "whenever"),
        rules=(
            ConceptRule(
                "als = one-time event in the past.",
                "Als ich in Frankfurt gelandet bin, war ich sehr aufgeregt.",
                "When I landed in Frankfurt, I was very excited.",
            ),
            ConceptRule(
                "wenn = present/future (if/when) or repeated past ('immer wenn').",
                "Wenn ich morgens Zeit habe, wiederhole ich zwanzig Vokabeln.",
                "When I have time in the morning, I review twenty words.",
            ),
            ConceptRule(
                "wann = question word (direct or indirect question).",
                "Können Sie mir sagen, wann der Kurs beginnt?",
                "Can you tell me when the course starts?",
            ),
        ),
        mistakes=(
            "Saying 'Wenn ich ein Kind war' (wrong → 'Als ich ein Kind war').",
            "Saying 'Wann ich nach Hause komme, koche ich' (wrong → 'Wenn ich nach Hause komme, koche ich').",
        ),
        practice=(
            ConceptPractice(
                "Single past event: choose als, wenn or wann.",
                "___ ich meinen Vertrag unterschrieben habe, habe ich meine Familie angerufen.",
                "Als",
                ("Als", "Wenn", "Wann"),
            ),
        ),
    ),
    OntologyNode(
        id="funktionsverbgefuege",
        label="Light Verb Constructions (C1)",
        german_term="Funktionsverbgefüge",
        level="C1",
        kind="register",
        summary=(
            "Formal C1 noun-verb pairings where a noun carries the core meaning and a bleached verb "
            "supplies tense and voice (e.g. 'zur Verfügung stellen', 'in Betracht ziehen', 'eine Entscheidung treffen')."
        ),
        keywords=(
            "funktionsverb",
            "funktionsverbgefuege",
            "verfuegung",
            "betracht",
            "entscheidung",
            "stellung",
            "kritik",
            "ruecksicht",
            "c1",
            "formal",
            "academic",
            "wissenschaft",
        ),
        rules=(
            ConceptRule(
                "Active light-verb pairs replace plain verbs in academic and business German.",
                "Wir ziehen diese Lösung ernsthaft in Betracht.",
                "We are seriously considering this solution.",
            ),
            ConceptRule(
                "Many Funktionsverbgefüge carry an inherent passive sense without using werden.",
                "Das Gesetz tritt am ersten Januar in Kraft und kommt sofort zur Anwendung.",
                "The law enters into force on 1 January and is applied immediately.",
            ),
            ConceptRule(
                "Pair the exact fixed preposition with the noun — never swap prepositions.",
                "Die Universität stellt allen Studierenden digitale Ressourcen zur Verfügung.",
                "The university makes digital resources available to all students.",
            ),
        ),
        mistakes=(
            "Using 'machen' instead of the idiomatic verb ('eine Entscheidung machen' → 'eine Entscheidung treffen').",
            "Dropping or swapping the fixed preposition ('in Verfügung stellen' → 'zur Verfügung stellen').",
        ),
        practice=(
            ConceptPractice(
                "Choose the idiomatic verb for 'eine Entscheidung ___'.",
                "Nach langer Diskussion hat der Ausschuss eine klare Entscheidung ___.",
                "getroffen",
                ("getroffen", "gemacht", "genommen"),
            ),
        ),
    ),
    OntologyNode(
        id="partizipialattribute",
        label="Extended Participial Attributes (C1)",
        german_term="Partizipialattribute (Linksattribut)",
        level="C1",
        kind="grammar",
        summary=(
            "Academic and journalistic German compresses an entire relative clause to the left of the noun "
            "using Partizip I (active/ongoing) or Partizip II (passive/completed)."
        ),
        keywords=(
            "partizipialattribut",
            "partizip",
            "linksattribut",
            "relative",
            "relativsatz",
            "academic",
            "wissenschaft",
            "c1",
            "b2",
            "zu",
            "gerundiv",
        ),
        rules=(
            ConceptRule(
                "Partizip I (+ adjective ending) expresses an active, simultaneous action.",
                "Die weltweit steigende Nachfrage verändert den Arbeitsmarkt.",
                "The demand rising worldwide is transforming the labour market.",
            ),
            ConceptRule(
                "Partizip II (+ adjective ending) expresses a completed or passive state.",
                "Die gestern veröffentlichte Studie bestätigt unsere Hypothese.",
                "The study published yesterday confirms our hypothesis.",
            ),
            ConceptRule(
                "Gerundiv ('zu' + Partizip I) compresses 'kann/muss ... werden' into a modifier.",
                "Das ist ein ernst zu nehmendes Problem.",
                "That is a problem to be taken seriously.",
            ),
        ),
        mistakes=(
            "Using Partizip I for a passive meaning ('die gestern veröffentlichende Studie' → 'die gestern veröffentlichte Studie').",
            "Forgetting the adjective ending agreement with the head noun's gender and case.",
        ),
        practice=(
            ConceptPractice(
                "Compress the passive relative clause ('die Studie, die gestern veröffentlicht wurde').",
                "Die gestern ___ Studie sorgt für Diskussionen.",
                "veröffentlichte",
                ("veröffentlichte", "veröffentlichende", "veröffentlicht"),
            ),
        ),
    ),
    OntologyNode(
        id="modalpartikeln",
        label="Modal Particles & Tone (B1)",
        german_term="Modalpartikeln (doch, mal, ja, denn, eben)",
        level="B1",
        kind="register",
        summary=(
            "Unstressed flavor words in the middle field (Mittelfeld) that express speaker attitude: "
            "softening commands (mal), reminding/contradicting (doch), shared surprise (ja), or curious questions (denn)."
        ),
        keywords=(
            "modalpartikel",
            "modalpartikeln",
            "doch",
            "mal",
            "denn",
            "eben",
            "halt",
            "eigentlich",
            "wohl",
            "bloss",
            "tone",
            "nuance",
            "colloquial",
            "spoken",
        ),
        rules=(
            ConceptRule(
                "'mal' (from einmal) softens requests and imperatives so they sound friendly, not bossy.",
                "Schau dir das mal kurz an!",
                "Just take a quick look at this!",
            ),
            ConceptRule(
                "'doch' reminds the listener of shared knowledge or softens an encouraging suggestion.",
                "Komm doch rein — wir kennen uns doch schon!",
                "Come on in — we already know each other after all!",
            ),
            ConceptRule(
                "'denn' makes questions sound genuinely interested rather than interrogative.",
                "Woher kommst du denn ursprünglich?",
                "Where are you originally from, by the way?",
            ),
            ConceptRule(
                "'ja' signals shared awareness or mild surprise; 'eben/halt' accepts an unchangeable fact.",
                "Das Wetter ist heute ja traumhaft — im Mai ist es eben oft sonnig.",
                "The weather is gorgeous today, isn't it — well, in May it's just often sunny.",
            ),
        ),
        mistakes=(
            "Placing a modal particle in position 1 before the finite verb (they stay unstressed in the Mittelfeld).",
            "Translating 'doch' or 'ja' literally as 'however' or 'yes' inside a statement.",
        ),
        practice=(
            ConceptPractice(
                "Soften the polite request using a modal particle.",
                "Könnten Sie mir ___ kurz das Formular zeigen?",
                "mal",
                ("mal", "denn", "aber"),
            ),
        ),
    ),
    OntologyNode(
        id="verben-mit-praepositionen",
        label="Prepositional Verbs & Valency (B1)",
        german_term="Verben mit Präpositionen & da-/wo-Komposita",
        level="B1",
        kind="grammar",
        summary=(
            "Many German verbs lock onto a fixed preposition and case (warten auf + Akk, teilnehmen an + Dat). "
            "For things/clauses (not people), combine da(r)- / wo(r)- with the preposition (worauf, darauf)."
        ),
        keywords=(
            "verben mit praepositionen",
            "valenz",
            "warten auf",
            "denken an",
            "freuen auf",
            "freuen ueber",
            "teilnehmen an",
            "interessieren fuer",
            "abhaengen von",
            "darauf",
            "worauf",
            "daran",
            "woran",
            "prepositional verb",
        ),
        rules=(
            ConceptRule(
                "Learn verb + preposition + case as a single chunk: warten auf + Akk, teilnehmen an + Dat.",
                "Wir warten auf den Zug und nehmen später an der Besprechung teil.",
                "We are waiting for the train and will take part in the meeting later.",
            ),
            ConceptRule(
                "sich freuen AUF (+ Akk) = future anticipation; sich freuen ÜBER (+ Akk) = present/past joy.",
                "Ich freue mich auf den Urlaub, und ich freue mich sehr über dein Geschenk.",
                "I'm looking forward to the holiday, and I'm very happy about your gift.",
            ),
            ConceptRule(
                "For things use wo(r)- / da(r)- + preposition; for people keep preposition + pronoun (auf wen / auf ihn).",
                "Worauf wartest du? — Ich warte darauf, dass die Prüfungsergebnisse kommen.",
                "What are you waiting for? — I'm waiting for the exam results to arrive.",
            ),
        ),
        mistakes=(
            "Calquing English prepositions ('warten für den Bus' → 'warten auf den Bus').",
            "Using 'darauf/damit' to refer to a person ('Ich warte darauf' for a friend → 'Ich warte auf ihn/sie').",
        ),
        practice=(
            ConceptPractice(
                "Choose the fixed preposition + case for 'teilnehmen'.",
                "Nächstes Semester nehme ich ___ einem C1-Kurs teil.",
                "an",
                ("an", "in", "auf"),
            ),
        ),
    ),
    OntologyNode(
        id="adjektivdeklination",
        label="Adjective Declension (A2-B1)",
        german_term="Adjektivdeklination (schwach, gemischt, stark)",
        level="A2",
        kind="morphology",
        summary=(
            "Adjectives placed before a noun take -e, -en, -er, -es, or -em depending on whether the preceding "
            "article already carries the clear gender/case signal (weak: der, mixed: ein/kein, strong: no article)."
        ),
        keywords=(
            "adjektivdeklination",
            "adjektivendung",
            "adjective ending",
            "schwach",
            "gemischt",
            "stark",
            "declension",
            "guter",
            "gutes",
            "gute",
            "guten",
            "einem neuen",
        ),
        rules=(
            ConceptRule(
                "Weak declension (after der/die/das/dieser): only -e in Nom sg & Fem/Neut Akk sg; -en everywhere else!",
                "Der junge Arzt spricht mit dem erfahrenen Kollegen.",
                "The young doctor speaks with the experienced colleague.",
            ),
            ConceptRule(
                "Mixed declension (after ein/kein/mein): add -er (m), -es (n), -e (f) where 'ein' has no ending; -en everywhere else.",
                "Ein kaltes Wasser und ein frischer Kaffee, bitte — für einen langen Arbeitstag.",
                "A cold water and a fresh coffee, please — for a long workday.",
            ),
            ConceptRule(
                "Strong declension (no article): the adjective itself carries the der/die/das signal ending.",
                "Mit frischem Brot und gutem Käse schmeckt das Frühstück am besten.",
                "With fresh bread and good cheese, breakfast tastes best.",
            ),
        ),
        mistakes=(
            "Writing 'mit einem neuem Vertrag' (double -em! After einem, the adjective takes -en → 'mit einem neuen Vertrag').",
            "Forgetting the strong -es ending on neuter nouns after 'ein' ('ein kalt Wasser' → 'ein kaltes Wasser').",
        ),
        practice=(
            ConceptPractice(
                "Choose the correct adjective ending after the Dative article 'einem'.",
                "Sie arbeitet seit zwei Jahren in einem ___ Krankenhaus.",
                "großen",
                ("großen", "großem", "großes"),
            ),
        ),
    ),
    OntologyNode(
        id="falsche-freunde",
        label="False Friends & German Idioms (B2)",
        german_term="Falsche Freunde & Redewendungen",
        level="B2",
        kind="trap",
        summary=(
            "English-German cognates that diverged in meaning (bekommen = get, not become; aktuell = current, "
            "not actually; Gift = poison) plus high-frequency idiomatic expressions used daily in Germany."
        ),
        keywords=(
            "falsche freunde",
            "false friend",
            "false friends",
            "bekommen",
            "aktuell",
            "gift",
            "eventuell",
            "gymnasium",
            "sensibel",
            "chef",
            "redewendung",
            "idiom",
            "daumen",
        ),
        rules=(
            ConceptRule(
                "bekommen = to receive/get (to become = werden); aktuell = currently/up-to-date (actually = eigentlich).",
                "Ich möchte Ärztin werden und habe aktuell eine Zusage bekommen.",
                "I want to become a doctor and currently received an acceptance.",
            ),
            ConceptRule(
                "eventuell = possibly/perhaps (eventually = schließlich); sensibel = sensitive (sensible = vernünftig).",
                "Eventuell fahren wir morgen los; schließlich brauchen wir eine vernünftige Lösung.",
                "Perhaps we'll set off tomorrow; eventually we need a sensible solution.",
            ),
            ConceptRule(
                "Everyday idioms: 'Ich drücke dir die Daumen' (fingers crossed), 'auf dem Schlauch stehen' (draw a blank).",
                "Ich drücke dir morgen für die Goethe-Prüfung ganz fest die Daumen!",
                "I'm keeping my fingers firmly crossed for your Goethe exam tomorrow!",
            ),
        ),
        mistakes=(
            "Saying 'Ich will Ingenieur bekommen' (wrong → 'Ich will Ingenieur werden').",
            "Saying 'Aktuell stimmt das nicht' for 'Actually that's not true' (wrong → 'Eigentlich stimmt das nicht').",
        ),
        practice=(
            ConceptPractice(
                "Avoid the false friend for English 'actually'.",
                "___ wollte ich heute früh schlafen gehen, aber der Film war zu spannend.",
                "Eigentlich",
                ("Eigentlich", "Aktuell", "Eventuell"),
            ),
        ),
    ),
)

ONTOLOGY_BY_ID: dict[str, OntologyNode] = {n.id: n for n in ONTOLOGY_NODES}

ONTOLOGY_EDGES: tuple[OntologyEdge, ...] = (
    OntologyEdge(
        "artikel-der-die-das",
        "akkusativ",
        "PREREQUISITE_OF",
        "Article gender determines masculine der → den",
    ),
    OntologyEdge(
        "artikel-der-die-das", "dativ", "PREREQUISITE_OF", "Gender determines dem/der/den in Dative"
    ),
    OntologyEdge(
        "artikel-der-die-das", "genitiv", "PREREQUISITE_OF", "Gender determines des/der in Genitive"
    ),
    OntologyEdge(
        "artikel-der-die-das",
        "adjektivdeklination",
        "PREREQUISITE_OF",
        "Knowing der/die/das determines weak vs. strong adjective endings",
    ),
    OntologyEdge(
        "akkusativ",
        "dativ",
        "CONTRASTS_WITH",
        "Direct object (Wen/Was?) vs. indirect object (Wem?)",
    ),
    OntologyEdge(
        "akkusativ",
        "wechselpraepositionen",
        "GOVERNS_CASE",
        "Wohin? (movement) triggers Accusative",
    ),
    OntologyEdge(
        "dativ", "wechselpraepositionen", "GOVERNS_CASE", "Wo? (static location) triggers Dative"
    ),
    OntologyEdge(
        "akkusativ",
        "adjektivdeklination",
        "GOVERNS_CASE",
        "Masculine Accusative always takes -en on adjectives",
    ),
    OntologyEdge(
        "dativ",
        "adjektivdeklination",
        "GOVERNS_CASE",
        "Dative with any article takes -en on adjectives",
    ),
    OntologyEdge(
        "akkusativ",
        "verben-mit-praepositionen",
        "GOVERNS_CASE",
        "warten auf, denken an, sich freuen auf/über govern Accusative",
    ),
    OntologyEdge(
        "dativ",
        "verben-mit-praepositionen",
        "GOVERNS_CASE",
        "teilnehmen an, abhängen von, sprechen mit govern Dative",
    ),
    OntologyEdge("dativ", "seit-vs-vor", "GOVERNS_CASE", "Both seit and vor govern the Dative"),
    OntologyEdge(
        "verbposition-v2",
        "perfekt",
        "PREREQUISITE_OF",
        "Auxiliary in pos. 2, participle at the end",
    ),
    OntologyEdge(
        "verbposition-v2",
        "nebensaetze",
        "CONTRASTS_WITH",
        "Main-clause V2 vs. subordinate verb-final",
    ),
    OntologyEdge(
        "nebensaetze",
        "relativsaetze",
        "PREREQUISITE_OF",
        "Relative clauses follow verb-final Nebensatz order",
    ),
    OntologyEdge(
        "nebensaetze", "als-vs-wenn", "PREREQUISITE_OF", "als/wenn clauses send the verb to the end"
    ),
    OntologyEdge(
        "nebensaetze",
        "modalpartikeln",
        "CURRICULUM_LINK",
        "Modal particles sit unstressed in the clause Mittelfeld",
    ),
    OntologyEdge(
        "akkusativ",
        "relativsaetze",
        "GOVERNS_CASE",
        "Relative pronoun case depends on role inside the clause",
    ),
    OntologyEdge(
        "dativ", "relativsaetze", "GOVERNS_CASE", "Dative plural relative pronoun is denen"
    ),
    OntologyEdge(
        "perfekt", "passiv", "PREREQUISITE_OF", "Passive combines werden with Partizip II"
    ),
    OntologyEdge(
        "passiv",
        "nominalisierung",
        "PREREQUISITE_OF",
        "B2/C1 nominal style replaces verbose passive clauses",
    ),
    OntologyEdge(
        "genitiv",
        "nominalisierung",
        "GOVERNS_CASE",
        "aufgrund/trotz/anhand/hinsichtlich + Genitive",
    ),
    OntologyEdge(
        "nominalisierung",
        "funktionsverbgefuege",
        "PREREQUISITE_OF",
        "C1 formal prose pairs abstract nouns with fixed light verbs",
    ),
    OntologyEdge(
        "passiv",
        "funktionsverbgefuege",
        "CONTRASTS_WITH",
        "Passive-sense light verbs (zur Anwendung kommen) replace werden-passive",
    ),
    OntologyEdge(
        "relativsaetze",
        "partizipialattribute",
        "PREREQUISITE_OF",
        "Participial attributes compress relative clauses before the noun",
    ),
    OntologyEdge(
        "passiv",
        "partizipialattribute",
        "GOVERNS_CASE",
        "Partizip II and zu + Partizip I express passive modifiers",
    ),
    OntologyEdge(
        "dativ", "n-deklination", "COMMON_MISTAKE_FOR", "der Patient → dem Patienten in Dative"
    ),
    OntologyEdge(
        "akkusativ",
        "n-deklination",
        "COMMON_MISTAKE_FOR",
        "der Patient → den Patienten in Accusative",
    ),
    OntologyEdge(
        "konjunktiv-ii",
        "nebensaetze",
        "PREREQUISITE_OF",
        "Unreal wenn-clauses pair with hätte/wäre/würde",
    ),
    OntologyEdge(
        "konjunktiv-ii",
        "modalpartikeln",
        "CURRICULUM_LINK",
        "Polite requests pair Konjunktiv II with 'mal' or 'doch'",
    ),
    OntologyEdge(
        "artikel-der-die-das",
        "kennen-vs-wissen",
        "CURRICULUM_LINK",
        "kennen takes a noun with article; wissen takes a clause",
    ),
    OntologyEdge(
        "kennen-vs-wissen",
        "falsche-freunde",
        "COMMON_MISTAKE_FOR",
        "English-to-German lexical traps (bekommen, aktuell, kennen/wissen)",
    ),
)


# ---------------------------------------------------------------------------
# Public Pydantic schemas for the Knowledge Graph API & 3D visualiser
# ---------------------------------------------------------------------------


class GraphNodeOut(BaseModel):
    id: str
    label: str
    german_term: str
    level: str
    kind: NodeKind
    summary: str
    score: float
    hop: int


class GraphEdgeOut(BaseModel):
    source: str
    target: str
    relation: EdgeRelation
    note: str


class VocabMatchOut(BaseModel):
    lemma: str
    article: str | None
    plural: str | None
    part_of_speech: str
    level: str
    meaning: str
    example_de: str
    example_en: str


class KnowledgeGraphOut(BaseModel):
    query: str
    total_ontology_nodes: int
    total_ontology_edges: int
    total_vocabulary_count: int
    total_grammar_topics_count: int
    nodes: list[GraphNodeOut]
    edges: list[GraphEdgeOut]
    vocabulary: list[VocabMatchOut]
    grounding_summary: str


# ---------------------------------------------------------------------------
# Hybrid Retrieval + 2-Hop Graph Traversal
# ---------------------------------------------------------------------------

_TOKEN_RE = re.compile(r"[A-Za-zÄÖÜäöüß]{2,}")


def _fold(text: str) -> str:
    return (
        text.casefold().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    )


def _tokens(text: str) -> list[str]:
    return [t.casefold() for t in _TOKEN_RE.findall(text)]


async def retrieve_knowledge_graph(
    session: AsyncSession,
    query: str,
    *,
    level: str = "A2",
    max_nodes: int = 10,
    max_vocab: int = 8,
) -> KnowledgeGraphOut:
    """Multi-hop GraphRAG retrieval across the German linguistic ontology + live Postgres DB."""
    clean_q = " ".join(query.split())
    toks = _tokens(clean_q)
    folded_q = _fold(clean_q)
    folded_toks = {_fold(t) for t in toks}

    # 1. Score ontology seed nodes
    scores: dict[str, float] = {}
    for node in ONTOLOGY_NODES:
        score = 0.0
        for kw in node.keywords:
            fkw = _fold(kw)
            if kw in clean_q.casefold() or fkw in folded_q:
                score += 3.0 if len(kw) >= 4 else 1.5
            if fkw in folded_toks:
                score += 2.5
        if _fold(node.label) in folded_q or _fold(node.german_term) in folded_q:
            score += 4.0
        # Gentle bonus for learner's current CEFR level when query is broad/empty
        if not clean_q and node.level == level:
            score += 1.5
        if score > 0:
            scores[node.id] = score

    # Default overview constellation when query is empty or has no direct keyword match
    if not scores:
        default_ids = [
            "artikel-der-die-das",
            "verbposition-v2",
            "akkusativ",
            "dativ",
            "wechselpraepositionen",
            "perfekt",
            "relativsaetze",
            "passiv",
            "nominalisierung",
            "funktionsverbgefuege",
            "partizipialattribute",
        ]
        for rank, nid in enumerate(default_ids):
            scores[nid] = round(2.0 - rank * 0.1, 2)

    # 2. 2-hop BFS traversal across typed edges from top seed nodes
    top_seeds = sorted(scores, key=lambda k: scores[k], reverse=True)[:4]
    adjacency: dict[str, list[OntologyEdge]] = {}
    for edge in ONTOLOGY_EDGES:
        adjacency.setdefault(edge.source, []).append(edge)
        adjacency.setdefault(edge.target, []).append(edge)

    visited_hop: dict[str, int] = {sid: 0 for sid in top_seeds}
    queue: deque[tuple[str, int]] = deque((sid, 0) for sid in top_seeds)
    while queue:
        current, hop = queue.popleft()
        if hop >= 2:
            continue
        for edge in adjacency.get(current, []):
            neighbor = edge.target if edge.source == current else edge.source
            if neighbor not in visited_hop:
                visited_hop[neighbor] = hop + 1
                scores[neighbor] = scores.get(neighbor, 0.0) + (1.2 if hop == 0 else 0.55)
                queue.append((neighbor, hop + 1))

    chosen_ids = sorted(visited_hop, key=lambda k: (visited_hop[k], -scores.get(k, 0.0)))[
        :max_nodes
    ]
    chosen_set = set(chosen_ids)

    nodes_out: list[GraphNodeOut] = [
        GraphNodeOut(
            id=nid,
            label=ONTOLOGY_BY_ID[nid].label,
            german_term=ONTOLOGY_BY_ID[nid].german_term,
            level=ONTOLOGY_BY_ID[nid].level,
            kind=ONTOLOGY_BY_ID[nid].kind,
            summary=ONTOLOGY_BY_ID[nid].summary,
            score=round(scores.get(nid, 0.5), 2),
            hop=visited_hop[nid],
        )
        for nid in chosen_ids
    ]

    edges_out: list[GraphEdgeOut] = [
        GraphEdgeOut(source=e.source, target=e.target, relation=e.relation, note=e.note)
        for e in ONTOLOGY_EDGES
        if e.source in chosen_set and e.target in chosen_set
    ]

    # 3. Live Postgres hydration: counts + matched published vocabulary + grammar topics
    vocab_count = int(
        (
            await session.scalar(
                select(func.count(VocabularyItem.id)).where(
                    VocabularyItem.status == PublicationStatus.PUBLISHED
                )
            )
        )
        or 0
    )
    grammar_count = int(
        (
            await session.scalar(
                select(func.count(GrammarTopic.id)).where(
                    GrammarTopic.status == PublicationStatus.PUBLISHED
                )
            )
        )
        or 0
    )

    vocab_matches: list[VocabMatchOut] = []
    search_terms = [t for t in toks if len(t) >= 3][:6]
    if search_terms:
        conds = []
        for term in search_terms:
            pattern = f"%{term}%"
            conds.append(func.lower(VocabularyItem.lemma).like(pattern))
            conds.append(func.lower(VocabularyItem.translations["en"].astext).like(pattern))
        rows = (
            await session.scalars(
                select(VocabularyItem)
                .where(VocabularyItem.status == PublicationStatus.PUBLISHED, or_(*conds))
                .limit(max_vocab)
            )
        ).all()
        for item in rows:
            vocab_matches.append(
                VocabMatchOut(
                    lemma=item.lemma,
                    article=item.article.value if item.article else None,
                    plural=item.plural,
                    part_of_speech=item.part_of_speech.value,
                    level=item.cefr_level.value,
                    meaning=item.translations.get("en", ""),
                    example_de=item.example_de or "",
                    example_en=item.example_translations.get("en", ""),
                )
            )
    else:
        # Sample signature words across levels for the graph preview
        rows = (
            await session.scalars(
                select(VocabularyItem)
                .where(VocabularyItem.status == PublicationStatus.PUBLISHED)
                .order_by(VocabularyItem.cefr_level, VocabularyItem.lemma)
                .limit(max_vocab)
            )
        ).all()
        for item in rows:
            vocab_matches.append(
                VocabMatchOut(
                    lemma=item.lemma,
                    article=item.article.value if item.article else None,
                    plural=item.plural,
                    part_of_speech=item.part_of_speech.value,
                    level=item.cefr_level.value,
                    meaning=item.translations.get("en", ""),
                    example_de=item.example_de or "",
                    example_en=item.example_translations.get("en", ""),
                )
            )

    # Hydrate matching live GrammarTopic rows into nodes if not already represented
    if search_terms:
        g_conds = []
        for term in search_terms:
            p = f"%{term}%"
            g_conds.append(func.lower(GrammarTopic.title).like(p))
            g_conds.append(func.lower(GrammarTopic.summary["en"].astext).like(p))
        g_rows = (
            await session.scalars(
                select(GrammarTopic)
                .where(GrammarTopic.status == PublicationStatus.PUBLISHED, or_(*g_conds))
                .limit(3)
            )
        ).all()
        for g in g_rows:
            gid = f"db:{g.slug}"
            if gid not in chosen_set and len(nodes_out) < max_nodes + 3:
                nodes_out.append(
                    GraphNodeOut(
                        id=gid,
                        label=g.title,
                        german_term=g.title,
                        level=g.cefr_level.value,
                        kind="grammar",
                        summary=g.summary.get("en", ""),
                        score=3.5,
                        hop=0,
                    )
                )
                if chosen_ids:
                    edges_out.append(
                        GraphEdgeOut(
                            source=gid,
                            target=chosen_ids[0],
                            relation="CURRICULUM_LINK",
                            note=f"Live {g.cefr_level.value} Grammar Academy topic",
                        )
                    )

    grounding_lines = [
        f"GraphRAG retrieved {len(nodes_out)} German linguistic nodes ({len(edges_out)} relations) "
        f"and {len(vocab_matches)} verified dictionary entries from {vocab_count} words & {grammar_count} grammar topics."
    ]
    for n in nodes_out[:4]:
        grounding_lines.append(f"- [{n.level}] {n.german_term}: {n.summary}")
    for vm in vocab_matches[:4]:
        art = f"{vm.article} " if vm.article else ""
        grounding_lines.append(f"- Word [{vm.level}]: {art}{vm.lemma} = {vm.meaning}")

    return KnowledgeGraphOut(
        query=clean_q,
        total_ontology_nodes=len(ONTOLOGY_NODES),
        total_ontology_edges=len(ONTOLOGY_EDGES),
        total_vocabulary_count=vocab_count,
        total_grammar_topics_count=grammar_count,
        nodes=nodes_out,
        edges=edges_out,
        vocabulary=vocab_matches,
        grounding_summary="\n".join(grounding_lines),
    )


# ---------------------------------------------------------------------------
# GraphRAG Deterministic German Tutor Engine (used when no LLM key is set)
# ---------------------------------------------------------------------------

_COMMON_ARTICLE_FIXES: list[
    tuple[
        re.Pattern[str],
        str,
        str,
        str,
        Literal["case", "gender", "preposition", "conjugation", "verb_position"],
    ]
] = [
    (
        re.compile(r"\bIch möchte ein Kaffee\b", re.IGNORECASE),
        "ein Kaffee",
        "einen Kaffee",
        "Kaffee is masculine (der Kaffee); after möchten it is the direct object (Accusative → einen Kaffee).",
        "case",
    ),
    (
        re.compile(r"\bIch habe ein Termin\b", re.IGNORECASE),
        "ein Termin",
        "einen Termin",
        "Termin is masculine (der Termin); after haben it takes Accusative → einen Termin.",
        "case",
    ),
    (
        re.compile(r"\bmit den Zug\b", re.IGNORECASE),
        "mit den Zug",
        "mit dem Zug",
        "The preposition 'mit' always governs the Dative; masculine Dative is 'dem Zug'.",
        "case",
    ),
    (
        re.compile(r"\bIch helfe dich\b", re.IGNORECASE),
        "dich",
        "dir",
        "The verb 'helfen' takes a Dative object: Ich helfe dir.",
        "case",
    ),
    (
        re.compile(r"\bIch bin ins Büro\b", re.IGNORECASE),
        "ins Büro",
        "im Büro",
        "Static location (Wo?) uses Dative (in dem → im Büro); 'ins' is only for movement (Wohin?).",
        "case",
    ),
    (
        re.compile(r"\bwarte für\b", re.IGNORECASE),
        "warte für",
        "warte auf",
        "The German prepositional verb is 'warten auf + Akkusativ' (not 'für').",
        "preposition",
    ),
    (
        re.compile(r"\bnehme in\b", re.IGNORECASE),
        "nehme in",
        "nehme an",
        "The verb 'teilnehmen' governs 'an + Dativ' (Ich nehme an dem Kurs teil).",
        "preposition",
    ),
]


def _make_local_result(task: str, output: BaseModel | None, text_out: str) -> TaskResult:
    return TaskResult(
        task=task,
        text=text_out,
        output=output,
        provider=Provider.GEMINI,
        model="deutschai-graph-rag-v1",
        prompt_id=f"{task.replace('.', '/')}:graph_rag",
        prompt_version=1,
        usage=Usage(input_tokens=0, output_tokens=0),
        estimated_cost_usd=Decimal("0"),
        latency_ms=12,
        route_index=0,
        attempts=1,
        approved_route=True,
    )


async def synthesize_tool_with_graph_rag(
    session: AsyncSession,
    tool_name: str,
    text: str,
    *,
    level: str = "A2",
    extra: dict[str, str] | None = None,
) -> TaskResult:
    """Builds a grounded, schema-valid Tutor answer directly from the German Knowledge Graph & DB."""
    graph = await retrieve_knowledge_graph(session, text, level=level)
    primary_node: OntologyNode = (
        (ONTOLOGY_BY_ID.get(graph.nodes[0].id) or ONTOLOGY_NODES[0])
        if graph.nodes
        else ONTOLOGY_NODES[0]
    )

    if tool_name == "grammar":
        rules = [
            GrammarRule(rule=r.rule, example=Example(german=r.de, translation=r.en))
            for r in primary_node.rules
        ]
        # Enrich with 1-hop related rule if available
        for n in graph.nodes[1:3]:
            if n.id in ONTOLOGY_BY_ID and len(rules) < 5:
                rel = ONTOLOGY_BY_ID[n.id]
                if rel.rules:
                    rules.append(
                        GrammarRule(
                            rule=f"Related ({rel.level} · {rel.german_term}): {rel.rules[0].rule}",
                            example=Example(german=rel.rules[0].de, translation=rel.rules[0].en),
                        )
                    )
        exercises = [
            PracticeItem(instruction=p.instruction, question=p.question, answer=p.answer)
            for p in primary_node.practice
        ] or [
            PracticeItem(
                instruction="Fill in the correct German form.",
                question="Ich habe heute ___ Termin beim Bürgeramt.",
                answer="einen",
            )
        ]
        out: BaseModel = GrammarExplanation(
            topic=primary_node.german_term,
            summary=f"{primary_node.summary} (Grounded via DeutschAI Knowledge Graph across {graph.total_grammar_topics_count} topics & {graph.total_vocabulary_count} words.)",
            rules=rules[:6],
            common_mistakes=list(primary_node.mistakes[:4]),
            exercises=exercises[:3],
        )
        return _make_local_result("tutor.explain_grammar", out, primary_node.summary)

    if tool_name == "correct":
        corrected = text.strip()
        errors: list[CorrectionError] = []
        # 1. Check high-frequency grammar patterns
        for pattern, wrong, right, exp, cat in _COMMON_ARTICLE_FIXES:
            matched = pattern.search(corrected)
            if matched is not None:
                matched_text = matched.group(0)
                replacement = matched_text.replace(wrong, right) if wrong in matched_text else right
                corrected = corrected[: matched.start()] + replacement + corrected[matched.end() :]
                errors.append(
                    CorrectionError(category=cat, wrong=wrong, right=right, explanation=exp)
                )

        # 2. Check noun gender against our 565+ word German dictionary (`der/die/das + Noun`)
        if not errors:
            for art_match in re.finditer(r"\b(der|die|das)\s+([A-ZÄÖÜ][a-zäöüß]+)\b", corrected):
                used_art, noun = art_match.group(1), art_match.group(2)
                gender_row = await session.scalar(
                    select(VocabularyItem).where(
                        VocabularyItem.status == PublicationStatus.PUBLISHED,
                        func.lower(VocabularyItem.lemma) == noun.casefold(),
                        VocabularyItem.article.is_not(None),
                    )
                )
                if gender_row and gender_row.article and gender_row.article.value != used_art:
                    wrong_span = f"{used_art} {noun}"
                    right_span = f"{gender_row.article.value} {gender_row.lemma}"
                    corrected = corrected.replace(wrong_span, right_span, 1)
                    meaning_en = gender_row.translations.get("en", "")
                    errors.append(
                        CorrectionError(
                            category="gender",
                            wrong=wrong_span,
                            right=right_span,
                            explanation=(
                                f"In our verified German dictionary, '{gender_row.lemma}' ({meaning_en}) "
                                f"takes the article '{gender_row.article.value}' ({right_span})."
                            ),
                        )
                    )
                    break

        is_correct = len(errors) == 0
        examples = [Example(german=r.de, translation=r.en) for r in primary_node.rules[:2]]
        exercises = [
            PracticeItem(instruction=p.instruction, question=p.question, answer=p.answer)
            for p in primary_node.practice[:2]
        ]
        expl = (
            "Your German sentence follows our core article and case checks cleanly. "
            f"Related focus at {level}: {primary_node.german_term} — {primary_node.summary}"
            if is_correct
            else f"Found {len(errors)} grammatical issue(s) grounded in the German Knowledge Graph ({primary_node.german_term})."
        )
        out = Correction(
            is_correct=is_correct,
            corrected=corrected,
            errors=errors,
            explanation=expl,
            examples=examples,
            exercises=exercises,
        )
        return _make_local_result("tutor.correct", out, corrected)

    if tool_name == "word":
        clean_word = re.sub(r"^(der|die|das)\s+", "", text.strip(), flags=re.IGNORECASE).strip()
        word_row = await session.scalar(
            select(VocabularyItem).where(
                VocabularyItem.status == PublicationStatus.PUBLISHED,
                or_(
                    func.lower(VocabularyItem.lemma) == clean_word.casefold(),
                    func.lower(VocabularyItem.lemma).like(f"%{clean_word.casefold()}%"),
                    func.lower(VocabularyItem.translations["en"].astext).like(
                        f"%{clean_word.casefold()}%"
                    ),
                ),
            )
        )
        if word_row is not None:
            pos_val = word_row.part_of_speech.value
            allowed_pos = {
                "noun",
                "verb",
                "adjective",
                "adverb",
                "preposition",
                "conjunction",
                "pronoun",
                "phrase",
                "other",
            }
            pos = pos_val if pos_val in allowed_pos else "other"
            art_val = word_row.article.value if word_row.article else None
            art_lit: Literal["der", "die", "das"] | None = (
                "der"
                if art_val == "der"
                else "die"
                if art_val == "die"
                else "das"
                if art_val == "das"
                else None
            )
            meaning_en = word_row.translations.get("en", "")
            ex_de = (
                word_row.example_de
                or f"Das Wort {word_row.lemma} ist auf Niveau {word_row.cefr_level.value} wichtig."
            )
            ex_en = (
                word_row.example_translations.get("en")
                or f"The word {word_row.lemma} is important at level {word_row.cefr_level.value}."
            )
            out = WordExplanation(
                recognised=True,
                suggestion=None,
                lemma=word_row.lemma,
                part_of_speech=pos,  # type: ignore[arg-type]
                article=art_lit,
                plural=word_row.plural,
                meanings=[meaning_en],
                examples=[Example(german=ex_de, translation=ex_en)],
                notes=[
                    f"CEFR level: {word_row.cefr_level.value} (verified DeutschAI curriculum entry).",
                    f"Related grammar graph concept: {primary_node.german_term}.",
                ],
            )
            return _make_local_result("tutor.explain_word", out, f"{word_row.lemma}: {meaning_en}")

        # Morphological suffix heuristic if not directly in dictionary
        suggestion = graph.vocabulary[0].lemma if graph.vocabulary else None
        out = WordExplanation(
            recognised=False,
            suggestion=suggestion,
            lemma=clean_word or text.strip(),
            part_of_speech="other",
            article=None,
            plural=None,
            meanings=[],
            examples=[],
            notes=[
                f"Not yet in the curated {graph.total_vocabulary_count}-word A1-C1 dictionary. "
                "Try checking spelling or adding an AI provider key for open-vocabulary lookups."
            ],
        )
        return _make_local_result("tutor.explain_word", out, f"{clean_word}: not in dictionary")

    if tool_name == "translate":
        if graph.vocabulary:
            best = graph.vocabulary[0]
            art = f"{best.article} " if best.article else ""
            is_en_query = _fold(best.meaning) in _fold(text) or any(
                w in _fold(best.meaning) for w in _tokens(text) if len(w) >= 3
            )
            trans = (
                f"{art}{best.lemma} — {best.example_de}"
                if is_en_query
                else f"{best.meaning} — {best.example_en}"
            )
            alts = [
                f"{(v.article + ' ') if v.article else ''}{v.lemma} ({v.meaning})"
                for v in graph.vocabulary[1:4]
            ]
            notes = [
                f"Grounded in verified {best.level} vocabulary ({art}{best.lemma}).",
                f"Grammar focus: {primary_node.german_term} — {primary_node.summary}",
            ]
        else:
            trans = primary_node.rules[0].de
            alts = [r.de for r in primary_node.rules[1:3]]
            notes = [
                f"Matched knowledge-graph concept {primary_node.german_term} ({primary_node.level}).",
                "Connect a Gemini or OpenAI API key for free-form full-paragraph translation.",
            ]
        out = Translation(translation=trans, alternatives=alts[:3], notes=notes[:4])
        return _make_local_result("tutor.translate", out, trans)

    if tool_name == "sentence":
        built: list[BuiltSentence] = []
        for v in graph.vocabulary[:3]:
            if v.example_de and v.example_en:
                art = f"{v.article} " if v.article else ""
                built.append(
                    BuiltSentence(
                        german=v.example_de,
                        translation=v.example_en,
                        note=f"Uses {art}{v.lemma} ({v.level}, {v.part_of_speech}).",
                    )
                )
        if not built:
            built = [
                BuiltSentence(
                    german=r.de,
                    translation=r.en,
                    note=f"Applies {primary_node.german_term}: {r.rule}",
                )
                for r in primary_node.rules[:3]
            ]
        out = SentenceBuilding(
            sentences=built[:3],
            explanation=f"Built from verified A1-C1 German curriculum patterns ({primary_node.german_term}).",
        )
        return _make_local_result("tutor.build_sentence", out, built[0].german)

    # Default: exercises tool (needs 3-6 ExerciseItems)
    items: list[ExerciseItem] = []
    for n in graph.nodes:
        if n.id not in ONTOLOGY_BY_ID:
            continue
        node = ONTOLOGY_BY_ID[n.id]
        for p in node.practice:
            if len(items) >= 5:
                break
            if len(p.options) >= 2 and p.answer in p.options:
                items.append(
                    ExerciseItem(
                        kind="choice",
                        instruction=p.instruction,
                        question=p.question,
                        options=list(p.options),
                        answer=p.answer,
                        explanation=node.rules[0].rule if node.rules else node.summary,
                    )
                )
            else:
                items.append(
                    ExerciseItem(
                        kind="gap_fill",
                        instruction=p.instruction,
                        question=p.question,
                        options=[],
                        answer=p.answer,
                        explanation=node.rules[0].rule if node.rules else node.summary,
                    )
                )
        if len(items) >= 5:
            break

    # Guarantee at least 3 items
    for fallback_node in ONTOLOGY_NODES:
        if len(items) >= 3:
            break
        for p in fallback_node.practice:
            if len(items) >= 3:
                break
            if len(p.options) >= 2 and p.answer in p.options:
                items.append(
                    ExerciseItem(
                        kind="choice",
                        instruction=p.instruction,
                        question=p.question,
                        options=list(p.options),
                        answer=p.answer,
                        explanation=fallback_node.summary,
                    )
                )

    out = ExerciseSet(topic=primary_node.german_term, items=items[:6])
    return _make_local_result(
        "tutor.exercises", out, f"{primary_node.german_term} ({len(items)} exercises)"
    )


async def synthesize_roleplay_reply(
    session: AsyncSession,
    scenario: Scenario,
    learner_text: str,
    level: str,
) -> tuple[str, TaskResult]:
    """Generates a contextual German role-play turn grounded in the scenario & knowledge graph."""
    graph = await retrieve_knowledge_graph(
        session, learner_text, level=level, max_nodes=4, max_vocab=4
    )
    lower = learner_text.casefold()
    if any(w in lower for w in ("danke", "tschüss", "auf wiedersehen", "ciao", "bis bald")):
        reply = (
            "Sehr gerne! Vielen Dank für das freundliche Gespräch. "
            "Haben Sie sonst noch eine Frage, oder wünschen Sie noch etwas?"
        )
    elif any(
        w in lower
        for w in ("termin", "uhr", "montag", "dienstag", "mittwoch", "donnerstag", "freitag")
    ):
        reply = (
            "Wunderbar, ich prüfe kurz unseren Kalender. "
            "Passt Ihnen zehn Uhr dreißig, und könnten Sie mir bitte noch Ihren vollständigen Namen nennen?"
        )
    elif any(
        w in lower for w in ("kaffee", "wasser", "tee", "kuchen", "bezahlen", "rechnung", "bitte")
    ):
        reply = (
            "Sehr gern, das bringe ich Ihnen sofort! "
            "Möchten Sie noch etwas zu essen dazu, oder soll ich später direkt die Rechnung bringen?"
        )
    elif scenario.phrases:
        hint = scenario.phrases[0].german
        reply = (
            f"Verstanden! In dieser Situation ({scenario.title}) hilft auch: „{hint}“. "
            "Wie möchten Sie jetzt weitermachen?"
        )
    else:
        vocab_hint = (
            graph.vocabulary[0].example_de
            if graph.vocabulary
            else "Könnten Sie das bitte etwas genauer erklären?"
        )
        reply = f"Alles klar, vielen Dank! {vocab_hint} Was ist Ihnen dabei am wichtigsten?"

    return reply, _make_local_result("tutor.converse", None, reply)
