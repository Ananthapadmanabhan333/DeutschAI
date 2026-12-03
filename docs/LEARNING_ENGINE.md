# Learning engine

How DeutschAI teaches: the course structure, the lesson player and quizzes, spaced repetition,
vocabulary, history, and how content gets written, reviewed and published.

## Contents

- [What a learner can do](#what-a-learner-can-do)
- [Content model](#content-model)
- [Quizzes and scoring](#quizzes-and-scoring)
- [Completing a lesson](#completing-a-lesson)
- [Spaced repetition](#spaced-repetition)
- [Vocabulary, collections and history](#vocabulary-collections-and-history)
- [API](#api)
- [Database](#database)
- [Writing and reviewing content](#writing-and-reviewing-content)
- [The A1 and A2 curriculum](#the-a1-and-a2-curriculum)
- [Tests](#tests)

## What a learner can do

| Feature | Web | Mobile |
| --- | --- | --- |
| Course catalogue by CEFR level (A1–C1 tabs) | `/courses` | Courses tab |
| Course with chapters, lessons and progress | `/courses/[id]` | `course/[id]` |
| Lesson player: text, examples, word lists, grammar notes, quiz | `/lessons/[id]` | `lesson/[id]` |
| Interactive quiz, checked per question | in the lesson and grammar pages | in the lesson |
| Grammar Academy: topics, examples, practice | `/grammar`, `/grammar/[id]` | not yet |
| Vocabulary search (German or English), level and type filters | `/vocabulary` | not yet |
| Vocabulary collections | `/vocabulary` → My collections | not yet |
| Flashcards (meaning) and the der/die/das trainer | `/review` | Review tab |
| Learning history: streak, days, recent events | `/history` | not yet |

Mobile has the core loop (course → lesson → quiz → complete → review). Grammar, vocabulary
and history are web-only for now; the API already serves them.

Every screen reads the live API. Nothing is mocked outside the automated tests.

## Content model

```
Course (CEFR level A1…C2)
└── Module ("chapter"), ordered by position
    └── Lesson, ordered by position
        ├── Content blocks: text · example · vocabulary_list · grammar_note · exercise
        └── Exercise (pass mark %)
            └── Question: single_choice · multiple_choice · gap_fill · word_order · free_text

GrammarTopic (level, explanation, examples)  ← linked from grammar_note blocks
VocabularyItem (lemma, article, plural, part of speech, translations, example)
```

Each of these has a status: **draft → (submitted) → published → archived**. Learners only ever
see published items whose parents are published too. Questions are frozen once their
exercise is published, so a learner's past attempt always matches the questions they saw.

The catalogue shows A1–C1 tabs. Levels without a published course say so plainly. C2 exists
in the data model but has no tab.

## Quizzes and scoring

1. `POST /v1/exercises/{id}/attempts` starts an attempt, or returns the unfinished one so the
   learner resumes at the first unanswered question.
2. `POST /v1/attempts/{id}/answers` checks **one** question and returns `is_correct`, the
   correct answer and the explanation. An answer can't be changed afterwards (`409
   question_already_answered`).
3. `POST /v1/attempts/{id}/submit` finalises the attempt. Unanswered questions score 0.
   `passed` is `score_percent >= pass_mark`. While a free-text answer waits for a person,
   `passed` is `null` only if full marks on it could still reach the pass mark; otherwise the
   attempt has already failed (`false`).

Scoring is done only by the server (`content/scoring.py`):

| Type | Correct when |
| --- | --- |
| single choice | the chosen option is the correct one |
| multiple choice | exactly the correct set is chosen |
| gap fill | every gap matches one of its accepted answers (trimmed, case-insensitive, Unicode-normalised) |
| word order | the token order matches an accepted order (case-insensitive) |
| free text | not auto-scored; `is_correct` is `null` |

Word-order questions never reveal the answer: the learner sees the tokens shuffled with a
seed taken from the question id, so the order is stable between visits but not the solution.

Wrong answers are recorded as mistakes with the question's mistake type (gender, case,
verb position and so on) for the Mistakes page.

## Completing a lesson

`POST /v1/lessons/{id}/complete` succeeds only when every published exercise in the lesson
has a passing attempt (or a passing-so-far attempt waiting for review). Otherwise it returns
`409 lesson_not_finished` with `remaining_exercise_ids`.

This is the only way to complete a lesson: `PUT /v1/progress/lessons/{id}` records progress
but refuses `completed`.

Completion marks the lesson done and adds review cards for its words: a **meaning** card for
every word and an **article** card for every noun. Completing again adds nothing new.

## Spaced repetition

`learning/srs.py` is a deterministic SM-2 variant. It is a pure function of the card state,
the rating and the time, so it is fully unit-tested.

| Rating | New card | Card in review |
| --- | --- | --- |
| Again | due in 10 minutes | due in 10 minutes, ease −200, repetitions reset, one lapse |
| Hard | 1 day | interval × 1.2, ease −150 |
| Good | 1 day | interval × ease |
| Easy | 4 days | interval × ease × 1.3, ease +150 |

- Ease starts at 2.5 and stays between 1.3 and 5.0.
- Intervals are whole days, at most 365. Good and Easy always move a card at least one day
  further out than its current interval.
- A card can only be answered when it is due (`409 card_not_due` otherwise), so repeated
  early answers can't push it out or inflate the day's count.
- Cards for archived words leave the queue and the counts.
- Article cards are graded by the server: the right article counts as Good, a wrong one as
  Again. Meaning cards take the learner's own rating.
- "Due today" and "reviewed today" use the learner's time zone, sent as `tz`.

## Vocabulary, collections and history

- **Search** matches the German lemma or the English translation, case-insensitively, and
  filters by level and part of speech. `%` and `_` in a search are matched literally.
- **Collections** are private, named lists of words. Names are unique per learner, ignoring
  case. "Study all" adds review cards for every word in the collection.
- **History** returns the last N days (lessons completed, quizzes submitted, cards reviewed),
  the 50 most recent events, the current day streak and all-time totals.

All of it is per learner: a learner can never read or change another learner's cards,
collections or history (each is covered by an isolation test).

## API

Learner endpoints added by the learning engine (all need a signed-in user):

| Method and path | Purpose |
| --- | --- |
| `GET /v1/lessons/{id}` | lesson with blocks, words, grammar topics, course and chapter titles, previous and next lesson |
| `GET /v1/grammar-topics/{id}` | topic with explanation, examples, practice exercises and the lessons that teach it |
| `GET /v1/vocabulary?q&level&part_of_speech` | word search (keyset-paginated) |
| `GET /v1/vocabulary/{id}` | one word |
| `POST /v1/attempts/{id}/answers` | check one question |
| `POST /v1/lessons/{id}/complete` | complete a lesson and add its review cards |
| `POST /v1/review/cards`, `GET /v1/review/cards?vocabulary_item_id=` | add cards for words; list cards for words |
| `GET /v1/review/queue?kind&limit` | cards due now, oldest first |
| `POST /v1/review/cards/{id}/answer` | `{rating}` for a meaning card, `{article}` for an article card |
| `DELETE /v1/review/cards/{id}` | stop reviewing a card |
| `GET /v1/review/stats?tz` | due now, due today, reviewed today, total cards |
| `GET/POST /v1/collections`, `GET/PATCH/DELETE /v1/collections/{id}` | collections |
| `POST /v1/collections/{id}/words`, `DELETE /v1/collections/{id}/words/{word_id}` | collection words |
| `GET /v1/history?tz&days` | learning history |

Admin endpoints (under `/v1/admin/content/{type}`) gained `POST /{id}/submit`, a review
`note` on `POST /{id}/publish`, and `awaiting_review` and `q` filters on lists.

Errors follow RFC 9457 like the rest of the API. The full schema is in the OpenAPI document
and the generated client (`packages/api-client`).

## Database

Migration `0003_learning_engine` adds four tables to the `learning` schema, all with deny-all
row-level security like every other table:

| Table | Holds |
| --- | --- |
| `review_cards` | one card per learner, word and kind; interval, ease, repetitions, lapses, due time |
| `review_logs` | every review: rating, the article given, the interval before and after |
| `vocabulary_collections` | a learner's named collections |
| `collection_items` | the words in a collection |

Composite foreign keys on `(id, user_id)` make it impossible for a log or collection item to
point at another learner's card or collection. Content tables gained `submitted_at`,
`reviewed_by` and `review_note`; grammar topics gained `examples`, and questions an
`explanation`.

## Writing and reviewing content

There are two ways content gets in, and both go through the same validation and the same
review step.

**Admin app** (`apps/admin`, port 3001), for staff with a content role:

| Role | Can |
| --- | --- |
| `content_editor` | create and edit drafts, submit them for review, delete drafts |
| `content_reviewer` | see everything, publish with a review note, archive |
| `admin` | everything |

The flow: an editor creates a course, chapters and lessons, adds blocks, creates an
exercise and its questions, then presses **Submit for review**. The item appears in the
**Review queue**, where a reviewer opens it, checks the German and the answers, and presses
**Review and publish** with a note (for example who checked the language). The note and the
reviewer are stored on the item and shown in the editor.

The API enforces the order: a draft can only be published after it has been submitted
(`409 not_submitted`), and only drafts can be edited (`409 not_draft`). That includes the
blocks of a lesson, so what learners see is exactly what the reviewer approved. To correct
published content, archive it and put a corrected item through review.

Roles are granted with `PUT /v1/admin/users/{id}/roles/{role}` by an admin. On a fresh local
database there is no admin yet; grant the first role directly in Postgres:

```sql
insert into identity.user_roles (user_id, role) values ('<supabase user id>', 'admin');
```

**Importer**, for the curriculum files in `backend/content`:

```powershell
cd backend
uv run --env-file .env python -m deutschai.content_import --check   # validate only
uv run --env-file .env python -m deutschai.content_import           # import, submit for review
uv run --env-file .env python -m deutschai.content_import --level a1
```

It loads `vocabulary-{level}.yaml`, then `grammar-{level}.yaml`, then `course-{level}.yaml`,
validates every item with the admin rules, and skips items that already exist, so it is
safe to run again. New items are **submitted for review**, not published.

For local development, `--publish-unreviewed` publishes everything at once and writes on
each item that it was published without review by a qualified German teacher. The flag needs
`DEUTSCHAI_ENVIRONMENT` set explicitly to `local` or `test` **and** a database on this machine;
otherwise the importer refuses.

## The A1 and A2 curriculum

| | A1 | A2 |
| --- | --- | --- |
| Course | *A1: German for a new start* | *A2: German for everyday life and work* |
| Chapters × lessons | 6 × 2 | 6 × 2 |
| Words | 159 | 153 (11 more reuse A1 entries) |
| Grammar topics | 13 | 12 |

In total: 2 courses, 12 chapters, 24 lessons, 49 exercises, 317 questions, 25 grammar topics,
205 content blocks and 301 words. Themes follow everyday life and work in Germany
(greetings, family, shopping, housing, daily routine, appointments, health, work, travel,
authorities) with examples that fit learners moving to Germany.

**Authorship.** Everything is original, written for DeutschAI; nothing was copied from a
textbook or exam. **It has not been reviewed by a qualified German-language teacher.** In a
local database it is published with a note saying so. Before production, a qualified
reviewer must approve each item through the review queue.

Points already flagged for that reviewer:

- A1: plural-only nouns (Eltern, Kopfschmerzen) and how their cards should work; Balkone vs
  Balkons; Euros and Kilos as plurals; a few example phrases above A1; "zwo" for two on the
  phone; *danke* and *bitte* tagged as "other".
- A2: some words that may be A1, and some above A2 (Wohnungsgeberbestätigung,
  Ausländerbehörde); Versichertenkarte vs elektronische Gesundheitskarte; word-order
  questions that accept object-first orders; "schneller wie" marked wrong (colloquial but
  non-standard); the two-week deadline for registering an address; one sentence mixing
  *wenn* and *würde*.

## Tests

| Area | Where | What it proves |
| --- | --- | --- |
| Scheduling | `backend/tests/unit/test_srs.py` | every rating on new and reviewed cards, ease limits, the 365-day cap, minimum growth |
| Scoring | `backend/tests/unit/test_content_rules.py` | each question type, normalisation, case-insensitive word order, literal `%`/`_` in search |
| Engine | `backend/tests/integration/test_learning_engine.py` | answer-by-answer quizzes, shuffled tokens, lesson detail, completion gating and cards, meaning and article reviews, stats, history, collections, isolation between learners, search, grammar pages, the review workflow |
| Review fixes | `backend/tests/integration/test_engine_hardening.py`, `tests/unit/test_word_order_shuffle.py`, `tests/unit/test_import_guard.py` | free-text answers can't rescue a failed attempt, oversized answers are refused, archived words leave the queue, forged cursors are client errors, the shuffle never shows a correct order in any case, the importer guard |
| Importer | `backend/tests/integration/test_content_import.py` | validation messages, idempotent re-runs, submit vs unreviewed publish, the environment guard |
| Shared quiz logic | `packages/domain/src/quiz.test.ts` | when an answer is complete, how answers are shown, repeated words in word order, what is sent |
| Web | `apps/web/src/components/__tests__/learning.test.tsx` | the quiz end to end with corrections and resume, keyboard reviews, the article trainer, accessibility (axe) |
| Mobile | `apps/mobile/tests/learning.test.tsx` | the quiz with corrections and resume, meaning and article reviews, the empty state |
| Admin | `apps/admin/src/components/question-form.test.ts` | the answer keys the question form builds |
