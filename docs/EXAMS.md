# Exams

Phase 13, built 4 December 2026. Learners choose the exam they are preparing for, take timed
mock exams in its format, practise any part on its own, and see where they stand per exam module,
always labelled as a practice estimate. They can request a mock oral with a human examiner and,
after the real exam, report their result so DeutschAI can check its practice scores against
reality. Staff review the practice papers, run mock orals, verify reported results and run the
calibration rule.

**DeutschAI is not affiliated with the Goethe-Institut, telc gGmbH, ÖSD or the TestDaF-Institut,
issues no certificates and makes no pass guarantees** (PRD X-NFR-14). Every exam screen and every
result says so. Exam names only describe which format a practice paper follows; their use still
needs legal review before launch (PRD EXM-NFR-04, OQ-03).

## Contents

- [What the learner can do](#what-the-learner-can-do)
- [Exam formats (blueprints)](#exam-formats-blueprints)
- [The practice papers](#the-practice-papers)
- [The listening voices](#the-listening-voices)
- [How a mock runs](#how-a-mock-runs)
- [Scoring](#scoring)
- [Readiness and the exam sprint](#readiness-and-the-exam-sprint)
- [Reported results and calibration](#reported-results-and-calibration)
- [Mock orals with a human examiner](#mock-orals-with-a-human-examiner)
- [The admin side](#the-admin-side)
- [API](#api)
- [Database](#database)
- [Tests and checks](#tests-and-checks)
- [Limits and what is not built](#limits-and-what-is-not-built)

## What the learner can do

| Feature | Where | What they get |
| --- | --- | --- |
| Exam plan | `/exams` | Choose the exam format and the date (suggested from the profile's exam and target level); for a re-sit, tick only the modules still needed |
| Readiness | `/exams` | Per module: last mock percentage, trend, a status (no mock yet, not ready, getting close, practice-ready) against the pass mark, and the three weakest parts with a link to practise each |
| Exam sprint | `/exams`, Progress, Overview | From 28 days before the exam: one timed mock a week and the weakest part; in the last 2 days: rest and light review; afterwards: a prompt to report the result (PRD EXM-FR-07) |
| Timed mock | `/exams/papers/{id}`, then `/exams/attempts/{id}` | The exam's timed parts in order, a countdown from the server's deadline, answers saved as they go, listening texts played as often as the exam allows, writing and speaking scored at the end |
| Practice | The paper page, "Practise one part" | Any single part, untimed and without play limits; after checking: right answers, explanations and transcripts |
| Result | After the last part | Points per module and part, the exam's pass rules that could be decided, and notes on what the scores mean |
| Format details | `/exams` | The timed parts, each part's task and points, the pass rules, which facts are still to be confirmed, and the official exam page |
| Mock oral | `/exams` | Request one with a human examiner, see the time and video link, then the examiner's scores and report |
| Report a result | `/exams#report` | Opt-in, with consent stated in full; can be deleted any time |

## Exam formats (blueprints)

Each exam is a versioned YAML file in `backend/src/deutschai/modules/content/exam_blueprints/<id>/v<version>.yaml`,
loaded and checked at startup (`exam_blueprints.py`). Nothing about a particular exam is coded
elsewhere: the mock runner, scoring, readiness and the admin screens read the blueprint (PRD
EXM-FR-01). A blueprint has modules, parts (task type, items, points per item, how often a
listening text plays, preparation time), the timed blocks a mock runs in, the points the
certifier reports per module, pass rules and a `verification` section.

| Blueprint | Timed parts | Pass rules | Papers |
| --- | --- | --- | --- |
| `goethe_a1@1` Goethe-Zertifikat A1: Start Deutsch 1 | Hören 20, Lesen 25, Schreiben 20, Sprechen 15 minutes | 60% of the whole exam | 1 |
| `telc_a1@1` Start Deutsch 1 / telc Deutsch A1 | Hören 20, Lesen und Schreiben together 45, Sprechen 15 minutes | 60% of the whole exam | 1 |
| `goethe_b1@1` Goethe-Zertifikat B1 | Lesen 65, Hören 40, Schreiben 60, Sprechen 15 minutes (modules can be taken separately) | 60% per module | 0 |
| `telc_b1@1` Zertifikat Deutsch / telc Deutsch B1 | Lesen and Sprachbausteine together 90, Hören 30, Schreiben 30, Sprechen 15 minutes | 60% of the written exam and 60% of the spoken exam | 0 |

**What is verified.** On 4 December 2026 the module durations, the modules and (for telc) the
number of parts per module were read on the certifiers' public exam pages, linked in each file.
Items per part, points per part, how often each listening text plays and the exact pass marks
are from general knowledge of the formats and are listed under `to_confirm` in each blueprint;
the app shows them under "How sure we are of this format". **No curriculum lead has signed off
any blueprint against the official model tests yet** (PRD EXM-FR-02). The official model tests
are free PDFs on the certifiers' sites; downloading and checking them is the next step.

A blueprint version is never edited once papers use it: a change of format is a new version.
Criteria scored across a whole module that DeutschAI can't score (pronunciation in Goethe B1
speaking) are listed in `module_criteria`, left out of the percentage, and the result says so.

## The practice papers

| Paper | Format | Content |
| --- | --- | --- |
| `goethe-a1-practice-1` "Goethe-style A1 practice paper 1" | `goethe_a1@1` | 15 listening items on 15 texts, 15 reading items, a 5-gap form, a short message, 3 speaking parts |
| `telc-a1-practice-1` "telc-style A1 practice paper 1" | `telc_a1@1` | The same structure, all different texts and topics |

Every text, script and item is original DeutschAI material; nothing is taken from official
papers. Every item has an explanation in English. **No German teacher or examiner has reviewed
them yet**, and they have not been through the plagiarism check against official materials the
PRD requires (EXM-FR-03). Locally they are published with `--publish-unreviewed`, which the review
note records. The PRD asks for at least four full mocks per exam; two exist (the owner chose two
A1 papers for this phase on 4 December 2026). Goethe B1 and telc B1 have their formats but no
papers; learners who choose them are sent to the B1 writing and speaking tasks.

The papers are files in `backend/content/exams/` (format in `backend/content/README.md`) and are
imported by `deutschai.content_import` as drafts, with one exam recording per listening text.
The writing parts use new tasks in the writing catalogue (`goethe_a1_course_message`,
`telc_a1_flat_viewing`); the speaking parts use `a1_introduce` and four new exam-style speaking
tasks whose content points are the word cards. Because those tasks live in modules above
content, the importer and the unit tests check that every task a paper names exists.

A paper can be published only when it matches its blueprint: every module and part present,
the right number of items, the right task type, listening items tied to recordings, options and
answers consistent, and every recording it plays published (PRD CMS-FR-08). Until then the admin
page lists what is missing, in words.

## The listening voices

The owner chose computer-generated voices for exam listening on 4 December 2026, labelled as
such, over waiting for human recordings. Lesson audio keeps its rule: recorded by people (PRD
CRS-NFR-02).

- Recordings now have a **purpose**: `lesson` or `exam`. A computer-generated voice blocks
  publishing only for lesson audio. Lessons and lesson questions can't use exam recordings
  (`exam_audio_in_lesson`).
- `python -m deutschai.exam_audio [--slug] [--publish-unreviewed]` voices every script line with
  its speaker's text-to-speech task (`exam.voice.f1`, `f2`, `m1`, `m2`, `announcer`: five Gemini
  TTS voices, prompt `exam/voice@1`), joins the lines with pauses into one MP3 with a timed
  segment per line, and stores it. Only recordings without a file are voiced, so it can be run
  again. Every call goes through the AI gateway and its call ledger.
- The run on 4 December 2026 (owner's key, for that run only, not saved) voiced 30 recordings
  from 53 lines: 6 minutes of audio, 53 calls, all successful, estimated cost $0.07.
- **Check:** speech recognition (faster-whisper, as in Speaking) transcribed all 30 files.
  Mean word match with the scripts 0.93. Every difference was a number written as digits by the
  recogniser ("2,80 Euro" for "zwei Euro achtzig", "0172 34568" for "null eins sieben zwei,
  drei vier fünf, sechs acht"); the words spoken matched every script.
- The paper page, the attempt and every result with listening say the voices are
  computer-generated. A person's recording can replace any file in the admin app.

## How a mock runs

Timing is server-authoritative (PRD EXM-NFR-02):

1. Starting a mock creates the attempt; nothing of a part is shown before it starts.
2. Starting a part sets its deadline on the server (start + the block's minutes). Starting it
   again changes nothing, so a reload keeps the time.
3. The page counts down to the server's deadline, corrected once for the device clock (from the
   server time sent with the attempt), so a wrong device clock doesn't change it.
4. Answers are saved about a second after each change. Saves after the deadline (plus 10 seconds
   for a save already on its way) are refused.
5. At zero the page hands the part in. If it is closed, the next request for the attempt closes
   the part with what was saved, at its deadline.
6. Parts run in the exam's order; the next starts only after the one before is handed in. One
   mock runs at a time.

**Listening play limits.** In a mock a recording's link is given only by `POST .../plays`,
which counts the play first and refuses once the blueprint's number is reached; the player has
no pause, seek or speed controls (PRD LST-FR-03, LST-FR-05). The count survives a reload. The
signed link itself stays valid for a few hours, so a determined learner could replay it outside
the app; the limit is a practice discipline, not a security control.

**Re-sit focus.** With focus modules in the plan, a mock includes only those modules' parts
(PRD EXM-FR-10). For exams taken as a whole (both A1 formats) the page says that the real exam
can't be re-sat module by module.

**Exposure.** A paper counts for readiness only the first time it is taken as a mock (PRD
EXM-NFR-03); a repeat is scored, says so, and is left out. Item statistics (difficulty,
discrimination) are not tracked yet.

## Scoring

All scoring is code, from the blueprint (`modules/exams/scoring.py`):

| Part type | How it is scored |
| --- | --- |
| Choice items (a/b/c, richtig/falsch, matching) | Right or wrong, the part's points per item |
| Form gaps | Compared with the accepted answers, ignoring capitals and extra spaces (forms are filled in by hand) |
| Writing | The text is evaluated as a normal writing submission on the task's exam-style rubric (phase 9; the full feedback is under Writing). The part gets the rubric share of its points. Below half the minimum length: 0 ("too short"). If the AI evaluation fails, the part is "not scored yet" and the learner can score it again |
| Speaking | The recording is assessed as a speaking-task attempt (phase 11). The part gets the share of the task's points the AI heard covered (covered 1, partly ½, missing 0). This is not an examiner's judgement of pronunciation, grammar or fluency, and every result says so |

Module points are raw points scaled to the points the certifier reports (for example 15 raw
points to 25). A pass rule is shown only when every module it covers was taken and fully scored.
Every result carries the practice-estimate note, the independence statement, and the notes that
apply: writing rubric unvalidated, speaking score meaning, computer voices, unscored criteria,
repeat paper.

## Readiness and the exam sprint

Readiness is computed when asked, from completed mocks that count (`ExamService.readiness`):

- **latest** and **trend**: the module percentage of the last counted mock and the change since
  the one before;
- **status**: practice-ready when the last mock is at least 10 points above the pass mark and the
  one before (if any) passed; getting close within 10 points below; otherwise not ready; "no mock
  yet" without evidence. These thresholds are DeutschAI's own and unvalidated;
- **gaps**: the three parts with the lowest average of their last five results (mocks and
  practice), below 80%, each linked to practising that part.

The learner model (`/v1/insights`) includes the exam and its module statuses, and the
recommendations include the sprint steps above. Every status is labelled "Practice estimate"
until the calibration rule is met.

## Reported results and calibration

After the exam a learner may report official results per module (passed, and optionally the
points), with the consent text shown in full (PRD EXM-FR-09, EXM-NFR-05). Results are stored in
their own table with the consent version, can be deleted by the learner, and are used only in
aggregate. Support staff verify a result when they have seen proof; nobody can verify their own.
Uploading a photo of the result is not built yet; staff ask for proof outside the app.

**Calibration rule** (PRD EXM-FR-11, `scoring.calibrate`): for each exam module, each verified
result with points is matched to the learner's last counted mock of that module before the exam
date. With at least 200 matched results and a Spearman rank correlation of 0.7 or more, the
module's readiness becomes a "readiness estimate" with a ±1.96 standard deviation band; once
calibrated it reverts to a practice estimate if the correlation falls below 0.6. The rule is
tested with synthetic data (250 pairs at three noise levels). It runs from the admin app
("Run calibration now"); a monthly schedule needs the scheduler that phase 19 or the worker setup
brings. **No module is calibrated, because there are no real results yet.**

## Mock orals with a human examiner

PRD EXM-FR-08, operations-run: the learner requests a mock oral with their available times and
time zone; an examiner (new role `examiner`, permission `exams:checkpoints`) proposes a time and a
video-call link, runs it outside the app, and enters a score for each speaking part of the
blueprint (checked against its points) and a written report. The learner sees the time and link
while it is scheduled, and the scores and report afterwards. One open request per learner.

Not built: the paid add-on (phase 17), in-app scheduling with examiner calendars and reminders
(PRD EXM-FR-14), and notifications; the learner checks the Exams page. No examiner panel exists
yet.

## The admin side

| Page | Who | What |
| --- | --- | --- |
| Exam papers (`/exams`) | content staff | Papers with what still blocks publishing; the blueprints and how many facts each still has to confirm |
| A paper (`/exams/{id}`) | content staff | Every part with its texts, recordings, items, the correct option, accepted answers and explanations; a review checklist; submit, publish and archive; a JSON editor for corrections to drafts |
| Recordings | content staff | Exam recordings marked "Exam"; their page explains that computer voices are allowed for exams only |
| Review queue | content reviewers | Exam papers waiting for review |
| Mock orals (`/mock-orals`) | examiners | Requests by status; schedule or reschedule; the report form per speaking part; cancel |
| Exam results (`/exam-results`) | support | Results waiting for verification, verify or reject with a note; the calibration table and "Run calibration now" |

Staff with only exam permissions can now sign in to the admin app; each sees only their sections.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/exams/blueprints`, `/v1/exams/blueprints/{id}` | Formats, with structure, pass rules, verification and paper counts |
| GET, PUT | `/v1/exams/plan` | The plan; GET suggests a format from the profile |
| GET | `/v1/exams/papers?blueprint=` | Published papers with this learner's mock count and practised parts |
| GET | `/v1/exams/readiness` | Readiness per module of the plan |
| GET, POST | `/v1/exams/attempts` | History; start a mock (optionally only some modules) or practise one part |
| GET | `/v1/exams/attempts/{id}` | The attempt with `server_now`, blocks, visible content and the result |
| POST | `/v1/exams/attempts/{id}/blocks/{block}/start` | Sets the deadline |
| PUT | `/v1/exams/attempts/{id}/blocks/{block}/answers` | Saves answers and texts; refused after the deadline |
| POST | `/v1/exams/attempts/{id}/plays` | Counts a play and returns the signed link |
| POST | `/v1/exams/attempts/{id}/speaking/{part}` | A recording for a speaking part (needs voice consent) |
| POST | `/v1/exams/attempts/{id}/blocks/{block}/submit` | Hands the part in and scores it |
| POST | `/v1/exams/attempts/{id}/rescore`, `/abandon` | Score writing again; end a mock early |
| GET, POST, DELETE | `/v1/exams/results`, `/v1/exams/results/consent` | Reported results and the consent text |
| GET, POST | `/v1/exams/checkpoints`, `/{id}/cancel` | Mock orals |
| GET, POST | `/v1/admin/exams/checkpoints`, `/{id}/schedule`, `/{id}/report`, `/{id}/cancel` | Examiners |
| GET, POST | `/v1/admin/exams/results`, `/{id}/verify`, `/calibration`, `/calibration/run` | Support |
| CRUD and lifecycle | `/v1/admin/content/exam-papers` | Papers, with `publish_blockers` |

Error codes include `exam_mock_in_progress`, `exam_block_order`, `exam_block_submitted`,
`exam_plays_used`, `exam_already_answered`, `exam_unknown_item`, `exam_paper_not_ready`,
`exam_audio_in_lesson`, `checkpoint_open`, `checkpoint_score_range` and `verify_own_result`.

## Database

Migration `0010_exams`:

- `content.exam_papers` (publishable, body validated by `PaperBody`) and
  `content.audio_assets.purpose` (`lesson` or `exam`, default `lesson`);
- schema `exams`: `plans`, `attempts`, `attempt_blocks` (deadline, answers, plays, part scores),
  `reported_results`, `calibrations` and `checkpoints`;
- the role `examiner`.

Every new table has deny-all RLS. Upgrade, downgrade and re-upgrade were run; `alembic check`
reports no drift.

## Tests and checks

| Suite | What it covers |
| --- | --- |
| `tests/unit/test_exams.py` (23) | The four blueprints load and say what is unverified; inconsistent blueprints refused; both papers match their blueprints, with complete scripts and explanations; blockers in words; item checks; scaling and pass rules (telc B1 written and spoken); readiness statuses and gaps; exam phases; Spearman with ties; the calibration rule on synthetic data (calibrate at 0.7 with 200, stay above 0.6, revert below) |
| `tests/integration/test_exams_api.py` (7) | Papers published only when they match (and exam audio kept out of lessons); formats, plan, suggestions, sprint recommendation and readiness in insights; a full mock on the server clock (deadline, reload, order, play limit, expiry closing a part at its deadline, writing on the rubric, speaking shares, the result and its notes, readiness, repeat papers not counted, ownership); writing scored again after a failure; practice with answers and explanations; reported results, consent, staff verification and calibration; a mock oral from request to report |
| `apps/web/src/components/__tests__/exams.test.tsx` (9) | Countdown and phase text; the readiness panel (labels, practice links, axe); the play-limited player and the practice player; a part taking answers (axe), showing answers after hand-in, asking for voice consent; the result with notes and "Score again" (axe) |

Browser check on 4 December 2026 against the local API, with the test learner:

- **Plan:** chosen with a date 21 days ahead, which showed "21 days to go: exam sprint".
- **Mock, listening:** the countdown ran from the server's deadline. A voiced dialogue played
  (13.6 s) and the counter went to "1 of 2 plays left". After a reload the answers, the play count
  and the clock were all kept.
- **Mock, reading:** the ads and web pages showed as options, with items numbered through the
  module.
- **Mock, writing:** the form was filled in; "50667 köln" was accepted and "Student" was marked
  wrong. The message couldn't be scored, because the local API has no AI key, and the result
  offered "Score again".
- **Mock, speaking:** the cards and the recorder showed (the browser pane has no microphone).
- **Result:** points per module and part were right, the whole-exam rule was withheld while a
  part was unscored, and all notes were shown.
- **Readiness:** updated to listening 33% "Not ready yet", with the weakest parts linked to
  practice.
- **Practice:** listening part 2 was untimed with normal players. Checking showed 2 of 4 right,
  with explanations and transcripts.
- **Mock oral:** requested, then scheduled in the admin app. A score above the part's maximum was
  refused. The report was saved, and the learner saw 83% with the report.
- **Reported result:** reported with consent. Verifying it from the same account was refused, as
  designed. Calibration ran for all 17 modules: 0 matched, all practice estimates.
- **Clean-up:** the test attempts, mock oral, reported result and calibration rows were deleted
  afterwards.

Found and fixed during the checks:

1. A deadline came out a few microseconds short of 20 minutes, because the service read the
   clock twice. It now uses one instant per request.
2. Four exam schema names clashed with existing ones in the OpenAPI document; the exam models are
   now prefixed.
3. A recording created without a purpose skipped the "recorded by a person" check; anything not
   marked as exam audio now gets the lesson rule.
4. Ads showed their name twice, and item numbers restarted in every part; items are now numbered
   through the module, like on a paper.
5. A wrong answer said only "The answer: b"; it now gives the option ("b) Falsch").
6. Writing task instructions showed an internal note to learners; removed.
7. The examiner's score error named the internal part key ("m1"); it now names the part
   ("Sprechen Teil 1").
8. A reported result showed the internal format id and status; it now reads "Goethe A1, Nov 28,
   2026 (waiting for our check)", and points without a maximum use the module's usual maximum.
9. `/exams` was missing from the protected routes (caught by the route test).

## Limits and what is not built

- **The formats are not signed off.** Durations and modules are checked against the certifiers'
  public pages; item counts, points, play counts and pass marks still have to be checked against
  the official model tests by a curriculum lead (EXM-FR-02).
- **Two papers, both A1, unreviewed.** The PRD's MVP needs at least four per exam for four exams,
  with two-person review and a plagiarism check; B1 papers need longer texts and recordings.
- **Computer voices** for listening, labelled; real exam audio sounds different.
- **Speaking and writing scores are AI practice scores** on unvalidated rubrics and rules; only
  the mock oral gives a human judgement.
- **No calibration yet**: every readiness figure is a practice estimate until real results exist.
- **Not built:** exam-day guide (EXM-FR-13, P1), in-app examiner scheduling and reminders
  (EXM-FR-14), the paid mock-oral add-on (phase 17), result photos, item statistics, a monthly
  calibration schedule, ÖSD and TestDaF formats, mobile screens (phase 14), and offline mocks
  (mocks need a connection, because the server keeps the time).
- **Legal review** of exam names and claims is still required before launch (EXM-NFR-04).
