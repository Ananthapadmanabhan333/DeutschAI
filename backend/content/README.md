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

Files are loaded level by level: vocabulary, then grammar, then the course. A level may use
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
```

Answers are checked exactly, after trimming spaces, and capital letters count (German nouns
are capitalised). Every question can have `explain`, shown after the learner answers, and
`points` (default 1).
