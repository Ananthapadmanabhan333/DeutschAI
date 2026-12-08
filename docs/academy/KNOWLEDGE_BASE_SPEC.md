# DeutschAI Knowledge Base Specification (`KNOWLEDGE_BASE_SPEC.md`)

## 1. Deep Grammar Topic Schema (All 12 Required Fields)

Every canonical grammar topic in `academy-curriculum.ts` (and backend `content/models.py`) enforces:
1. `explanation` (clear linguistic explanation)
2. `englishTranslation` (concise English title/gloss)
3. `examplesDe` (authentic German sentences)
4. `examplesEn` (paired English translations)
5. `sentenceStructure` (explicit slot formula, e.g., `[Vorfeld] + [Modal V2] + [Mittelfeld] + [Infinitiv End]`)
6. `rules` (ordered pedagogical rules)
7. `exceptions` (explicit exceptions & edge cases)
8. `commonMistakes` (typical learner traps with wrong → right contrast)
9. `exercises` (interactive multiple-choice / fill-in-the-blank questions with verified `answer`)
10. `answerExplanations` (grammar reason shown immediately upon answering)
11. `relatedTopicIds` (cross-linked prerequisite / next-step grammar IDs)
12. `realWorldUsage` (concrete German life/work/exam situation + linked DeutschAI World 3D scene)

## 2. Structured Vocabulary & Noun Schema

Every vocabulary entry stores: `id`, `german`, `english`, `article` (`der`/`die`/`das` required for nouns), `plural` (required for nouns), `genitive`, `partOfSpeech`, `cefrLevel` (`A1`–`C2`), `collectionId` (mapped to the 44 canonical collections), `pronunciation` (IPA), `exampleDe`, `exampleEn`, `synonyms`, `antonyms`, `relatedExpressions`, `frequencyBand`, `provenance` (`reviewed_curriculum` | `ai_practice`), and optional `worldObjectKey` linking directly to a 3D prop in DeutschAI World.

## 3. Verb Conjugation Schema

Reuses and extends `german-reference.ts` (`GERMAN_VERBS`): infinitive, English meaning, Präsens conjugation, Präteritum, Perfekt, auxiliary (`haben`/`sein`), past participle, regularity/separability/reflexive class, required case, preposition, example sentence, and CEFR level.
