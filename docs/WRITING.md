# Writing evaluation

Learners write a text for a task and get it scored on a rubric. The feedback includes:

- a score and a reason for every criterion;
- which content points the text covers;
- the errors;
- their text with only the errors corrected;
- a stronger version;
- exercises on what to practise next.

It was built in phase 9. The code is in `backend/src/deutschai/modules/writing/`.

**Every score is a practice score on DeutschAI's own rubric, given by AI.** The exam-style
tasks and rubrics are modelled on each exam's writing part but are not official. No examiner
has validated the scoring, so DeutschAI makes no claim about its accuracy and never presents
a score as an exam result or a prediction of one. The API and the app say so wherever a score
appears.

## Contents

- [Tasks](#tasks)
- [Rubrics](#rubrics)
- [How a text is evaluated](#how-a-text-is-evaluated)
- [What the learner gets](#what-the-learner-gets)
- [Validation](#validation)
- [Privacy and storage](#privacy-and-storage)
- [API and web app](#api-and-web-app)
- [Tests](#tests)
- [Not built yet](#not-built-yet)

## Tasks

`modules/writing/tasks.yaml` holds twelve original tasks:

| Exam style | Tasks |
| --- | --- |
| Everyday | A1: my weekend; A1: email to a language partner; A2: where I live; B1: smartphones for children (opinion) |
| Goethe-style | A1: a message to a course friend (used in the A1 practice paper); A2: declining an invitation (informal email); B1: forum opinion; B1: cancelling an appointment (formal email) |
| telc-style | A1: asking about a flat (used in the A1 practice paper); B1: asking a language school about a course (semi-formal letter, four guiding points) |
| TestDaF-style | B2: online lectures (argumentative text, about 60 minutes) |
| ÖSD-style | B1: reporting a broken heating to the property management (formal email) |

Each task has:

- the German task text;
- its content points;
- a word range and suggested minutes;
- its register;
- its rubric version.

The exam tasks follow the publicly known shape of each exam's writing part (text type, length,
content points). They are not taken from any exam. `reviewed_by` is null on every task until a
teacher or examiner has reviewed it.

**Free writing:** the learner picks a kind of text (informal or formal email, short text,
opinion text) and writes about anything. Its task description is fixed, so the learner's own
words never reach the system prompt. It uses the everyday rubric at the learner's level.

## Rubrics

Rubrics live in `modules/writing/rubrics/<id>/v<version>.yaml`. A version is never edited: a
change is a new version. Every submission stores the rubric id, version and file hash it was
scored with.

Tasks use version 2 of each rubric. Version 2 adds the **task gate** (see below); texts scored
with version 1 keep their scores.

| Rubric | Criteria (maximum points) | Basis |
| --- | --- | --- |
| `general@2` | task completion, coherence, vocabulary, grammar, sentence structure, spelling, fit for the level (4 each, 28) | DeutschAI's own, one criterion per assessment category |
| `goethe_writing@2` | task fulfilment, coherence, vocabulary, structures (4 each, 16) | criteria named like those commonly described for Goethe-Zertifikat writing; scales and descriptors are DeutschAI's own |
| `telc_writing@2` | task completion, communicative design, formal accuracy (5 each, 15) | criteria named like those commonly described for telc writing; DeutschAI's own scales |
| `testdaf_writing@2` | overall impression, handling of the task, linguistic realisation (4 each, 12) | areas named like those commonly described for TestDaF writing; gives no TestDaF level (TDN) |
| `osd_writing@2` | task fulfilment, text organisation, vocabulary, grammar (4 each, 16) | DeutschAI's own; not compared with ÖSD's published criteria |

How the rubrics are built:

- **Unvalidated.** No exam rubric has been compared with the official rating scales, and each
  one says so in its `basis`. `validated_by` is null on all of them.
- **Seven categories.** Every criterion maps to the assessment categories the brief lists:
  grammar, vocabulary, spelling, sentence structure, task completion, coherence and CEFR
  appropriateness. The catalogue refuses a rubric that leaves one out, so every evaluation can
  also be read by category.
- **Complete bands.** Every criterion has a band descriptor for each possible score. The
  catalogue refuses a rubric with a missing band.
- **The task gate** (version 2). A text scoring 0 on the rubric's task criterion, because it
  does not address the task, scores 0 in total. The other criteria are still scored and shown
  as feedback on the German itself, and the result page says why the total is 0. The prompt
  states the rule, and code applies it.

  The live sanity check found the reason. In version 1, a correct German text that ignored
  the invitation scored 11 of 16 (task fulfilment 0, vocabulary and structures full),
  almost as much as a text that did the task with errors.

## How a text is evaluated

1. **Checks before any AI call.**
   - The task must exist, and free writing needs its text type.
   - A rewrite must be for the same task.
   - A text under half the minimum length (or under 5 words) is refused as too short.
   - The scaffolding rule from the tutor applies: a text containing a graded exercise the
     learner is doing now is refused (`writing_graded_question`).
2. **The prompt (`writing/evaluate@1`).** It gets these trusted values:
   - the task, its content points, type, register and length;
   - the rubric with every band;
   - the level and the explanation language;
   - the learner's two most frequent open mistake categories, from checked exercise
     results, so the follow-up exercises are personalised.

   The learner's text is only in the user message.
3. **The model.** `gemini-3.8-flash` with low thinking, falling back to OpenAI
   `gpt-6.1-terra`. The output must match `WritingEvaluation`; if it doesn't, the gateway
   tries one repair.
4. **Rubric check, in code (`assess.check`).** Every criterion must be scored exactly once,
   within its range; unknown criteria are refused. If the answer doesn't fit the rubric, it is
   asked once more. After a second failure the request fails with
   `writing_evaluation_invalid` and nothing is stored.
5. **Totals, in code.** The total (with the task gate), the percentage and the percentage per
   assessment category are arithmetic over the checked scores. They are never the model's numbers. Word count is
   code too, and counts like a reader: "E-Mail" and "geht's" are one word each. The web app
   uses the same rule, so the counter and the server agree.

## What the learner gets

- **The score**, with the practice-score note.
- **Per criterion:** the score, the band descriptor for that score, and a reason pointing at
  the text.
- **Percentages for the seven assessment categories.**
- **The content points**, each covered or missing, with a comment.
- **Corrections:**
  - their text with only the errors corrected, marked like a teacher's pen (the tutor's word
    diff);
  - up to twenty errors with category, correction and explanation.
- **A stronger version** at the same level, for ideas.
- **Strengths and what to work on.**
- **The AI's estimate of the level the text shows**, labelled as not a certified level.
- **One to three exercises** on this text's errors, giving priority to the learner's known
  weak points.
- **"Rewrite it"**, which opens the task with their text. The new score is compared with the
  earlier one.

Explanations are in the learner's explanation language.

Writing feedback reaches the learner model (phase 8) only as an AI observation. Its error
categories are added to the "Noticed by AI feedback" box and never change mastery or scores.

## Validation

`python -m deutschai.evals.writing` has two checks.

**Agreement with examiners (`agreement`).**

- It compares AI criterion scores with scores from certified examiners in
  `evals/data/writing_ratings_v1.yaml`.
- It reports exact agreement, adjacent agreement (within one point), mean absolute error and
  quadratic weighted kappa, for each criterion.
- **The file is empty on purpose:** no examiner ratings exist. The check then reports that
  nothing can be measured. It must never be filled with AI scores or invented numbers.
- Until it has run on enough rated scripts (with consent to use the texts), no claim about
  scoring accuracy may be made.

**Plausibility and stability (`sanity`).**

- It uses four texts written by DeutschAI for one task (`writing_sanity_v1.yaml`): strong,
  adequate with errors, weak and short, and correct German that ignores the task.
- **It passes when** the totals follow the expected order (strong above adequate, adequate
  above weak, strong above off-task) and the same text scored twice differs by at most about
  10% of the maximum.
- **Passing shows** the scores are plausible and stable, **not** that they are accurate.

### Results, 4 December 2026 (Gemini `gemini-3.8-flash`, owner's key, not saved)

**Sanity check, Goethe-style A2 task, each text scored twice:**

| Text | Version 1 rubric | Version 2 rubric (task gate) |
| --- | --- | --- |
| strong | 16, 16 of 16 | 16, 16 |
| adequate (word-order errors) | 13, 14 | 14, 13 |
| weak (two points missing, many errors) | 9, 7 | 8, 7 |
| off-task (correct German, ignores the invitation) | **11, 11** | **0, 0** |

| Check | Version 1 | Version 2 |
| --- | --- | --- |
| Order (strong > adequate > weak; strong > off-task) | passed | passed, with adequate > off-task added |
| Largest difference between repeats | 2 points | 1 point |
| Off-task text ranked plausibly | no: it scored above the weak text | yes: the task gate was added |

**Live test:** passed. The evaluation fitted the rubric, found the two word-order errors and
corrected "Leider kann ich".

**In the app,** as an A2 learner with Malayalam explanations:

- The Goethe-style A2 text (31 words, three errors) scored 13 of 16 in about 20 seconds.
- Corrections were right:
  - verb second after *Leider*;
  - verb last after *weil*;
  - *Können wir uns … treffen?*
- Every point was covered; the stronger version was natural A2 German; the explanations and
  exercises were in Malayalam.
- The call cost an estimated $0.0052 (974 input and 1,203 output tokens, 8 seconds of model
  time).

**What this does not show:** that the scores are accurate. The check uses four reference
texts written by DeutschAI, scored on DeutschAI's rubric, and there are still no examiner
ratings.

## Privacy and storage

- **What is sent.** The text goes to the AI provider through the gateway, so contact and
  payment details are redacted and the learner is identified only by a pseudonym. The page
  says that the text is sent for scoring.
- **What is stored.** A submission is stored only once its evaluation passed the rubric check,
  in `writing.submissions`. It holds the text, the word count, the validated evaluation, the
  points, the rubric version and hash, the model and the prompt version.
- **Deleting.** Learners can delete a submission. A rewrite then stays and loses its link.
- **The call ledger.** `ai.calls` records the tokens and estimated cost of each evaluation
  (feature `writing.evaluate`), never the text.

## API and web app

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/writing/tasks` | `?exam=` and `?level=`; each with its rubric summary (`validated: false`) |
| GET | `/v1/writing/rubrics/{id}/{version}` | criteria, bands, the categories each assesses, the basis |
| POST | `/v1/writing/submissions` | 201; `{"task_id", "text", "text_type"?, "parent_id"?}`; takes up to a minute |
| GET | `/v1/writing/submissions` | the learner's texts, newest first |
| GET | `/v1/writing/submissions/{id}` | the full evaluation |
| DELETE | `/v1/writing/submissions/{id}` | 204 |

Errors:

| Code | Meaning |
| --- | --- |
| `writing_too_short` (422) | the text is under half the minimum length, or under 5 words |
| `writing_text_type_required` (422) | free writing without a text type |
| `writing_wrong_parent` (409) | a rewrite for a different task |
| `writing_graded_question` (409) | the text contains a graded exercise in progress |
| `writing_evaluation_invalid` (502) | the evaluation didn't fit the rubric twice |

The usual AI errors (`ai_not_configured`, `ai_rate_limited` and so on) also apply.

Web pages:

- **`/writing`:**
  - the practice-score note;
  - tasks filtered by exam style;
  - "Your own text";
  - the learner's scored texts.
- **`/writing/{task}`:**
  - the task and its content points;
  - a live word count;
  - "How this is scored", with the rubric, its basis and its bands;
  - submit, with a note that it takes up to a minute;
  - the text is kept if scoring fails.
- **`/writing/submissions/{id}`:** the result as described above, plus "Rewrite it", delete
  and the original text.
- **Navigation:** Writing is in the navigation.

## Tests

| Suite | What it covers |
| --- | --- |
| `tests/unit/test_writing.py` (17) | <ul><li>the shipped tasks and rubrics: complete, unvalidated, honest about their basis</li><li>every task rendering into the prompt, with no learner text in the system prompt</li><li>rubric rules: all categories, all bands</li><li>task rules</li><li>the free task</li><li>the rubric check: order, bands, missing, unknown, out-of-range and repeated criteria</li><li>category percentages</li><li>word count</li><li>the agreement metrics</li><li>the sanity judgement</li><li>the empty ratings file</li></ul> |
| `tests/integration/test_writing_api.py` (6) | <ul><li>with Postgres and a scripted provider: tasks and rubrics</li><li>evaluation stored, with scores computed in code and labelled, and the prompt's contents</li><li>a retry when the answer is off the rubric, then nothing stored</li><li>the checks before any AI call</li><li>rewrites, ownership and delete</li><li>free writing on the everyday rubric</li><li>the scaffolding rule</li><li>writing errors reaching the learner model only as AI observations</li></ul> |
| `tests/providers/test_live_writing.py` (1 per provider) | a real evaluation fits the rubric and finds clear word-order errors; skipped without keys; passed on Gemini |
| `apps/web/.../writing.test.tsx` (3) | the editor (task, word count, submit), free writing, and the result page (practice note, bands, content points, marked corrections, rewrite link), with axe checks |
| `packages/domain` (1) | `countWords` counts like the server |

## Not built yet

- **Validation by examiners.** No accuracy claim is possible until certified examiners rate
  scripts and the agreement check runs (needed before launch, see the roadmap).
- **Reviews.** Teacher or examiner review of the tasks and rubrics. Reviewing the exam rubrics
  against the official scales may change their criteria and scales (as a new version).
- **Timed mock exams.** Timed conditions and full mock exams come in phase 13.
- **Handwriting and speech input.** Not built.
- **Mobile screens.** Phase 14.
