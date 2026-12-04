# DeutschAI curriculum files

The A1 and A2 courses, the Grammar Academy and the vocabulary are written here as YAML and
loaded with the importer:

```powershell
uv run --env-file .env python -m deutschai.content_import
```

Every item is validated by the same rules as the admin API. New items are created as drafts
and **submitted for review**; nothing is published until a reviewer with the
`content:publish` permission approves it in the admin app. Items that already exist (same
slug, word, or position) are skipped, so the importer can be run again safely.

For local development only, `--publish-unreviewed` publishes everything at once and records
on each item that it was published **without review by a qualified German teacher**. The
importer refuses this flag outside the `local` and `test` environments.

## Authorship and review

All text, sentences and exercises in these files are original, written for DeutschAI. No
textbook, exam paper or other copyrighted material was copied. The content has **not yet
been reviewed by a qualified German-language teacher**; that review is the approval step in
the admin app and must happen before anything is published in production.

## Files

| File | Contents |
| --- | --- |
| `vocabulary-a1.yaml`, `vocabulary-a2.yaml` | the words, one per line |
| `grammar-a1.yaml`, `grammar-a2.yaml` | Grammar Academy topics, each with an explanation, examples and a practice drill |
| `course-a1.yaml`, `course-a2.yaml` | courses, chapters, lessons and their exercises |
| `listening-a1.yaml`, `listening-a2.yaml` | recordings, dialogue scripts and the listening course ([below](#listening)) |
| `exams/*.yaml` | exam practice papers, one file each ([below](#exam-papers)) |

Files are loaded level by level: vocabulary, then grammar, then the course, then listening, then exam papers (by the level in the file name). A level may use
its own and lower levels' words and topics. To validate without saving anything:

```powershell
uv run --env-file .env python -m deutschai.content_import --check --level a1
```

## Vocabulary

```yaml
level: A1
words:
  - "Haus | das | Häuser | noun | house | Unser Haus ist klein. | Our house is small."
  - "wohnen | - | - | verb | to live (somewhere) | Ich wohne in Kochi. | I live in Kochi."
```

Fields, separated by ` | `: lemma, article (`der`, `die`, `das` or `-`), plural (or `-`),
part of speech (`noun`, `verb`, `adjective`, `adverb`, `pronoun`, `preposition`,
`conjunction`, `article`, `numeral`, `phrase`, `other`), English meaning, German example
sentence, English translation of the example. Only nouns have an article. Lessons refer to a
word by its lemma; if two words share a lemma, write `lemma (part of speech)`.

## Grammar topics

```yaml
topics:
  - slug: verb-sein
    title: "The verb sein (to be)"
    level: A1
    summary: "One sentence on what the topic is."
    explanation: |
      Paragraphs in plain English, separated by blank lines.

      German words and sentences can appear inline.
    examples:
      - de: "Ich bin Anju."
        en: "I am Anju."
        note: "Optional short note."
    practice:
      title: "Practice: sein"
      questions: [...]   # see Questions
```

## Courses

```yaml
slug: a1-deutsch-fuer-den-start
title: "A1: German for a new start"
level: A1
description: "..."
chapters:
  - title: "Hallo!"
    description: "..."
    lessons:
      - title: "Saying hello and introducing yourself"
        objective: "I can greet people and say my name and where I come from."
        minutes: 15
        grammar: [verb-sein]          # topics this lesson teaches (optional)
        blocks:
          - text: |
              Explanation for the learner, in English, with German examples inline.
          - example: { de: "Guten Morgen!", en: "Good morning!", note: "Optional" }
          - words: [Hallo, Name, kommen]
          - grammar: verb-sein         # shows the topic's summary and a link to it
        exercise:
          title: "Check: introductions"
          instructions: "Choose or write the right answer."
          skill: grammar               # grammar (default), vocabulary or reading
          pass_mark: 70
          questions: [...]
```

The exercise is added to the end of the lesson automatically. A learner completes a lesson
by passing its exercise.

## Questions

```yaml
- choice: "Wie ___ du?"                 # one correct option
  options: ["heiße", "heißt", "heißen"]
  answer: "heißt"
  category: conjugation                # optional: gender, case, adjective_ending,
                                       # verb_position, conjugation, preposition,
                                       # spelling, vocabulary, other
  explain: "With du, the verb ends in -st: du heißt."
- multi: "Which words are greetings?"  # several correct options
  options: ["Hallo", "Tschüss", "Guten Tag", "Danke"]
  answers: ["Hallo", "Guten Tag"]
- gap: "Complete the sentence."
  text: "Ich ___ aus Indien."          # ___ marks each gap
  answers: ["komme"]                   # one entry per gap; an entry may list alternatives:
                                       # [["Komme", "komme"]]
- order: "Put the words in order."
  words: "Ich wohne in Kochi"          # the correct order; tokens are split on spaces
  also: ["In Kochi wohne ich"]         # other correct orders (optional)
- article: "Tisch"                     # a noun from the vocabulary: der, die or das?
- dictation: "Write what you hear."    # type what you hear; needs audio
  audio: tatoeba-41533                 # a recording key from the listening file
  answers: ["Wo kann ich parken?"]     # every accepted spelling
```

Any question can play a recording with `audio: <key>` (choice and gap questions in listening
lessons do). Dictation ignores punctuation and spacing; spelling and capitals count.

Answers are checked exactly, after trimming spaces, and capital letters count (German nouns
are capitalised). Every question can have `explain`, shown after the learner answers, and
`points` (default 1).

## Listening

The listening files hold three parts (full description in `docs/LISTENING.md`):

```yaml
level: A1

recordings:                            # published audio, recorded by people
  - key: tatoeba-41533                 # referenced by blocks and questions
    title: "Wo kann ich parken?"
    file: tatoeba/41533.mp3            # under backend/.cache/speech/; downloaded from
    source: https://tatoeba.org/audio/download/41533  # source if missing (Tatoeba only)
    licence: cc_by_4                   # cc_by_4, cc_by_sa_4, cc0, public_domain, owned
    licence_url: https://creativecommons.org/licenses/by/4.0/
    attribution: "Recording by … on Tatoeba (tatoeba.org), CC BY 4.0. …"
    speakers: ["…, Tatoeba contributor (…)"]
    transcript: "Wo kann ich parken?"  # imported as one timed segment over the whole file

scripts:                               # original dialogues waiting for a human recording
  - key: script-a1-cafe
    title: "Im Café: bestellen und bezahlen"
    speakers: ["Kellnerin (waitress)", "Gast (guest)"]
    transcript: |
      Kellnerin: Guten Tag! Was möchten Sie trinken?
    notes: "Script for a recording: …"

course:                                # the same format as course-*.yaml, plus
  ...                                  #   blocks: - audio: <key>
                                       #   exercise: skill: listening
```

Recordings are stored by checksum, so importing again reuses them. Scripts, and every lesson
or exercise that uses one, stay drafts with a review note saying they wait for their
recording; the import reports them as waiting rather than failing. Once a person has recorded
a script, upload it on the script's page in the admin app.

Only a recording you may use belongs here: one recorded for DeutschAI with the speaker's
release (`owned`), or one under an open licence that allows commercial use, credited exactly
as the licence asks.

## Exam papers

Each file in `exams/` is one original practice paper in an exam's format (full description in
`docs/EXAMS.md`). The paper must match its blueprint (`goethe_a1@1` and so on); the import
stops with the list of differences if it doesn't.

```yaml
slug: goethe-a1-practice-1
title: "Goethe-style A1 practice paper 1"
blueprint: goethe_a1@1
level: A1
modules:
  - key: hoeren                        # module and part keys as in the blueprint
    parts:
      - key: h1
        instructions: "Sie hören kurze Gespräche. …"   # German, as on the paper
        instructions_en: "Short conversations, each played twice. Choose a, b or c."
        audio:                         # listening texts: one exam recording each
          - id: g1_h1_1
            script:                    # voices: f1, f2 (women), m1, m2 (men), announcer
              - [m1, "Entschuldigung, was kostet ein Kaffee?"]
              - [f1, "Ein Kaffee kostet zwei Euro achtzig."]
        items:
          - id: g1_1                   # unique in the paper
            audio: g1_h1_1             # listening items name their recording
            prompt: "Wie viel kostet der Kaffee?"
            options: ["2,80 €", "3,00 €", "3,80 €"]   # ids a, b, c in order
            correct: a
            explanation: "He orders the coffee without milk …"   # English, shown after checking
  - key: lesen
    parts:
      - key: l1
        texts: [{id: g1_l1_a, title: "E-Mail", body: "Liebe Maria, …"}]
        items:
          - {id: g1_16, text: g1_l1_a, prompt: "Olga wohnt in Köln.", truth: richtig, explanation: "…"}
      - key: l2
        items:
          - id: g1_21
            prompt: "Sie möchten am Sonntag schwimmen gehen."
            options:                   # an option with a body is a whole ad or web page
              - {text: "Hallenbad Mitte", body: "Hallenbad Mitte\nMontag bis Freitag …"}
              - {text: "Freibad am See", body: "Freibad am See\nTäglich geöffnet …"}
            correct: b
  - key: schreiben
    parts:
      - key: s1                        # form gaps: accepted answers, capitals ignored
        items: [{id: g1_31, text: g1_s1_form, prompt: "Familienname", accepted: ["Chen"]}]
      - key: s2
        writing_task: goethe_a1_course_message   # a task in the writing catalogue
  - key: sprechen
    parts:
      - {key: m1, instructions: "…", instructions_en: "…", speaking_task: a1_introduce}
```

Importing creates the paper as a draft and one exam recording per listening text, without a
file. Voice them with `uv run --env-file .env python -m deutschai.exam_audio` (Gemini TTS, an AI
provider key, run per paper with `--slug`); the recordings are marked as computer-generated and
learners are told. A person's recording can replace any of them in the admin app. The paper can be
published once its recordings are.
