# Phase progress

Where each phase of the [development roadmap](DEVELOPMENT_ROADMAP.md) stands, with the evidence.
"Done" means built, run and tested, not just written. Last updated 6 December 2026.

| # | Phase | Status | Evidence |
| --- | --- | --- | --- |
| 0 | Research, PRD, validation plan | Done (documents) | `docs/BUSINESS_MARKET_RESEARCH.md`, `PRODUCT_REQUIREMENTS.md`, `VALIDATION_STRATEGY.md`. Interviews are planned, not held. |
| 1 | Architecture | Done (documents) | `SYSTEM_ARCHITECTURE.md`, `TECH_STACK.md`, `ARCHITECTURE_DECISIONS.md` |
| 2 | Foundation | Done | commit `78939cd`; Docker stack and CI config |
| 3 | Core backend and database | Done (commit `4b7b561`) | 24 tables, `/v1` API, isolation tests |
| 4 | Design systems, auth, onboarding, dashboards | Done (commit `4b7b561`) | web and mobile apps on real Supabase auth |
| 5 | Core learning engine, A1–A2 curriculum | **Done (commit `4b7b561`); curriculum awaits teacher review** | see below |
| 6 | AI service layer | **Done; Gemini verified live, OpenAI not yet** | see below |
| 7 | AI tutor | **Done; verified live on Gemini; teacher review and OpenAI pending** | see below |
| 8 | Learner intelligence | **Done; the experiment awaits real learners** | see below |
| 9 | Writing evaluation and exam rubrics | **Done; verified live on Gemini; no examiner validation** | see below |
| 10 | AI benchmark and evaluation framework | **Done; run live on Gemini; suites await teacher review, no route approved** | see below |
| 11 | Speaking and pronunciation | **Done; verified with native and generated German audio; no learner voices or fairness check yet** | see below |
| 12 | Listening and immersion, audio content workflow | **Done; A1–A2 with native recordings; two dialogues await a human recording; no teacher review** | see below |
| 13 | Exam preparation environment | **Done; four formats, two A1 papers; formats not signed off, papers not reviewed, no calibration data** | see below |
| 14 | Android and iOS completion, offline lessons | **Built; Android dev build runs on the emulator (startup only, feature checks on the device not done); iOS not built; push delivery off** | see below |
| 15 | Gamification and full UX audit | **Done (P0 features) on web and Android; ethical-design checklist awaits product and design sign-off; English copy only** | see below |
| 16 | Administration and operations dashboard | **Done (operations core); MFA built and tested but not yet enrolled end to end; email search needs the Supabase service key** | see below |
| 17 | Monetisation | **Done with a sandbox gateway; Razorpay and RevenueCat adapters tested with signed samples, not live; prices unapproved; limits built but switched off** | see below |
| 18 | Business intelligence and product analytics | **Done (P0); dashboards verified on local data only (too few learners to show figures); consent wording awaits legal review** | see below |
| 19 | Production-readiness audit | **Done (internal ASVS L2 review, fixes, scanners in CI, load script, QA plan); external penetration test and staging measurements pending** | see below |
| 20 | Commercial launch preparation | **Built: closed-beta tools, scheduler, error reporting (off until a DSN is set), draft legal pages, Terraform and deploy pipeline (validated, never applied); no launch gate met yet** | see below |
| after 20 | Account deletion and source maps | **Built: in-app and support account deletion (with the sign-in user); web and admin source-map upload (not yet run against Sentry); Android source maps not done** | see below |
| UI 1 | UI redesign: tokens, fonts, app shell, search, components | **Done on web (tokens and fonts also in admin); pages keep their layouts until their phase** | see below |
| UI 2 | UI redesign: landing, sign-in and sign-up, onboarding | **Done (with photos); placement test needs backend work** | see below |
| UI 3 | UI redesign: dashboard, course catalogue and page, lesson workspace | **Done; checked with sample data, not yet against the live API** | see below |
| UI 4 | UI redesign: Grammar Academy, Vocabulary Studio, flashcards | **Done; checked with sample data, not yet against the live API** | see below |
| UI 5 | UI redesign: AI Tutor, Speaking Lab, Listening Lab, Writing Studio | **Done; checked with sample data, not yet against the live API** | see below |
| UI 6 | UI redesign: Examination Centre, progress analytics, achievements | **Done; checked with sample data, not yet against the live API** | see below |
| UI 7 | UI redesign: plans and billing, settings, the admin app | **Done; checked with sample data, not yet against the live API** | see below |
| UI 8 | UI redesign: mobile app | **Done, with Playfair Display and Inter; signed-in screens not seen on screen** | see below |
| UI 9 | UI redesign: integration, accessibility and QA | **Done; the live-API check waits for the local stack** | see below |
| Anim 1 | 3D, animation and gamification: audit, skills, dependencies | **Done** | see below |
| Anim 2 | Animation architecture and reusable components | **Done; 3D checked in the browser, not yet on a phone** | see below |
| Anim 3 | 3D landing page | **Done; checked in the browser at desktop and phone sizes, not yet on a phone** | see below |
| Anim 4 | Dashboard motion and interactions | **Done; checked in the browser with sample data, not against the live API** | see below |
| Anim 5 | 3D learning world and CEFR progression | **Done; checked in the browser with sample data, not against the live API** | see below |
| Anim 6 | XP, levels, quests and leaderboard screens | **Done; checked in the browser with sample data, not against the live API** | see below |
| Anim 7 | Interactive vocabulary rooms (kitchen, restaurant, city) | **Done; checked in the browser with sample data, not against the live API; no audio (the API has none)** | see below |
| Anim 8 | AI tutor, speaking and listening animation, exam countdown and results | **Done; checked in the browser with sample data, a stand-in microphone and a throttled background pane, not against the live API** | see below |
| Anim 9 | Mobile interactions: haptics, flashcard swipe, 2D learning map | **Done; tested in Jest and checked in Expo web with sample data; not run on a phone (no frame rates or haptics measured), no 3D** | see below |
| Anim 10 | Backend gamification: XP ledger, levels, quests, opt-in leaderboard, rewards (done before stage 6) | **Done; unit-tested, the integration tests wait for a running database** | see below |
| Anim 11 | Testing, optimisation and final polish | **Done; browser checks run on a dev server with a fixture API; not on a phone or against the live API** | see below |
| 3D v2 | Full-platform 3D upgrade, zero-image dioramas, interactive 3D World hotspots, Grammar Satzklammer lab, Writing focus mode, 3D room pronunciation, and 100% Free Open Access (web & mobile) | **Done; verified via typecheck, ESLint, Vitest, Jest, production build, and bundle budgets** | see `docs/animation/TECHNOLOGY_AUDIT.md`, `docs/gamification/GAMIFICATION_SPEC.md` |
| 3D v3 (Phases 5–10) | 5 Playable 3D Simulator Worlds (`/world/cafe`, `/world/station`, `/world/supermarket`, `/world/university`, `/world/office`) with animated 6-state `TutorCharacter3D`, interactive props (sliding train doors, steaming espresso), live SSE AI Tutor Role-Play integration, expanded Web Audio cues, and complete 3D/Motion/AI/QA documentation suite | **Done; verified via Vitest, TypeScript, ESLint, Next.js production build, bundle budgets, and live Vercel deploy** | see `docs/3d/3D_ARCHITECTURE.md`, `docs/ai/CONVERSATIONAL_SIMULATION.md`, `docs/QA/TEST_REPORT.md` |

Phases 3–5 are committed as `4b7b561` on `feature/core-platform-learning-engine`; phase 6 is on
`feature/ai-service-layer`, branched from it, phase 7 on `feature/ai-tutor`, branched from
phase 6, phase 8 on `feature/learner-intelligence`, branched from phase 7, phase 9 on
`feature/writing-evaluation`, branched from phase 8, phase 10 on `feature/ai-benchmark`,
branched from phase 9, phase 11 on `feature/speaking`, branched from phase 10, phase 12 on
`feature/listening`, branched from phase 11, phase 13 on `feature/exams`, branched from
phase 12, phase 14 on `feature/mobile`, branched from phase 13, phase 15 on
`feature/gamification`, branched from phase 14, phase 16 on `feature/operations`, branched
from phase 15, phase 17 on `feature/billing`, phase 18 on `feature/analytics` and phase 19 on
`feature/readiness` and phase 20 on `feature/launch`, each branched from the one before. `main` still holds only the foundation
(`78939cd`).

## Phase 5: core learning engine

### What was built

- **Backend.** CEFR course structure; lesson detail with blocks, words and grammar; quizzes
  answered and checked one question at a time; server-side scoring for five question types;
  lesson completion gated on passing every exercise; spaced repetition (SM-2 variant) with
  meaning and der/die/das cards; vocabulary search in German and English; collections;
  learning history with streaks; grammar topic pages; a submit → review → publish workflow
  with review notes; a YAML curriculum importer.
- **Curriculum.** Original A1 and A2 content: 2 courses, 24 lessons, 49 exercises,
  317 questions, 25 grammar topics, 301 words. **Not reviewed by a qualified German teacher.**
- **Web.** Course catalogue, course pages, lesson player, quizzes, completion, Grammar Academy,
  vocabulary search and collections, flashcard and article reviews, history, dashboard
  reviews card.
- **Mobile.** Course pages, lesson player, quizzes, completion, and a Review tab with meaning
  and article cards.
- **Admin.** Review queue; editors for courses, chapters, lessons, blocks, exercises, every
  question type, grammar topics and vocabulary; submit, publish with a note, archive.
- **Shared.** Quiz answer logic in `@deutschai/domain`, used by web and mobile.

Details: [LEARNING_ENGINE.md](LEARNING_ENGINE.md).

### Database changes

Migration `0003_learning_engine`: `learning.review_cards`, `learning.review_logs`,
`learning.vocabulary_collections`, `learning.collection_items` (deny-all RLS, owner-checked
composite keys), plus review fields on content tables, grammar examples and question
explanations. `alembic check` reports no drift.

Integrity checks on the local database all returned 0: published lessons in unpublished
chapters, published exercises without questions, cards for unpublished words, article cards
for words without an article, review logs owned by another learner's card, published items
without a review note, and tables without row-level security.

### Review findings and fixes

An independent review of the backend found 13 issues. All were checked against the code. The
first 12 were confirmed and fixed, each with a regression test; number 13 is open.

| # | Severity | Problem | Fix |
| --- | --- | --- | --- |
| 1 | High | `PUT /v1/progress/lessons/{id}` could mark a lesson completed without passing it | the endpoint now refuses `completed`; only `POST /lessons/{id}/complete` completes |
| 2 | Medium | a pending free-text answer counted as passing even when the rest failed | the result stays open only if full marks on the pending answers could reach the pass mark |
| 3 | Medium | the word-order shuffle compared case-sensitively and could show a correct order | compared ignoring case, like the scorer; fallback checked too |
| 4 | Medium | very long answers caused a 500 | answer items are capped at 200 characters; stored mistake text is clipped |
| 5 | Medium | cards for archived words could fill the review queue's limit and block it | filtered in SQL before the limit; counts exclude them |
| 6 | Medium | published content (and lesson blocks) could be edited without review | only drafts can change (`409 not_draft`); the admin editor is read-only for non-drafts |
| 7 | Low–medium | a draft could be published without being submitted | publishing needs submission (`409 not_submitted`); the button appears only then |
| 8 | Medium | the importer's "local only" guard passed when the environment variable was missing | needs an explicit local/test environment **and** a local database host |
| 9 | Low | the streak was capped at the history window (30 days) | computed from all active days |
| 10 | Low | two simultaneous "start attempt" calls could return a generic 409 | the second resumes the first attempt |
| 11 | Low | a forged pagination cursor caused a 500 | cursor values are type-checked (400) |
| 12 | Low | cards could be answered before they were due | refused with `409 card_not_due` |
| 13 | Low (performance) | N+1 queries in the attempts list, the admin lesson list and history | **open**, see known issues |

The browser walkthrough also found and fixed: the navigation reading the URL outside a
Suspense boundary on dynamic routes, nested text sizing on mobile, ambiguous button names in
the admin editor (two "Submit for review" buttons), checkboxes used for single-choice answers,
identical labels on the per-chapter "new lesson" inputs, and a review stat that counted cards
as "words".

### Tests run (4 December 2026, all on this machine)

| Suite | Result |
| --- | --- |
| Backend lint: Ruff, Ruff format, mypy strict (59 files) | clean |
| Backend unit tests | 145 passed |
| Backend integration tests (real Postgres and Redis) | 74 passed |
| Alembic model/migration drift check | no drift |
| Prettier, ESLint, TypeScript across the monorepo | clean |
| `@deutschai/domain` | 45 passed |
| `@deutschai/design-tokens` | 43 passed |
| `@deutschai/web` (includes axe accessibility checks) | 35 passed |
| `@deutschai/mobile` (Jest) | 27 passed |
| `@deutschai/admin` | 12 passed |
| `@deutschai/api-client` | 9 passed |
| `@deutschai/logger` | 6 passed |
| Production builds: web and admin (Next.js 16) | succeeded |
| Android bundle export (Hermes, 4,197 modules, 8.4 MB) | succeeded |
| API probe: all 120 routes without a token | 118 return 401; only `/health/live` and `/health/ready` are open |

Manual end-to-end runs in a browser against the real API and database:

- **Web learner.** Catalogue → A1 course → lesson → 8-question quiz (one answer deliberately
  wrong) → 88 %, passed → completing the lesson before passing was refused, after passing it
  added 15 cards → meaning and article reviews by keyboard → collection created from a search →
  "Study all" → history showed the lesson, quiz and reviews → grammar topic with practice.
- **Mobile (Expo web at phone size).** Course → lesson → quiz with all five input types → 100 %
  → completion → Review tab with a meaning card and an article card.
- **Admin.** Learner without a staff role sees "no content access" → roles granted → new
  lesson, text block, exercise and question created → submitted → review queue → published with
  a note → the learner saw it → archived again.

### Known issues and limits

- **The curriculum has not been reviewed by a qualified German teacher.** In the local
  database it is published with a note saying so. The reviewer's list of specific doubts is in
  [LEARNING_ENGINE.md](LEARNING_ENGINE.md#the-a1-and-a2-curriculum).
- **Free-text questions can't be graded yet.** Editors can create them (the curriculum has
  none), but nobody can grade the answers until the writing-evaluation phase (9) adds teacher
  or AI grading.
- **Mobile was tested on Expo web and by Jest, not on an Android device or emulator, and not on
  iOS.** iOS needs a Mac or EAS Build (phase 14).
- **Mobile has no grammar, vocabulary or history screens yet.** The API serves them; phase 14
  adds them.
- **Performance (finding 13).** The attempts list and the admin lesson list issue several
  queries per row, and history loads every submission in the window to count them. Fine at
  current scale; to fix before load testing (phase 19).
- **Published content can't be corrected in place.** By design for now: archive and publish a
  corrected copy. A revision workflow belongs to the admin phase (16).
- **On web, pressing Enter on a radio answer doesn't submit the quiz**; Check must be pressed.
- **The local database has one archived test lesson** ("At the pharmacy"), left over from the
  admin walkthrough, and the local test learner account holds editor and reviewer roles.

### Outstanding dependencies

- A qualified German-language reviewer for the A1–A2 curriculum.
- Android device or emulator testing; a Mac or EAS Build for iOS.

## Phase 6: AI service layer

Details: [AI_GATEWAY.md](AI_GATEWAY.md). Built to ADR-009, now marked accepted.

### What was built

- **`deutschai.modules.ai`**, the only place that may call a provider. It contains:
  - Gemini (`google-genai`) and OpenAI (`openai`) adapters behind one `TextModel` interface,
    with normalised errors;
  - versioned prompt files with a registry and validation;
  - closed Pydantic output models;
  - a task router configured in YAML.
- **Gateway behaviour:**
  - structured output with one repair attempt;
  - retries with backoff and `Retry-After`;
  - per-call timeouts with a backstop;
  - circuit breakers (Redis);
  - fallback to the next route (only before the first text, when streaming);
  - learner rate limits, learner and global daily spend limits;
  - production refuses routes no evaluation has approved.
- **Cost:** a dated price table read from the providers' official pages on 4 December 2026,
  including Gemini 3.8 Flash's announced 1 January 2027 rise. Costs are labelled as estimates.
- **Privacy:**
  - emails, phones, IBANs and card numbers are redacted before sending;
  - likely prompt injection is flagged;
  - providers see per-provider HMAC pseudonyms, never the user ID (the key is required in
    staging and production);
  - OpenAI calls use `store: false`;
  - learner text is never allowed in system prompts.
- **Logging:** the `ai.calls` ledger (metadata only, never text) and one structured log line per
  attempt.
- **Admin:** `GET /v1/admin/ai/usage` (admin and finance), `GET /v1/admin/ai/tasks` and
  `POST /v1/admin/ai/check` (admin), new permissions `ai:read_usage` and `ai:manage`, and a
  command-line check.
- **Keys on the server only:** a test scans client sources, env files and built bundles. It was
  proven to catch a planted key and a public AI env variable.

### Database changes

Migration `0004_ai_gateway`: schema `ai`, table `ai.calls` with checks, three indexes and
deny-all RLS. Upgrade, downgrade and re-upgrade were run; `alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (77 files) | clean |
| Backend unit tests (72 new for AI: configuration, privacy, both adapters with recorded HTTP, gateway behaviour, key exposure) | 217 passed |
| Backend integration tests (3 new for AI: admin permissions, a check through the API into the Postgres ledger, Redis limits and breakers) | 77 passed |
| Migration drift | none |
| TypeScript: format, lint, typecheck; 177 tests | all passed |
| Production builds, web and admin | succeeded |
| **Live provider tests, Gemini** (`pnpm backend:test:providers`, run with the owner's key for this run only, not saved) | **6 passed**: structured answers for Haus, Zeitung and Tisch validated and correct; streaming; unknown-model and wrong-key errors mapped. 7.7 s |
| Live route check (`python -m deutschai.modules.ai.check`) | `gemini-3.5-flash-lite`: `das` / `house`, 84 input and 19 output tokens, 978 ms, estimated $0.000073 |
| **Live provider tests, OpenAI** | **not run: no OpenAI key. 5 tests skipped, not faked.** |
| API container rebuilt with the new SDKs | healthy; the new routes are served |

The unit tests found and fixed two redaction bugs before anything shipped: dates were taken for
phone numbers, and the card pattern swallowed the following space.

### Known issues and limits

- **The OpenAI adapter has never called the real API.** The Gemini adapter is verified live
  (4 December 2026, `gemini-3.5-flash-lite`); the OpenAI adapter only against recorded
  responses. The OpenAI model IDs and Chat Completions parameters for the new GPT-6 models are
  unverified until an OpenAI key is available, so fallback to OpenAI is untested end to end.
- `gemini-3.8-flash` is priced in the catalogue but no task routes to it yet, so it has not
  been called live.
- No route is approved by an evaluation, so production would refuse every AI call until phase 10.
- No response cache, moderation, tracing backend or plan allowances yet (see AI_GATEWAY.md).
- Spend limits use estimated cost; provider invoices are not reconciled.

### Next recommended task

Phase 7 (below). When an OpenAI key is available, add `DEUTSCHAI_OPENAI_API_KEY` to
`backend/.env` and run `pnpm backend:test:providers` to verify the second adapter.

## Phase 7: AI tutor

Full description: [TUTOR.md](TUTOR.md).

### What was built

- **Tutor tasks.** Each task has a versioned prompt and a closed output model:
  - sentence correction in the structured feedback format: original, corrected, error
    category, explanation, examples, practice;
  - grammar explanations;
  - translation in both directions;
  - word explanations;
  - sentence construction;
  - ungraded practice sets;
  - a streamed role-play turn.
- **Conversation practice.** Ten scenario briefs, one per conversation mode the product brief
  asks for:
  - beginner, daily life, shopping, restaurant, travel;
  - university, professional, job interview;
  - free conversation, exam practice.

  Each turn streams the reply over server-sent events, and the learner's message is corrected
  in parallel. The correction is stored and linked to the message.
- **Adaptation.** Every prompt gets the learner's CEFR level and explanation language from
  their profile. `GET /v1/ai/tutor/context` shows both.
- **Teaching rules in code:**
  - the scaffolding rule: no answers to graded questions while the attempt is in progress;
  - reviewed vocabulary shown beside, and over, AI word explanations;
  - nothing stored when a request fails before its answer;
  - AI answers labelled as AI-generated, and the authored opening line not.
- **Gateway.** Conversation history for tasks that accept it: trimmed, merged, starting with
  the learner, redacted.
- **Correction benchmark.** 41 original items (30 learner errors across all nine categories, 11
  correct sentences), plus a runner. It measures valid output, detection, false alarms, exact
  corrections, categories, latency and cost, per route.
- **Web.**
  - `/tutor`: tools, scenarios and the learner's conversations, with delete.
  - "Ask the tutor": tool tabs and answer cards, with exercises answered in place.
  - Role play: streamed replies, corrections marked like a teacher's pen under each message,
    useful phrases, and Stop.
  - Tutor added to the navigation.
- **Shared packages:**
  - `postEventStream` in `@deutschai/api-client`: an event-stream client with auth, request
    IDs and problem details;
  - `wordDiff` and `checkPracticeAnswer` in `@deutschai/domain`.

### Database changes

Migration `0005`, on `tutor.ai_messages`:

- `kind`, with a check constraint;
- `payload` (JSONB), which must be an object and is required on assistant tool answers;
- `reply_to_id`, a foreign key to `ai_messages` with cascade, and its index.

Upgrade, downgrade and re-upgrade were run. `alembic check` reports no drift, and the new
constraints were confirmed in Postgres.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (85 files) | clean |
| Backend unit tests (28 new, including the thinking-level check) | 245 passed |
| Backend integration tests (7 new, real Postgres and Redis, scripted providers) | 84 passed |
| TypeScript: format, lint, typecheck; tests across all packages (17 new: web 6, api-client 5, domain 6) | 194 passed |
| Production builds, web and admin | succeeded; `/tutor`, `/tutor/ask`, `/tutor/[id]` built |
| Browser, web app against the local API | tutor page on real data (level A2, Malayalam); a Restaurant role play started with its opening line; a message sent without a provider key showed "The tutor isn't available right now", kept the draft and stored nothing |
| Live provider tests, Gemini (the owner's key, for this run only, not saved) | **10 passed**: 6 gateway tests and 4 tutor tests. The first run failed 2 tutor tests (below), which were fixed. OpenAI: 9 skipped, no key. |
| Correction benchmark, 41 items | `gemini-3.8-flash` and `gemini-3.5-flash-lite`: 100% valid output, detection and exact corrections, 0% false alarms, 96.7–100% category matches. Median latency 5.0 s against 1.6 s; about $0.0017 against $0.0008 per item. Details in [TUTOR.md](TUTOR.md#the-correction-benchmark). |
| Browser, live | a Restaurant role play streamed a reply and corrected `ein` → `einen` with a Malayalam explanation; the word tool showed the reviewed entry; a practice set was answered and checked |

The live run found and fixed:

- `gemini-3.8-flash` rejects the thinking level `minimal` with a 400 error. Three tutor
  routes used it, so translation, word explanations and the role play failed every call.
  They now use `low`. `models.yaml` records the levels each model accepts, and the catalogue
  refuses a route with a level its model doesn't accept, so this fails at startup now
  (unit-tested).
- After the first answer in a new "Ask the tutor" conversation, the tool tabs went back to
  "Correct my German". The tool now stays selected.

The scripted tests found and fixed:

- a `<form>` with a tab-panel role;
- a button whose spoken name did not include its visible text (WCAG 2.5.3);
- stream errors shown as generic text instead of the problem's message.

### Known issues and limits

- **The benchmark is saturated.** Both Gemini models score 100% on detection and exact
  corrections, so it proves the pipeline works but can't separate models. Harder items, real
  learner texts and teacher review are phase 10 work.
- **Corrections moved to `gemini-3.5-flash-lite`** (decided 4 December 2026). It matched
  `gemini-3.8-flash` on the benchmark at about 1.6 s instead of 5 s, for half the cost. The
  saturated benchmark can't prove the two models equal, so phase 10 should check the choice
  again. The benchmark measured this exact configuration; the live browser check ran before
  the switch.
- One practice instruction referred to "underlined" text. The next exercises prompt version
  should forbid references to formatting.
- OpenAI fallback is untested live.
- The scenario briefs, the prompts' teaching approach and the benchmark items have not been
  reviewed by a qualified teacher. Explanations in Hindi, Malayalam, Tamil and Telugu are
  unchecked.
- No route is approved by an evaluation, so production refuses tutor calls.
- Tutor corrections are not added to the learner's mistake profile (phase 8 decides what AI
  findings may become learner facts).
- Tool answers are not streamed; only role plays are. There are no mobile tutor screens yet
  (phase 14).
- Docker Desktop on this machine stopped responding during the phase. Its engine came back
  only after stale socket files (`%LOCALAPPDATA%\Docker\run`, `docker-secrets-engine`) were
  moved aside. This has happened before here; the moved folders are named `*.stale-*`.

### Next recommended task

Phase 8 (below).

## Phase 8: learner intelligence

Full description: [LEARNER_INTELLIGENCE.md](LEARNER_INTELLIGENCE.md).

### What was built

- **A learner model from checked evidence only.** It uses scored exercise answers, practice
  answers, word reviews, completed lessons and the learner's goals. It produces:
  - mastery per grammar topic and per error category: a recency-weighted Beta estimate, with
    its evidence, confidence, a 14-day trend, the latest answers and a sentence explaining it;
  - word strength;
  - accuracy, now against the month before;
  - streak and lessons;
  - a progress forecast towards the target level and exam date, with a range.

  Tutor corrections are shown separately as unchecked AI observations and change nothing.
- **Explainable recommendations.** Each has a reason, the evidence behind it and its basis:
  checked results, goals, or a labelled AI observation.
- **Adaptive practice.** Eight ungraded questions, only from exercises the learner has
  already done. Personalised practice concentrates on the two weakest topics, then earlier
  mistakes. Every question shows why it was chosen. Answers are scored and feed the model.
- **The practice experiment.** Personalised against general practice:
  - the arm is fixed at first exposure, with a stored baseline;
  - the primary outcome is graded accuracy on the baseline weak topics over 14 days;
  - the analysis is Welch's test, with no conclusion below 20 learners per arm;
  - the report is staff-only and aggregate-only;
  - it is off by default until learners are told about experiments.
- **A simulation study.** It runs the real code on synthetic learners: an A/A check,
  sample-size estimates, and the design flaw it found.
- **Web:**
  - `/progress`: next steps with "Why?", goal and forecast, accuracy, topics, kinds of
    mistakes, words, and the AI box;
  - `/practice`;
  - suggestions on the dashboard;
  - Progress in the navigation.

### Database changes

Migration `0006` adds the `insights` schema (`practice_sessions`, `practice_items` and
`experiment_assignments`), with deny-all RLS. Upgrade, downgrade and re-upgrade were run;
`alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (95 files) | clean |
| Backend unit tests (24 new) | 269 passed |
| Backend integration tests (4 new) | 88 passed |
| TypeScript: format, lint, typecheck; tests across all packages (2 new) | 196 passed |
| Production build, web | succeeded; `/progress` and `/practice` built |
| Simulation, 200 runs per cell | the A/A check reports a difference in 4–6% of runs. A 4%-per-question learning effect is detected in 97% of runs at 200 learners per arm; a 20% effect in 100% at 50 per arm. |
| Browser, local account against the local API | `/progress` showed real data: 7 of 8 right; verb forms 67% from 4 answers; a word "forgotten at the last review"; the tutor's case observation in its separate box; a forecast naming B1 and B2 as having no lessons. A practice session started with a question answered wrong on 3 December, and checking worked. |

### Found and fixed during the phase

- **The simulation showed the first design could not work.** Personalised practice spread
  over every not-yet-secure topic, which is nearly the same as random practice. The
  simulated benefit was under 1 point, undetectable with any number of learners.
  Concentrating practice and the baseline on the two weakest topics raised it to about 8
  points.
- **The forecast implied B1 and B2 lessons are counted.** They don't exist yet. It now names
  levels without lessons and counts only published ones.
- **The API container came back from the Docker restart without its port published.** It was
  recreated.

### Known issues and limits

- **No real evidence that personalisation helps.** The experiment needs real learners. It is
  off until the privacy notice covers it, and about 50–200 learners per arm are needed,
  depending on the effect size.
- **Only half the exercises are linked to a grammar topic** (25 of 50). Answers to the others
  don't inform topic mastery. This is content work.
- **Fixed rules.** Recommendation priorities and mastery thresholds are fixed rules, to be
  revised with real data.
- **Mistakes list.** Practice answers don't add entries to it.
- **Mobile.** There are no mobile screens yet (phase 14).

### Next recommended task

Phase 9 (below).

## Phase 9: writing evaluation and exam rubrics

Full description: [WRITING.md](WRITING.md).

### What was built

- **Writing tasks.**
  - Ten original tasks: four everyday, three Goethe-style, one telc-style, one TestDaF-style
    and one ÖSD-style.
  - Free writing in four text types.
  - Every task has its German text, content points, a word range, register, minutes and a
    rubric version.
- **Versioned rubrics.** Five rubrics, one per exam style plus an everyday one.
  - Each has complete band descriptors.
  - Each criterion maps to the seven assessment categories.
  - Each states what it is modelled on and that it is unofficial and unvalidated.
  - Each submission records the rubric version and file hash it was scored with.
- **Evaluation.** A versioned prompt with a closed output model gives:
  - criterion scores with reasons;
  - content points covered or missing;
  - up to 20 errors;
  - the text with only the errors corrected, and a stronger version;
  - strengths, improvements and a level estimate;
  - one to three exercises aimed at the learner's open mistakes.
- **Code, not AI, checks and counts.**
  - The rubric check (every criterion once and within range, with one retry);
  - totals, percentages, category percentages and the word count;
  - the too-short check and the scaffolding rule, both before any AI call.
- **Honest labels.** Every score carries the practice-score note. The level estimate is
  labelled as an AI estimate.
- **Learner model.** Writing errors feed it only as AI observations ("Noticed by AI
  feedback").
- **Validation harness.**
  - Agreement with examiners: exact and adjacent agreement, MAE and quadratic weighted kappa.
    The ratings file is empty on purpose.
  - A plausibility-and-stability check on four reference texts.
- **Web:** `/writing`, the task editor with a live word count that matches the server, the
  result page with marked corrections and "Rewrite it", and Writing in the navigation.

### Database changes

Migration `0007` adds the `writing` schema with `submissions`, with deny-all RLS. Upgrade,
downgrade and re-upgrade were run; `alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (110 files) | clean |
| Backend unit tests (20 new) | 289 passed |
| Backend integration tests (7 new, scripted provider) | 95 passed |
| TypeScript: format, lint, typecheck; tests across all packages (4 new) | 200 passed |
| Production build, web | succeeded; `/writing`, `/writing/[taskId]`, `/writing/submissions/[id]` built |
| Browser, local API without a provider key | ten tasks from the API with the practice-score note. The Goethe-style A2 task counted 31 words, like the server. Submitting showed "Writing feedback isn't available right now. Your text is still here", and nothing was stored. |
| Live writing test, Gemini (owner's key, not saved) | passed |
| Live sanity check, 4 reference texts, each scored twice | passed with rubric version 2: 16/16, 14 and 13, 8 and 7, off-task 0. Order as expected; repeats within 1 point. Version 1 had ranked the off-task text at 11 of 16 (below). |
| Browser, live | the Goethe-style A2 text scored 13 of 16 in about 20 seconds, with the right word-order corrections, Malayalam explanations and a natural stronger version; estimated $0.0052 |
| Agreement with examiners | **not possible: no examiner ratings** |

Found and fixed:

- **The live sanity check found that off-task texts scored too high.** A correct German text
  that ignored the task got 11 of 16, more than a weak text that did the task. Rubric
  version 2 adds a task gate: a text scoring 0 on the task criterion scores 0 in total, while
  its language scores stay visible as feedback. Version 1 is kept for texts already scored.
- a heading level jump on the result page, caught by the axe check;
- two API schema name clashes (`TaskOut` with the AI admin API, and `WordOut` between insights
  and the tutor), now renamed;
- a field name that shadowed a Pydantic method;
- writing errors that said "the tutor isn't available".

### Known issues and limits

- **Only plausibility is verified.** Live checks show plausible, stable scores on four
  reference texts, not accuracy.
- **No examiner validation.** The exam-style rubrics are DeutschAI's own and unvalidated, so
  no accuracy claim can be made.
- **No teacher review** of the tasks and rubrics.
- **Not built:** timed mock exams (phase 13) and mobile screens (phase 14).

### Next recommended task

**Phase 10, the AI benchmark and evaluation framework** (`AI_BENCHMARK.md`,
`AI_EVALUATION_REPORT.md`), which brings the correction benchmark, the writing checks and
route approval together.

## Phase 10: AI benchmark and evaluation framework

Full description: [AI_BENCHMARK.md](AI_BENCHMARK.md). Results:
[AI_EVALUATION_REPORT.md](AI_EVALUATION_REPORT.md).

### What was built

- **Framework** (`evals/framework.py`, `evals/run.py`).
  - Benchmark cases with deterministic checks. Each check names its measure, and no AI judges
    an AI.
  - Metrics for eight quality measures, structured-output validity, first-try validity,
    latency and cost.
  - Model comparison tables.
  - Review sheets for teachers.
  - A regression gate against a saved baseline.
- **Suites.** Six versioned suites with 110 cases: learner errors, grammar A1–C1, translation,
  vocabulary, conversation and edge cases. They are self-written and not reviewed by a
  teacher.
- **Regression baseline.** `evals/baselines/configured-routes.json`, from the final run.
- **CI.** A manual `AI benchmark` workflow that runs the gate.
- **Fixes the benchmark led to:**
  - `tutor/explain_word@2` with a `recognised` field: no invented meanings for unknown words;
    the web tutor shows a "doesn't recognise this word" view.
  - `tutor/correct@2`: category definitions, and every change listed as an error.
  - A check in code: no unexplained words in a correction, except contractions. The gateway
    now passes prompt inputs to output checks for this.
  - Corrections moved back to `gemini-3.8-flash`.

### Database changes

None. Word answers stored before this phase have no `recognised` field, and the API treats
them as recognised.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (114 files) | clean |
| Backend unit tests (4 new) | 307 passed |
| Backend integration tests (scripted provider) | 95 passed |
| Web tests (1 new, with the axe check) | 47 passed; typecheck clean in all 8 packages |
| Live benchmark, run 1, both Gemini models, 110 cases each | `gemini-3.5-flash-lite` 94% of cases, `gemini-3.8-flash` 96%; 11 failed checks, analysed in the report |
| Live runs 2–5 after the fixes | `gemini-3.8-flash` passed every case; `gemini-3.5-flash-lite` made one wrong correction and dropped one fix |
| Final run, configured routes, 110 cases | 110 passed; saved as the baseline |
| Run 7 through the regression gate (corrections and edge cases) | no regressions, no repairs |
| Total estimated cost of all live runs | about $1.15 (owner's key, not saved) |

### Found and fixed during the phase

1. Invented meanings for made-up words, on both models.
2. A correction that slipped in a wrong word (*vill*).
3. Changes that no listed error explained.
4. Error categories applied inconsistently.
5. Weaker corrections on `gemini-3.5-flash-lite` (owner moved corrections back to flash).
6. The new correction check rejecting correct contractions (*ins*).

Four checks were wrong and were corrected in new suite versions. The report lists them; no
answer key was changed.

### Known issues and limits

- **No teacher review.** The suites and the correction answer key are self-written and
  unreviewed.
- **No ratings.** Explanation quality has no ratings yet.
- **The suites are saturated.** The configured routes pass every case, so they can't show
  the next difference between models.
- **The CEFR check is a length proxy.**
- **OpenAI never tested.** No key exists, so the OpenAI fallback has never been measured.
- **No route approved.** Production refuses unapproved routes until a person approves them.
- **CI workflow untested.** The `AI benchmark` workflow has not run, because there is no
  remote and no secret.
- **Writing not validated.** Writing scores still lack examiner validation (phase 9).
- **Slower role-play corrections.** They now arrive a few seconds after the reply.
- **Not checked in a browser.** The new "word not recognised" view is covered by a component
  test with the axe check, but has not been checked in a browser: the local API has no
  provider key.

### Next recommended task

**Phase 11, speaking and pronunciation.** Before production, a teacher should review the
benchmark suites so that routes can be approved.

## Phase 11: speaking and pronunciation

Full description: [SPEAKING.md](SPEAKING.md).

### What was built

- **Speech recognition on the server.** faster-whisper `small` behind a `SpeechRecognizer`
  interface, with word timestamps and per-word probabilities. The expected sentence is never
  given to it.
- **Text-to-speech through the AI gateway.** A task can now return audio (`voice` in
  `tasks.yaml`): `speech.synthesize` on Gemini 3.8 Flash-Lite TTS (MP3, style sent apart from
  the words). All 71 model texts are generated in advance and cached.
- **Speaking module** (`modules/speech`):
  - consent, with keeping recordings as a separate choice;
  - upload checks and a daily audio allowance;
  - sentence scoring with a confidence gate;
  - speaking tasks with AI feedback (`speaking.evaluate`), checked in code so that it quotes
    the transcript and never corrects unclear words;
  - role-play voice turns, history, progress, replay and deletion;
  - spoken-feedback errors reaching the learner model as AI observations.
- **Content.** 8 pronunciation sets, 5 repeat-after-me sets (65 sentences) and 6 speaking
  tasks, A1–B1. All original and not reviewed by a teacher.
- **Private object storage** (`platform/storage.py`, S3 API): AWS S3 in production, the Supabase
  stack's S3 endpoint locally. Recordings are deleted after 30 days, on withdrawal or with
  their result. A purge command also removes orphaned files.
- **Web:** `/speaking`, the set, task and result pages; a recorder with level meter, timer and
  clear microphone errors; a microphone and Listen buttons in the tutor's role plays; Speaking
  in the navigation.
- **Speech check** (`python -m deutschai.evals.speech`): 20 native-speaker clips (CC BY 4.0,
  Tatoeba) and 40 generated sentences, half with learner errors.

### Database changes

Migration `0008` adds the `speech` schema with `consents`, `attempts` and `usage`, all with
deny-all RLS. Upgrade, downgrade and re-upgrade were run; `alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint and strict mypy (129 files) | clean |
| Backend unit tests (18 new) | 325 passed |
| Backend integration tests (13 new; real PostgreSQL and audio decoding, scripted recogniser and provider) | 108 passed |
| Web tests (12 new, with the axe check), typecheck in all 8 packages, lint, format | 59 passed; clean |
| Production build, web | succeeded; the four speaking routes built |
| Docker image | builds; the speech libraries import in it |
| Object storage, local Supabase S3 | store, read and delete passed; a public read of the bucket was refused |
| Speech check, native speakers (20 clips) | word error rate 2.6%; every clip scored 100% clarity; misheard words marked unsure |
| Speech check, generated learner errors (20 + 20 controls) | controls 0% word errors; 14 of 20 errors kept in the transcript, 6 smoothed into correct German |
| Browser, live (local API, owner's Gemini key, not saved) | model voice; a recording through the real recorder scored 100%; a spoken self-introduction got correct live feedback in 19 s; replay; a role-play voice turn; an empty take refused |
| Live cost of the phase | about $0.06 estimated: the check's voice, the browser checks and pre-rendering |
| Recordings by a real learner | **not yet.** Three attempts on 4 December 2026 reached no recording: first the separate send button (fixed above), then the app's built-in browser pane, which denies the microphone for `localhost`. Then no request arrived from Chrome either |

### Found and fixed during the phase

1. A native speaker's "Diät", heard as "die Eid", counted as an error. Split or merged words
   are now unsure.
2. Numbers transcribed as digits ("20" for "zwanzig") counted as wrong words.
3. faster-whisper's own decoder fails with PyAV 16 and later; one decoder is now shared with
   the upload check.
4. API schema names clashed with the learning module (`AttemptOut`, `ProgressOut`). They are
   renamed, and a new test fails on any module-qualified schema name.
5. **Nine signed-in pages were not protected** by the web app's route check, including the
   tutor, writing, grammar, vocabulary and progress pages. Signed-out visitors got broken pages
   instead of the sign-in page; data stayed protected by the API. Every page under `(app)` is
   now protected, and a test compares the list with the folders.
6. Task durations read "up to 2 minute"; vocabulary notes were listed under "What to work on".
7. **The owner's first recording attempt never reached the server**: a take was recorded but
   the separate "Check my recording" button was not pressed. Sentence takes are now checked as
   soon as recording stops; speaking tasks keep their button and say "Not sent yet".

### Known issues and limits

- **No learner voices yet.** No learner recordings, so no fairness check across first
  languages (SPK-NFR-01). Scores are practice estimates.
- **Small errors can disappear in recognition:** 6 of 20 in the check.
- **No phoneme-level scoring** (SPK-FR-12).
- **No teacher review** of the content and the feedback prompt.
- **The purge needs a scheduler.** No job runner exists yet.
- **One recording at a time** per API process, on CPU.
- **Docker key passing.** The Docker API container doesn't receive the Gemini key; the live
  browser checks ran the API directly on the machine.
- **Recording in the Claude app's browser pane** is not possible: it denies microphone access.
  Use Chrome, Edge, Firefox or Safari.

### Next recommended task

**Phase 12, listening and immersion.** Learner recordings stay an open item: record a few
sentences and a task answer in Chrome at http://localhost:3000/speaking (with a provider key
for feedback), then run the fairness benchmark once consented learner recordings exist.

## Phase 12: listening and immersion

Full description: [LISTENING.md](LISTENING.md).

### What was built

- **Recordings as content** (`content.audio_assets`): publishable like courses and words, with
  file details, transcript, timed sentences, speakers and licensing (`licence`, `licence_url`,
  `attribution`, `source_url`, `is_synthetic`). Publishing is blocked until the file,
  transcript, timings, speakers and licence are complete, and a computer-generated voice can
  never be published as lesson audio (CRS-NFR-02).
- **Delivery:** HMAC-signed, expiring links (`/v1/media/audio/…`), with Range requests,
  ETags and long private caching, so seeking, mobile playback and replays work without the
  learner's token.
- **Lessons:** an `audio` block (transcript after listening or from the start), questions that
  play a clip, and a new `dictation` question type scored in code (spelling and capitals count,
  punctuation doesn't). A lesson or exercise can't be published while its recording is
  unpublished.
- **Learner features (web):** a player with four speeds, the transcript with the current
  sentence highlighted, replay and shadowing per sentence (scored by the speech module), the
  recording's words to add to reviews, the credit line, and `/listening` with progress per
  lesson.
- **Progress and the learner model:** listening progress per recording
  (`learning.audio_progress`); per-skill mastery in insights, shown on Progress and Listening;
  a listening recommendation (urgent when listening answers need work, gentle when there is no
  evidence yet).
- **Admin workflow:** a Recordings section to upload, draft the transcript by speech
  recognition, play and correct each timed sentence, complete the licence, submit and publish;
  recordings in the review queue; a Recording block and the dictation type with an audio clip
  in the lesson editor. Replacing or deleting a draft's file removes it from storage.
- **Content** (owner's choice, 4 December 2026: native clips plus scripts): 20 native-speaker
  sentence recordings from Tatoeba (CC BY 4.0, two contributors, credited on each recording)
  in 4 published A1–A2 lessons with 8 dictation and 11 comprehension questions; 2 original
  dialogue scripts with their lessons, unpublished until a person records them.

### Database changes

Migration `0009` adds `content.audio_assets` and `learning.audio_progress` (deny-all RLS),
`questions.audio_asset_id`, and the `audio` block, `dictation` question and `shadowing`
attempt kinds in the CHECK constraints. Upgrade, downgrade and re-upgrade run in the migration
test; `alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy | clean |
| Backend unit tests (14 new) | 339 passed |
| Backend integration tests (8 new; real PostgreSQL and audio decoding) | 116 passed |
| Live-provider tests | 21 skipped (no provider key in this run; none of them is about listening) |
| Web tests (6 new, with the axe check), admin tests (5 new), domain tests (1 new) | 65, 17 and 53 passed |
| Typecheck, lint and format in every package (`pnpm check`) | clean |
| Production builds, web and admin | succeeded |
| API client generated from the OpenAPI schema | no drift |
| Browser, learner (local Docker API, test learner) | `/listening` listed the 4 lessons; a recording played to the end opened the transcript and credit; a dictation answer was marked with its explanation; listening progress was recorded; shadowing through the recorder scored 100% |
| Browser, admin | upload of a re-encoded native clip; transcript drafted by speech recognition ("Wo kann ich parken?"); a malformed timing line refused with its line number; details saved and the blockers cleared; each sentence played and stopped at its end; submitted and found in the review queue; a duplicate upload refused, naming the existing recording; a file replaced and the draft deleted, both files gone from storage; a dictation question and a Recording block added to a draft lesson and removed again |
| Cost of the phase | none: no AI provider calls (speech recognition runs locally) |

### Found and fixed during the phase

1. Listening progress was refused (400) because the player sent fractional milliseconds. The
   player now rounds.
2. Sentence and clip playback stopped up to a quarter of a second late, because the browser's
   `timeupdate` event fires only about every 250 ms. Learners could hear the start of the next
   word in a dictation clip. The end is now checked every animation frame in both the learner
   player and the admin check (measured in the admin check: stops at 0.700 s and 1.553 s for
   ends at 0.70 and 1.55 s; the learner player uses the same check).
3. Deleting a draft recording or replacing its file left the old file in storage. Both now
   delete it, with a test.
4. A duplicate upload said only "It is recording <id>". It now names the recording and level.
5. The migration's downgrade failed on dictation answers still referencing their questions; it
   now removes them first.
6. The local test learner had no staff role, so the admin app showed "no content access".
   The editor and reviewer roles were given to it in the local database only.

### Known issues and limits

- **Only A1–A2**, single sentences. B1 and above need longer human recordings.
- **Two dialogue scripts have no recording yet**; someone has to record them, with a speaker
  release (releases are not tracked in the app).
- **No teacher review** of the lesson text, questions or scripts.
- **No mobile screens** (phase 14) and no offline downloads.
- **The media cache is per API process**; production needs the planned CDN in front of it.

### Next recommended task

**Phase 13, exam preparation environment.** To finish phase 12's content: record the two
dialogue scripts (two voices each, about 30 seconds), upload them at `/audio` in the admin
app, check the drafted transcripts and submit them for review.

## Animation stage 11: testing, optimisation and final polish

The last stage, after stages 7, 8 and 9 were built in parallel sessions and merged into
`feature/animation` at the user's request (merge commits `da2b750`, `ebbfcb8`, `59f8d58`;
conflicts were only in the shared docs and in `lib/use-seen-count.ts`, where both new hooks
were kept).

### What was added

| Part | Files |
| --- | --- |
| Browser checks | `apps/web/playwright.config.ts`, `apps/web/e2e/fixtures.ts`, `apps/web/e2e/animation.spec.ts`: Playwright (installed with the user's approval) against a dev server without Supabase, with the API answered from fixtures, so no Docker is needed; WebGL on SwiftShader as on a CI runner |
| CI | `.github/workflows/ci.yml`: the browser checks run after the budgets, keeping traces on failure |
| Fixes | `components/three/scene-canvas.tsx` and `scene-host.tsx` (below) |
| Housekeeping | `.gitignore` for Playwright output; `.prettierignore` for local session worktrees |

The 11 browser checks:
- the landing hero loads its town, and under reduced motion stays a photo without fetching
  the 3D code
- the dashboard's entrance stops under reduced motion with nothing held back by a delay
- the streak, XP and level pills can be reached by keyboard
- the learning map can be driven by keyboard, shows its flat map with 3D off, and still loads
  under reduced motion
- WebGL contexts are given back, visit after visit, and the heap settles
- the vocabulary rooms: a word chosen by keyboard, "Study" sending only the word's ID, the
  flat plan with 3D off, loading under reduced motion
- the leaderboard joins only when asked, and no request carries an XP amount

### Found and fixed

Next 16 keeps recently visited routes rendered but hidden (React Activity) for instant back
navigation. Two problems followed for every 3D scene:
- **A scene shown again stayed on "loading"**, behind its picture: hiding had released the
  WebGL context, and the revealed canvas never drew again. `SceneHost` now mounts a fresh
  canvas when shown again and ignores failure reports from the old one.
- **A hidden route kept its WebGL context and GPU memory.** `SceneCanvas` now releases the
  renderer whenever its scene is hidden or unmounted.

The memory check confirmed both: every context made was released, and the map came back
ready on each of four visits.

### Tests run (7 December 2026), on the merged branch

| Suite | Result |
| --- | --- |
| Lint, types and tests (18 turbo tasks) | all passed: web 237, mobile 85, domain 94, design tokens 73, admin 28, API client 14, logger 6 |
| Browser checks (Playwright) | 11 passed |
| Web build and budgets | all within budget: landing 296/300, sign-in 378/400, dashboard 406/410 (1 KB more after the merge), progress 393, plans 398, learning map 394, achievements 393, vocabulary rooms 392 (each of 410) |
| Backend | 484 unit tests passed with the CI environment variables set; ruff and strict mypy clean; integration tests not run (no PostgreSQL here) |
| Formatting | clean, apart from the git-ignored `apps/mobile/expo-env.d.ts` |

### Not verified, and why

- **A real phone.** Frame rates, haptics and touch were not measured on a device.
- **The live API and the database.** Docker isn't running; the stage 10 integration tests and
  migration 0018 wait for it.
- **The dashboard hydration warning.** The greeting ("Guten Morgen") is worked out from the
  clock on the server and again in the browser, which can differ; seen in the browser checks,
  harmless, and older than this programme.

## Animation stage 9: mobile interactions

On its own branch from `feature/animation`
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#mobile-built-in-stage-9)).
The Expo app gets haptics after the learner's own actions, swipe-to-grade flashcards, a 2D
learning map with the same unlock rule as the web map, and entrances and progress fills on
the stage 2 presets, all following Reduce Motion.

### What was built

| Part | Files |
| --- | --- |
| Shared map rule | `packages/domain/src/world.ts` and `world.test.ts` (the stage 5 rule and its tests, moved into the shared package) |
| Haptics | `apps/mobile/src/lib/haptics.ts`; calls in `app/review.tsx`, `components/learning/quiz-player.tsx`, `components/learning/offline-quiz.tsx`; `LevelUpHaptic` in `app/(tabs)/_layout.tsx`; the "Vibration" switch in `app/settings.tsx` and `lib/app-settings.ts` |
| Flashcard swipe | `components/motion/swipe-card.tsx`, `lib/swipe.ts`, `app/review.tsx`; `GestureHandlerRootView` in `app/_layout.tsx` |
| Learning map | `app/map.tsx`, `components/world/flat-map.tsx`, `lib/map-path.ts`, `useCourseDetails` in `lib/queries.ts`; "Learning map" on the Learn tab |
| Motion parts | `components/motion/enter.tsx` (`Enter`, `ProgressFill`) |

### Approvals and installs

- `expo-haptics` 58.0.8, installed with `expo install` after the user approved it. No other
  package was added; Reanimated 4.7, gesture-handler 3.3 and react-native-svg 15.16 were
  already there. Expo and React Native were not changed.

### Checked in Expo web

Through a temporary route that rendered the real map and review screens with sample data in
a local query cache (the API is down), at 375 × 812, removed before committing. The sample
learner was at A1 with 13 of 16 A1 lessons done:
- The map drew the path, the gold stretch from A1 to A2 (A2 open at 81% of A1), the ring on
  A1 and locks on B1, B2 and C1; the panel listed both A1 courses, one finished, the other
  with "Continue: Lektion 4".
- Tapping B2 on the map chose it; its panel showed the lock sentence and "No B2 course yet".
- The review card showed the meaning, the four buttons and the swipe hint. A short drag
  moved and tilted the card, which sprang back (the release was logged at 88 pt, under this
  card's 117 pt threshold).

The check led to three fixes before committing:
- Reanimated's web build runs only predefined entering animations, so `Enter` uses
  `FadeInUp` with the preset modifiers instead of a custom worklet.
- react-native-svg's web build ignores press handlers on SVG groups, so the stops are
  tapped through plain views laid over them.
- The district panel no longer re-enters on every choice: one entrance per screen.

Not checked in the browser: grading by a swipe past the threshold. The browser pane was
hidden, its drag input arrived only partly and its CSS animations didn't run; the Jest tests
cover it through the real component.

### Tests run (7 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; mobile 85 tests in 17 suites (21 new), domain 94 (7 new), web 194 |
| Formatting | clean |

New tests:
- `packages/domain/src/world.test.ts`: the web map's seven tests against the shared rule.
- `apps/mobile/tests/swipe.test.tsx`: the threshold by distance and by flick, direction,
  progress and tilt; on the review screen, no swipe before the meaning shows, snap-back
  under the threshold, right for Good and left for Again with the same `answerCard` call as
  the buttons, the card kept when saving fails, grading under Reduce Motion, one haptic tap
  per graded card.
- `apps/mobile/tests/haptics.test.tsx`: the cue for each answer, nothing when turned off or
  on the web, a level-up only within 30 s of an answer, silence when the app opens and for a
  level earned elsewhere.
- `apps/mobile/tests/map.test.tsx`: the path and the gold stretch, the five districts with
  their states, the next-lesson button, a locked district's sentence without lessons, A2
  opening at 80% of A1.

The mobile Jest `testMatch` became relative: from a worktree under `.claude` the old pattern
found no tests and the run still passed.

### Not verified, and why

- **A phone.** No device or emulator was used, so frame rates, the feel of the swipe and the
  haptics themselves were not measured. Next: an Android dev build on the emulator and a
  real phone.
- **3D on mobile.** Not built: the stage plan allows 3D only after a device test passes.
- **The live API.** Sample data only; the map reads the same endpoints as the Courses tab.
- **Shared rule on the web.** `apps/web/src/lib/world.ts` is still its own copy; switching it
  to `@deutschai/domain` is a one-line import change left to the web sessions.

## Animation stage 8: AI tutor, speaking and listening animation

The tutor shows that it is thinking and writing, new messages rise into place once, the
speaking recorder draws a live waveform from the stream it records, the transcript mark moves
softly, the exam countdown counts its days once and the exam result arrives with its scores
counting and bars filling, on its own branch for `feature/animation`
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#tutor-speaking-and-listening-motion-built-in-stage-8)).

### What was built

| Part | Files |
| --- | --- |
| Tutor | `components/tutor/presence.tsx` (`TutorAvatar` with a still halo, `TypingIndicator`); `role-play.tsx` and `ask-tutor.tsx`: typing and thinking states, new messages and answers rising once, streamed text not re-animated |
| Speaking | `components/speech/live-waveform.tsx`; `use-recorder.ts` exposes its analyser while recording and disconnects it on stop; used in `recorder.tsx` and `voice-input.tsx` |
| Listening | `components/listening/recording-view.tsx`: the current sentence's mark cross-fades and carries `aria-current` |
| Exams | `components/motivation/exam-countdown.tsx` (days figure and phase track), `useFirstView` in `lib/use-seen-count.ts`; `components/exams/result-view.tsx` and `app/(app)/exams/attempts/[id]/page.tsx` (results transition, one celebration) |

### Checked in the browser

Through a temporary public page that rendered the real components with sample data, a fake
tutor stream and answer (the API is down) and a stand-in microphone (an oscillator whose
loudness rises and falls), at 1280 × 800 and 375 × 812, removed before committing. The
session had no visible window, so the pane ran as a background page at about 2 frames a
second: what was checked is structure, states and drawing, not smoothness.
- Role play: before the first word, the reply bubble rose once with the typing dots (200 ms
  apart) and the avatar's halo on; the learner's message rose once; the live region stayed
  empty. After streaming, the reply stood in the bubble's place without rising, the halo
  was gone, the live region held the whole reply and the correction rose once.
- Ask: the thinking card rose outside the live region while the button said "Asking the
  tutor…"; the answer then rose inside the live region.
- Recorder: recording drew bars on the canvas (hidden from screen readers, "Listening…" as
  its text), stopped at the 20-second limit and when stopped by hand, and the waveform left
  the page.
- Countdown: on a first view the figure counted from 0 to 21 and both filled phases ran their
  fill 200 ms apart; a reload showed them still.
- Results: after the sample hand-in the four percentages started at 0 and counted up, the
  bars filled 60 ms apart and the one celebration appeared.
- On a phone the countdown, recorder and waveform fit with no sideways scrolling.

The check led to one change: the celebration used `animate-in` with a zoom, but the compiled
CSS has only stage 4's `@keyframes enter`, so it now uses `animate-enter` after the bars.

### Tests run (7 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; web 208 (14 new) |
| Web production build and bundle budgets | builds; every page unchanged (dashboard 405 KB of 410, landing 296 of 300) |
| Formatting | clean |

New tests: `components/__tests__/tutor-speaking-motion.test.tsx` covers:
- the waveform drawing from its analyser, never calling `getUserMedia`, stopping when the
  analyser goes and on unmount, drawing nothing without one, and a still bar with no
  drawing loop under reduced motion
- `useRecorder` opening the microphone only on start, connecting its analyser to the
  recording's stream, and disconnecting it and closing the audio context on stop and unmount
- the role play's typing indicator and halo, the learner's message rising, history and the
  finished reply staying still, the announcement unchanged, axe clean
- Ask's thinking card outside the live region and the new answer rising inside it
- the countdown counting up and filling on a first view, still on the next, final at once
  under reduced motion, axe clean
- the results counting to their final values, bars filling, one celebration and one tone,
  none when a pass mark was missed or for a result opened later, final at once under
  reduced motion

### Not verified, and why

- **The live API and a real microphone.** Sample data, a fake stream and an oscillator stood
  in; the components are the same ones the pages use.
- **Smoothness and frame timing.** The pane ran in the background at about 2 frames a
  second; the drawing loop and counts were checked for correctness, not for frame rate.
- **Reduced motion in a browser.** The pane cannot emulate it; the tests cover each piece.
- **The level-up tone.** Sound stayed off (the browser's saved preference was not changed);
  the test checks `playCue("levelUp")` is called once.
- **The listening cross-fade.** A recording needs a served audio file and the API; it is a
  colour transition on the existing highlight, covered by the global reduced-motion rule.
- **A real phone.** Checked at phone size on this machine only (stage 9).

## Animation stage 7: interactive vocabulary rooms

The vocabulary rooms at `/vocabulary/rooms`, built in a separate worktree branched from
`feature/animation`
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#vocabulary-rooms-built-in-stage-7)).
A kitchen, a restaurant and a city square whose objects are German nouns: choose one from the
list or in the room to see its article, plural, meaning and example from the dictionary, and
add it to your reviews.

### What was built

| Part | Files |
| --- | --- |
| Room model | `apps/web/src/lib/vocab-rooms.ts`: the three rooms, the lemma behind each object, matching to published nouns, the note about objects still waiting |
| Words | `apps/web/src/lib/api/room-words.ts`: every published noun from `/v1/vocabulary`, page by page |
| Page | `app/(app)/vocabulary/rooms/page.tsx`, `components/rooms/vocabulary-rooms.tsx`, `components/rooms/room-fallback.tsx`; a "Word rooms" link in the Vocabulary Studio |
| Scene | `components/three/scenes/room-scene.tsx`: only published objects, gold glow and a label on the chosen one, camera glide to it (cut under reduced motion), click and hover |
| Objects and rooms | `components/three/architecture/rooms.ts` (43 object builders and three room shells), `architecture/room-layout.ts` (where everything stands, without three.js) |
| Budget | `apps/web/scripts/check-bundle.mjs`: the rooms page at 410 KB |

"Study" uses the existing `POST /v1/review/cards`, as on the Vocabulary Studio; "In your
reviews" comes from `GET /v1/review/cards`. Nothing new on the server.

### Checked in the browser

Through a temporary page that rendered the real rooms with sample data (the API is down): the
37 A1 and A2 dictionary entries for the rooms' nouns, copied from `backend/content`. Removed
before committing, with the temporary `.env.local` and launch entry it needed.
- At 1280 × 800 and 1024 × 768: the kitchen loaded over the whole room with *der
  Kühlschrank* chosen and labelled; choosing *der Tisch* in the list glided the camera to the
  table, lit it and showed its panel (die Tische, "Der Tisch ist aus Holz."); clicking the
  washing machine in the room chose *die Waschmaschine* in the list and the panel.
- The restaurant and the city: close-ups of *der Kuchen* on the bar, *der Bahnsteig* and *der
  Briefkasten*; the rooms said 1, 3 and 2 more objects wait for their words.
- At 375 × 812: the room picker on one row, the room above the list, no sideways scrolling,
  the 3D kitchen loaded.
- With 3D off: the flat plan, and only the 1 KB loader stub fetched, not three.js.

The check led to four fixes before committing:
- A label stayed where the first frame put it, because the label tracker ran before the
  camera; the camera now draws two more frames after it stops.
- The city's mountains loomed over the square, so they moved further out.
- The hint said "beside the room", wrong on a phone where the list is below; it now says
  "from the list".
- The room picker took three rows on a phone; the English names are now for screen readers
  only there.

### Tests run (7 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; web 215 (21 new) |
| Web production build and bundle budgets | builds; every page as after stage 5; the new rooms page 392 KB of 410, now budgeted |
| Room scene chunk | 7 KB gzipped, plus the three.js chunk shared with the other scenes |
| Formatting | clean |

New tests:
- `lib/vocab-rooms.test.ts`: exact lemma matching on nouns only, the lowest level when a word
  is published twice, objects shown in order and the rest counted, an empty room, a complete
  room, the note's wording.
- `components/three/room-scene.test.ts`: a 3D object and a place for every listed word,
  objects on their spot and about their stated height, indoor objects inside the walls and
  table things on the table, each room under 60,000 vertices, seeded building, the camera on
  the open side above each object and closer for small ones, the overview, the field of view.
- `components/__tests__/vocabulary-rooms.test.tsx`: as listed in
  [UI_COMPONENTS.md](UI_COMPONENTS.md#tests), with axe.

### Not verified, and why

- **The live API.** Sample data only; the page reads `/v1/vocabulary` and the review
  endpoints the Vocabulary Studio already uses. "Study" was not sent (no API).
- **Audio.** Not built: `/v1/vocabulary` has no audio or pronunciation field.
- **Reduced motion in the browser.** The pane cannot emulate it; a test checks the room still
  loads and is told to cut.
- **A real phone or a slow laptop.** Checked on this machine only (stage 9 and 11).
- **Light theme.** Checked in the dark theme only, the browser's setting here.

## Animation stage 6: gamification screens

On the Achievements page, on stage 10's API, on `feature/animation`
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#gamification-screens-built-in-stage-6)).
Stages 7, 8 and 9 were started at the same time in their own sessions and branches, at the
user's request.

### What was built

| Part | Files |
| --- | --- |
| Hooks | `apps/web/src/lib/api/gamification.ts`: XP, quests, leaderboard, join, new name, leave |
| Screens | `components/gamification/`: level card with rewards and the level-up moment, quest board, 30-day XP history, leaderboard card |
| Page | `app/(app)/achievements/page.tsx`: tiles (streak, milestones, lessons, German level), then level and quests, XP history, leaderboard and milestones, arriving in one stagger |
| Dashboard | a "Level n" pill in `StreakBadges` |
| CSS | `animate-fill-column` and `animate-level-up` in `globals.css` |

### Checked in the browser

Through a temporary page with sample data (the API is down), removed before committing, at
1280 × 900 and 375 × 812:
- the level ring with its bronze frame, and "You reached level 6" after a seen level of 5
- quests with progress bars and done ticks
- the 30-day chart with today in gold and XP by kind of work
- the leaderboard before joining (what joining means) and after (pseudonyms, your row
  highlighted, "New name" and "Leave")
- no sideways scrolling on a phone

One fix came from it: the leaderboard icon wrapped under its heading on a phone, so it's
hidden there.

### Tests run (7 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests (18 turbo tasks) | all passed; web 202 (8 new) |
| Build and bundle budgets | every page as before; Achievements 394 KB of a new 410 KB budget |

`components/__tests__/gamification.test.tsx` covers:
- the level card's ring, XP to next and rewards
- the level-up shown once
- the best frame
- quest progress and done states
- the XP summary and sources
- joining only when asked
- the joined board with your row outside the top, a new name and leaving

The achievements page and dashboard tests were updated.

### Not verified, and why

- **The live API.** Sample data only; the server side is in stage 10, itself not yet run
  against PostgreSQL.
- **Choosing a frame, and the map lighting rewards.** Not built: there is nowhere to keep
  the choice yet.

## Animation stage 10: backend gamification (done before stage 6)

Stage 6's screens need XP history, levels, quests and a leaderboard from the server, and none
existed, so this stage came first at the user's choice. On `feature/animation`
([MOTIVATION.md](MOTIVATION.md), [animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#gamification-on-the-server-built-in-stage-10)).

### What was built

| Part | Files |
| --- | --- |
| Rules | `backend/src/deutschai/modules/engagement/rules.py`: XP by source (a day's sources add up to its XP; `xp()` is now their sum), the level curve, eight quests with their periods, the weekly cap, generated pseudonyms, rewards by level |
| Service | `engagement/gamification.py`: quest completion (this period and the last), the derived ledger upserted on (user, day, source) with stale rows removed, the XP, quest and leaderboard views, join, rename and leave |
| Tables | `engagement/models.py` and migration `0018_gamification`: `xp_ledger`, `quest_definitions` (seeded), `quest_completions`, `leaderboard_members`, all with deny-all RLS and cascading on account deletion |
| API | `engagement/api.py`: `GET /v1/me/xp`, `GET /v1/me/quests`, `GET`/`PUT`/`DELETE /v1/me/leaderboard`, `POST /v1/me/leaderboard/name`; `GET /v1/me/motivation` gains `level` and counts quest bonuses |
| Client | `packages/api-client` regenerated (additions only) |
| Build | `turbo.json`: `typecheck` depends on its packages' typecheck |

### Found along the way

- **Turbo's typecheck cache ignored package changes.** After the API client was regenerated,
  turbo replayed web's earlier "typecheck passed". Run directly, `tsc` found two test fixtures
  without the new `level`. They're fixed, and `typecheck` now depends on `^typecheck`, so its
  cache key includes the packages it reads.
- **The new tables needed `platform.harden_table`** (deny-all RLS, ADR-004), like every other
  table. Caught while writing the database notes, before committing.

### Tests run (7 December 2026)

| Suite | Result |
| --- | --- |
| Backend unit tests | 482 passed (15 new); 2 in `test_push.py` fail without `DEUTSCHAI_DATABASE_URL` in the shell environment, as before this change (they build settings without the `.env` file) |
| Backend integration tests | 4 new, **skipped**: Docker isn't running, so there's no PostgreSQL |
| Backend ruff, format and mypy (strict) | clean |
| Lint, types and tests, every web package (18 turbo tasks) | all passed; web 194 |

New tests:
- `backend/tests/unit/test_gamification_rules.py` covers:
  - every XP count in exactly one source, and sources adding up to the day's XP
  - the level curve, with every total inside its level
  - quest period keys and daily and weekly progress
  - the derived ledger, and the XP view with quest bonuses
  - rewards by level, the weekly cap, and the pseudonym endings
- `backend/tests/integration/test_gamification_api.py` covers:
  - the ledger matching the motivation total and never doubled
  - a quest bonus once per period
  - the leaderboard: invisible until joined, pseudonyms only, ranking, renaming, leaving
  - no route taking an XP amount

### Not verified, and why

- **Against PostgreSQL.** Migration 0018, the upserts, the leaderboard query and the four
  integration tests have not run: Docker Desktop isn't running on this machine. To run them,
  start Docker, then `docker compose -f infrastructure/docker/compose.yaml up -d postgres redis`,
  set `DEUTSCHAI_TEST_DATABASE_URL` and `DEUTSCHAI_TEST_REDIS_URL`, and run
  `uv run pytest -m integration` in `backend`.
- **Screens.** None yet; they're stage 6.
- **Board freshness.** Each learner's ledger updates when they open the app; there's no
  scheduled refresh yet.

## Animation stage 5: 3D learning world and CEFR progression

The learning map at `/courses/map`, on `feature/animation`
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#the-learning-map-built-in-stage-5)).
Five districts, one per level from the A1 village to the C1 university, opened by the
learner's real course progress, each listing its courses and the next lesson in each.

### What was built

| Part | Files |
| --- | --- |
| Map model | `apps/web/src/lib/world.ts`: districts, their states and what opens a locked one, from courses, lessons and completed lessons |
| Page | `app/(app)/courses/map/page.tsx`, `components/world/learning-map.tsx`, `components/world/map-fallback.tsx`, `lib/api/course-details.ts`; a "Your map" button on the Courses page |
| Scene | `components/three/scenes/world-scene.tsx`: districts on a path, camera glides and per-district angles, a ring on the chosen district, clickable labels, locked districts faded |
| Buildings | `architecture/landmarks.ts` (museum, office tower, university, fountain, paths, `fade`), `architecture/districts.ts` (the five districts and their sites) |
| Shared parts | `SceneHost` passes `sceneProps` to a scene; the geometry helpers are exported for new builders; `Ground` can leave out its road |

### Checked in the browser

Through a temporary page that rendered the real map with sample data (the API is down), at
1280 × 800 and 375 × 812, removed before committing. The sample learner was at A2, with A1
finished, A2 at 5 of 6 lessons and B1 at 2 of 8:
- The map loaded, started over the whole map and glided to A2, the first district with work
  left; the list and panel matched (A1 finished, A2 and B1 open, B2 and C1 locked).
- Choosing each district from the list moved the camera there; clicking B2's label on the
  map chose it, and its panel said "Opens after 5 more lessons in B1 (80% of its 8 lessons)".
- Locked districts stood faded with dark windows.
- On a phone the districts became a row of five and the labels showed only the level; no
  sideways scrolling.
- With 3D turned off, the flat map showed the path and the stops, A2 ringed.

The check led to four fixes before committing:
- Clouds sat below the overview camera and blocked it, so the map has none.
- The B1 buildings stood in front of the B2 view, so each district got its own camera angle.
- Labels floated beside their districts, so they now sit above each centre.
- The mountains loomed over the far districts, so they moved further out.

The camera test then found the A2 view standing over the A1 village, and its angle moved.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; web 194 (21 new) |
| Web production build and bundle budgets | builds; every page as after stage 4; the new map page 394 KB of 410, now budgeted |
| Map scene chunk | 4 KB gzipped, plus the 245 KB three.js chunk shared with the landing hero |
| Formatting | clean |

New tests:
- `lib/world.test.ts`: the five districts, opening by current level and at 80%, the lock
  sentences, done and focus, courses still loading, the summary sentence.
- `components/three/world-scene.test.ts`: landmarks on the ground, towers growing with
  floors, the lit clock, seeding; districts within their vertex budgets, locked fading;
  a ceiling for the whole map; districts apart; the camera never over a neighbour; the field
  of view.
- `components/__tests__/learning-map.test.tsx`: the district list and its states, the next
  lesson link, a locked district's note without lessons, the flat map without WebGL, and the
  scene following the choice in both directions.

### Not verified, and why

- **The live API.** Sample data only; the page reads the same endpoints the Courses page uses.
- **A real phone or a slow laptop.** Checked on this machine only (stage 9 and 11).
- **Server-side unlocks.** The rule runs on the client until stage 10 provides level and
  unlock data.

## Animation stage 4: dashboard motion and interactions

The dashboard now arrives in one staggered sequence, its rings and bars fill, XP counts up
from what the learner last saw and the streak flame shows whether today is done, on
`feature/animation` ([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#dashboard-motion-built-in-stage-4)).

### What was built

| Part | Files |
| --- | --- |
| CSS motion | `apps/web/src/app/globals.css`: `animate-enter`, `animate-fill-ring`, `animate-fill-bar`, `animate-flicker` and the `hover-lift` utility, all on the token timings |
| Entrance | `app/(app)/dashboard/page.tsx` with `enterClass` and `enterDelay` in `lib/motion.ts`: six blocks below the greeting, 60 ms apart |
| Fills | `packages/ui/src/progress-ring.tsx` (every ring fills from empty when it appears); the course bar in "Continue learning"; the minutes in Today's goal count up with the ring |
| XP and streak | `lib/use-seen-count.ts` and `StreakBadges` in `components/learner/dashboard-cards.tsx`: XP counts up from the last figure this device showed for the account; the flame is lit, waiting or out |
| Fix | `lib/use-count-up.ts` times a count from its first frame, so the number no longer dips below its start for a frame |

### Checked in the browser

Through a temporary page that rendered the real dashboard with sample data (the API is
down), at 1280 × 800 and 375 × 812, removed before committing:
- Sampled every frame after a replay: XP went 1,200 to 1,340 in about 600 ms, the ring filled
  from empty to 11 of 15 minutes as its centre counted 0 to 11, the course bar grew from
  nothing, and the six blocks arrived in order and settled by about 650 ms.
- The flame was filled and flickering for a streak done today, stopped after about 2.7 s, was
  an outline for a streak waiting for today and grey with none.
- Hovering the XP pill raised it 2 px; the other pill stayed put.
- In the compiled CSS every animation, and the lift's movement, sits inside
  `prefers-reduced-motion: no-preference`.
- No sideways scrolling on a phone; the layout is unchanged.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; web 173 (9 new) |
| Web production build and bundle budgets | builds; dashboard 405 KB of 410 (was 404), the other pages unchanged |
| Formatting | clean |

New tests: `components/__tests__/dashboard-motion.test.tsx` covers:
- XP: shown at once the first time, counting up from the last value seen, never counting
  down, and accounts kept apart
- the flame's three states, and flickering only when lit
- the hover lift on the pills, and screen readers hearing only the final XP
- a ring starting from its full circumference
- the minutes counting up with the ring
- the entrance stagger and its cap

The stage 2 count-up test now checks the timing from the first frame.

### Not verified, and why

- **The live API.** The dashboard was fed sample data; with real data it renders the same
  components.
- **Reduced motion in a browser.** The pane cannot emulate it; the compiled CSS and the hook
  tests show nothing moves, and the stage 2 count-up test covers the jump.
- **A real phone.** Checked at phone size on this machine only (stage 9).

## Animation stage 3: 3D landing page

The landing hero's photo now gives way to a 3D scene on devices that can draw it, on
`feature/animation` ([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#the-landing-hero-built-in-stage-3)).

### What was built

| Part | Files |
| --- | --- |
| Hero scene | `apps/web/src/components/three/scenes/landing-scene.tsx`: an evening town seen down its main street, the church at the end and a castle on a hill behind; slow camera drift, a lean towards the mouse, a scroll path up towards the castle, and four floating German words with their articles |
| Castle and landscape | `buildCastle` in `architecture/geometry.ts`; `architecture/landscape.ts` (hill with trees, mountains, clouds, evening sky); new kit components and palette colours |
| Landing page | `apps/web/src/app/page.tsx` and `components/marketing/landing-hero-scene.tsx`: the photo stays as the first paint and the fallback |
| `SceneHost` | decorative scenes now also keep the photo when the browser asks to save data |

### Checked in the browser

On the dev server at 1280 × 800 and 375 × 812:
- The photo paints first; the scene fades in once its first frame is drawn, with the castle,
  church, half-timbered street, mountains and clouds.
- Scrolling raises the camera over the roofs towards the castle.
- On a phone the words that need room (*die Straße*, *das Fachwerkhaus*) are left out, and a
  word near the edge hides rather than being cut off.

The check led to four fixes before committing:
- The clouds were dark brown underneath, so they now have a warm glow.
- The church stood right in front of the castle, so the hill moved aside.
- *die Straße* floated over a house rather than the street, so its anchor moved.
- Labels were clipped at the panel's top edge, so they now hide before reaching it.

Once, after a hot reload during development, the scene reported a failure and the photo
came back as designed; a fresh load was fine.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed; web 164 (18 new) |
| Web production build and bundle budgets | builds; landing 296 KB of 300 (was 294), the rest within 1 KB of before |
| Lazy 3D chunk | 249 KB gzipped, loaded only when the hero is on screen with 3D on |
| Formatting | clean, apart from Expo's git-ignored `expo-env.d.ts` |

New tests: `components/three/landing-scene.test.ts` covers:
- the castle: grounded, taller than any house, lit only when asked, seeded
- the hill's flat top and its trees
- the mountains, clouds and sky colours
- a vertex ceiling for the whole scene
- the scroll progress, the camera path and the field of view
- the word labels

`components/__tests__/landing-hero.test.tsx` covers the photo without WebGL, the scene loading,
reduced motion, data saver, 3D off and the chosen level.

### Not verified, and why

- **Phones and slower laptops.** Only this machine (16 cores) drew the scene; frame times on
  a real phone wait for stage 9. The scene renders every frame while on screen.
- **The production server.** The scene was checked on the dev server; the production build
  was built and measured but not browsed.

## Animation stage 2: animation architecture and reusable components

The shared parts every later stage builds on
([animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#shared-parts-built-in-stage-2)),
on `feature/animation`. No page uses 3D yet; stage 3 puts the first scene on the landing page.

### What was built

| Part | Files |
| --- | --- |
| Motion presets and count-up | `apps/web/src/lib/motion.ts`, `use-count-up.ts`; two new duration tokens, `progress` (600 ms) and `celebrate` (700 ms), in `packages/design-tokens/src/tokens.ts` |
| Quality levels and the 3D host | `apps/web/src/components/three/quality.ts`, `scene-host.tsx`, `scene-canvas.tsx` |
| Procedural German architecture | `apps/web/src/components/three/architecture/` (houses with half-timbering, church, station, trees, street layout) |
| Device preferences and sound | `apps/web/src/lib/device-preferences.ts`, `feedback.ts` |
| Settings | a "Motion and sound" section: 3D level or off, sound on or off (`components/account/motion-sound-settings.tsx`) |
| Mobile | `apps/mobile/src/lib/motion.ts` (Reanimated presets) |
| Docs | [animation/ASSET_MANIFEST.md](animation/ASSET_MANIFEST.md) and [animation/PERFORMANCE_GUIDE.md](animation/PERFORMANCE_GUIDE.md), new; the architecture doc updated |

Also: `.claude/skills` is now in `.prettierignore`. The skills installed in stage 1 are
third-party files pinned by hash, and Prettier was flagging them in `format:check`.

### Checked in the browser

A temporary page (deleted afterwards) rendered a sample town through `SceneHost`:
- The scene loaded and drew half-timbered houses, lit windows, the church spire, the station
  clock and shadows (high level).
- With 3D set to Off, the photo stayed, no canvas was created, and three.js was not fetched.
- Switching Off and back to Light brought the scene back at pixel ratio 1.

The check found one bug, fixed before committing: Fiber deliberately loses the WebGL context
when it disposes a canvas, and `SceneCanvas` took that for a GPU failure, so turning 3D off
and on again left the picture showing for good.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Lint, types and tests, every package (18 turbo tasks) | all passed: web 146 (27 new), mobile 64 (3 new), admin 28, domain 87, design tokens 73, API client 14, logger 6 |
| Web production build and bundle budgets | builds; every page unchanged (landing 294, dashboard 404 KB) |
| Formatting | clean, apart from Expo's git-ignored `expo-env.d.ts` |

New tests: `components/three/animation-core.test.ts` (presets against the tokens, quality
selection, the architecture builders: grounded, seeded, glow only when lit, no overlapping
houses, a vertex ceiling) and `components/__tests__/animation-foundation.test.tsx`
(count-up, reduced motion, preferences, sound off by default, `SceneHost` with no WebGL, 3D
off, reduced motion, a failing scene, and the settings section with axe);
`apps/mobile/tests/motion.test.ts`.

### Not verified, and why

- **Phones and slower laptops.** Only this machine's browser (16 cores) drew the scene. Frame
  times on an average Android phone wait for stage 9.
- **The Settings page itself.** It needs the API, which needs Docker; the new section was seen
  on the temporary page and is covered by its test.

## Animation stage 1: audit, skills and dependencies

The first stage of the 3D, animation and gamification programme
([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#3d-animation-and-gamification)), on
`feature/animation`.

| | Result |
| --- | --- |
| Audit | [animation/TECHNOLOGY_AUDIT.md](animation/TECHNOLOGY_AUDIT.md). Node 24.19, pnpm 12.15, Next 16.5, React 19.3, Expo SDK 58. Reanimated, worklets and gesture-handler are already on mobile. The server already calculates XP, streaks and milestones. |
| Skills | 11 searches. Seven installed after reading their sources: gsap-react, gsap-scrolltrigger, gsap-performance, threejs-react-three-fiber, threejs-performance, accessibility and performance. The rest were skipped as duplicates, off topic or low-trust. |
| Packages | three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, motion 15.0.1, gsap 3.15.1, @gsap/react 2.1.2, @types/three 0.187.0 (web). Mobile and Playwright wait for their stages. |
| Configuration | `apps/web/package.json`, `pnpm-lock.yaml`, `.claude/skills/`, `skills-lock.json`. No framework upgrades; no budget raised. |
| Checks after installing | All six packages import. Web types clean; 119 tests pass; the production build and every bundle budget are unchanged. |

### Compatibility issues

- **React cap:** `@react-three/fiber` 9.8 accepts React below 19.4 only, so it is pinned with
  `~9.8.2`.
- **Docker:** still fails to start, so backend stages can only be unit-tested here until it
  works.
- **Budgets:** the landing page and dashboard each have 6 KB of headroom, so 3D must load
  lazily.

## UI phase 9: integration, accessibility and QA

The last UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`: the deferred restyles, a contrast audit of the new colour pairings, a
dark-mode pass, every CI check, and the comparison with the reference below.

### What changed

- **Finished restyles:** the tutor's tool tabs are now pills, the speaking recorder sits in a
  pill like the listening player, and the sentence-result and practice cards use the new
  corners.
- **Contrast audit:** every tinted surface the redesign introduced passes WCAG AA (4.5:1) in
  both themes. The closest are muted text on sage tiles (4.60) and on the streak tile (4.65),
  both in light mode. They are now checked by 14 new design-token tests, so a future colour
  change can't quietly break them.
- **Mobile bundle:** the fonts were imported from the packages' root index, which pulls every
  weight into the Android bundle. They now come from per-weight entry points, so only the six
  weights the app loads are bundled: Inter 400–700 and Playfair Display 600 and 700, about
  1.8 MB in all.

### Compared with the reference

| Reference screen | Result |
| --- | --- |
| 01 Landing | Matched. The copy states only what exists: A1 and A2, Goethe and telc. |
| 02 Sign in and sign up | Matched. Google sign-in is built but off until it's configured. "Remember me" is left out because sessions always persist. |
| 03 Onboarding | Matched: photo panel, numbered steps, goal tiles. |
| 04 Placement test | **Not built.** It needs questions and scoring in the backend. |
| 05 Dashboard | Matched: greeting with streak and XP, level strip, Continue learning, Today's goal. |
| 06 Course catalogue | Matched. Levels without a course show as "Not published yet". |
| 07 Lesson workspace | Matched: outline, Lernziel, completion. Lessons have no video, so there is no player. |
| 08 Grammar Academy | Matched: search, level pills, topic cards. |
| 09 Vocabulary Studio and flashcards | Matched. No speaker button, because words have no recordings. |
| 10 AI Tutor | Matched: avatar, bubbles, inline corrections, pill composer. |
| 11 Speaking Lab | Adapted. No per-skill percentage bars, because the API has none. |
| 12 Listening Lab | Matched: round play button, cards. |
| 13 Writing Studio | Matched: Aufgabe card, editor, gold score ring and criterion bars. |
| 14 Examination Centre | Adapted: emerald hero and Practice by skill. No TestDaF or ÖSD tabs, because they have no papers. |
| 15 Progress | Matched: level ring, skill bars, weekly minutes. No "+18%", because the API has no earlier week to compare. |
| 16 Achievements | Matched: four tiles, gold medals. |
| 17 Plans and billing | Matched. No "Most popular" badge, because nothing measures popularity. |
| 18 Settings | Matched: section menu, profile card, section cards. |
| 19 Admin dashboard | **Partly.** The emerald column and card style are done; the revenue dashboard needs analytics the API doesn't have. |
| 20 Mobile | Matched: welcome hero, Continue learning card, pill buttons, tab bar, Playfair and Inter. |

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Formatting (`pnpm format:check`) | clean for every tracked file. Expo's git-ignored `expo-env.d.ts` is flagged only on a machine that has run the dev server. |
| Lint, types and tests, all packages except mobile (15 tasks) | all passed: web 119, admin 28, domain 87, design tokens 73 (14 new), API client 14, logger 6 |
| Web and admin production builds; web bundle budgets | build; all within budget (dashboard 404 of 410 KB) |
| Mobile lint, types, tests; `expo install --check`; Android export | clean; 61 passed; dependencies match the SDK; exports (11 MB bundle, six font files) |
| Dark mode in the browser | dashboard cards, the progress overview and achievements, through a temporary sample-data page in both themes |

### Not verified, and why

- **Signed-in pages against the live API.** Docker Desktop shows an error dialog on start and
  stops the engine, so local Supabase and the API could not run. Phases 3–9 were checked with
  sample data in the browser and by the component tests. Rerun the checks with a real account
  once Docker works.
- **The backend test suite.** It wasn't rerun: no backend code changed in the redesign, and
  its integration tests need the database.
- **Devices.** Neither an Android phone nor an iOS build has been tried.

## UI phase 8: mobile app

The eighth UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with the reference's phone screens. No backend changes.

### What was built

- **Brand and controls:**
  - The flag coin and wordmark, which also appear on the auth screens.
  - Pill buttons, with a gold `stamp` variant.
  - Cards with 18px corners and a soft shadow.
  - A taller tab bar, with the current tab on sage.
- **Welcome:**
  - An emerald hero with the flag, the headline and the Neuschwanstein photo (a 1000px,
    130 KB copy of the approved Unsplash photo).
  - The route chooser, and a gold "Create account" button.
- **Home:** an emerald "Continue learning" card (the lesson worked on last, or the next one),
  a new greeting line and a round notification button.
- **`useLesson(id, enabled)`** on mobile, as on the web.
- **Fonts:** Playfair Display and Inter replace Archivo and Archivo Narrow on mobile. Both
  packages were installed with approval: `@expo-google-fonts/playfair-display` 0.4.2 and
  `@expo-google-fonts/inter` 0.4.2. The app loads Playfair 600 and 700, and Inter 400–700.
  The Archivo packages are removed, and the wordmark now uses the heading face.

Found and fixed while checking:
- The welcome photo ignored its height class on the web target, so it now has an explicit
  size.
- During phase 7 the admin app's generated `tokens.css` had been reformatted by Prettier,
  which run from inside `apps/admin` misses the root ignore file. That broke the
  generated-file check, so the file was regenerated.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Mobile tests, lint, types | 61 passed; clean |
| Design tokens (including the generated-file checks) | 59 passed |
| Browser (Expo web target at 375×812) | welcome screen: hero, photo, route chooser, the gold and outline buttons |

### Known issues and limits

- **Signed-in screens not seen.** Home, the tutor, vocabulary and progress need the API, and
  Docker Desktop still fails to start, so they were not looked at on screen. They are covered
  by the component tests.
- **Not yet on a device:** neither an Android phone nor an iOS build.

## UI phase 7: plans, settings and the admin app

The seventh UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)),
on `feature/ui-redesign`. No backend changes; checkout, cancellation, refunds, password change
and account deletion behave as before.

### What was built

- **Plans:**
  - Plan cards in the new style; the price is split visually but reads as one line.
  - An emerald ring on the current plan.
  - The landing page's prices got the same readable spacing.
- **Plan and billing:** the shared title block and card style.
- **Settings:** a section menu, a profile card (initials, name, email, target level, "Edit
  profile") and each section as a card.
- **Admin app:**
  - The emerald navigation column with the flag mark and a gold edge on the current page.
  - Larger Playfair page titles and the card style across its pages.
  - `ThemeToggle` accepts a class so it can sit on the dark column.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (the plans test now matches the price as one line), lint, types | 119 passed; clean |
| Web production build and bundle budgets | builds; all within budget (plans 397 of 410 KB) |
| Admin tests, lint, types, production build | 28 passed; clean; builds |
| Browser at 1280×900 | plans and settings through temporary sample-data pages; the admin column through a temporary page (the admin proxy let it through only during the check, then was restored unchanged) |

### Known issues and limits

- **Not checked against the live API.** Docker Desktop still fails to start.
- **No admin dashboard with revenue.** The reference shows one; the API has no revenue
  analytics. It is listed under "Decisions needed".
- **No "Most popular" badge.** Nothing measures which plan is most popular, so the badge is
  left out.

## UI phase 6: exams, progress and achievements

The sixth UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with screens 14–16 of the reference. No backend changes.

### What was built

- **Examination Centre:**
  - An emerald hero for the chosen exam (photo, length, papers, "See the papers"), placed
    before the plan form.
  - "Practice by skill" from the exam's real modules.
  - The card style throughout the exam components.
- **Your progress:** a new overview row:
  - A level ring: lessons done against all the lessons up to the target level.
  - Skill bars.
  - A seven-day practice-minutes chart, with the daily goal as a line.
- **Achievements:** streak, XP, lessons and level tiles; earned milestones as gold medals and
  those still ahead as dashed outlines.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (2 new: progress overview figures and chart label, achievement tiles and medals, both with axe), lint, types | 119 passed; clean |
| Web production build and bundle budgets | builds; all within budget (progress 393 of 410 KB) |
| Browser at 1280×900 and 375×812 | Examination Centre, the progress overview and achievements, through temporary pages fed with sample data (removed afterwards); no sideways scrolling on phones |

### Known issues and limits

- **Not checked against the live API.** Docker Desktop still fails to start.
- **No exam tabs.** The reference shows Goethe, telc, TestDaF and ÖSD tabs. The exam is chosen
  in the plan form, and only Goethe and telc have papers.
- **No week-on-week change.** The reference shows "+18%" on learning time. The API returns
  only this week's days, so the chart shows those without a comparison.

## UI phase 5: tutor, speaking, listening and writing

The fifth UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with screens 10–13 of the reference. No backend changes, and no
change to how conversations stream, recordings upload or texts are scored.

### What was built

- **Shared title block:** `StudioHeader`, used by AI Tutor, Speaking Lab, Listening Lab and
  Writing Studio.
- **AI Tutor:**
  - Tool and scenario cards.
  - Conversation bubbles: the tutor beside an emerald avatar, the learner on the right in soft
    terracotta, with corrections in a card under the message.
  - A pill composer with a round send button, and the scenario details in a card.
- **Speaking Lab:** the card style throughout, statistics in Playfair, and the model answer on
  sage.
- **Listening Lab:** lesson cards, and a player in a pill with a round emerald play button.
- **Writing Studio:**
  - Task cards.
  - On the task page, a large editor card and the brief as an "Aufgabe" (task) card.
  - On the result page, a gold score ring and gold bars for each criterion.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (1 new: the shared title block, with axe; the tutor, speech, listening and writing suites pass unchanged), lint, types | 117 passed; clean |
| Web production build and bundle budgets | builds; all within budget |
| Browser at 1280×900 and 375×812 | tutor hub, a role-play conversation with a correction, a writing result and the listening hub, through temporary pages fed with sample data (removed afterwards); no sideways scrolling on phones |

Found and fixed while checking: Playfair set the "%" in the score ring oddly, so the label is
now in Inter.

### Known issues and limits

- **Not checked against the live API.** Docker Desktop still fails to start, so pages were
  checked with sample data only.
- **Speaking score bars left out.** The reference shows pronunciation, fluency, grammar and
  vocabulary percentages for speaking. The API doesn't produce these, so they would be
  invented numbers. Writing's criterion bars are real scores and are shown.
- **Not restyled yet:** the speaking recorder, the sentence-by-sentence pronunciation results
  and the tutor's question-and-answer view (`ask-tutor.tsx`). They have the new card style but
  no closer work; phase 9's QA pass will revisit them.

## UI phase 4: grammar, vocabulary and flashcards

The fourth UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with screens 08 and 09 of the reference. No backend changes.

### What was built

- **Grammar Academy:**
  - A search box (matching ignores case, umlauts and ß) and level pills.
  - Topic cards grouped by level, each with an icon, the title in Playfair and a summary.
  - An empty state when nothing matches the search.
- **Grammar topic page:**
  - The explanation, example cards and the drill.
  - A sticky emerald "In short" summary and the lessons that teach the topic. On phones these
    come first.
- **Vocabulary Studio:**
  - A Flashcards pill showing how many cards are due, then "Word lists" and "My collections".
  - Restyled word cards.
  - Search, filters, Study, Collect and collections work as before.
- **Flashcards (the Review page):**
  - Stats and mode pills.
  - A centred card with the word in large Playfair, the meaning with its example, and rating
    pills with icons.
  - The der, die, das cards and keyboard shortcuts are unchanged.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (2 new: grammar search and level filter with axe, topic icons), lint, types | 116 passed; clean |
| Web production build and bundle budgets | builds; all within budget (dashboard 403 of 410 KB) |
| Browser at 1280×900 and 375×812 | Grammar Academy, a topic, Vocabulary Studio and flashcards (showing the meaning), through temporary pages fed with sample data (removed afterwards); no sideways scrolling on phones |

### Known issues and limits

- **Not checked against the live API.** Docker Desktop still fails to start, so pages were
  checked with sample data only.
- **Speaker button left out:** the reference shows a speaker button on a word, but words have
  no recordings in the API.
- **No grammar categories:** the API has none, so the topic icons are only a visual cue taken
  from each topic's slug.

## UI phase 3: dashboard, courses and lessons

The third UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with screens 05–07 of the reference. No backend changes.

### What was built

- **Dashboard:**
  - Greeting with streak and XP pills.
  - A level strip: the current level by name, and the goal.
  - **Continue learning:** an emerald card with the course photo, the next lesson and the
    course's progress.
  - **Today's goal:** a minutes ring, today's tasks worked out from the learner's records,
    then the streak, the week, freezes and milestones.
  - Recommendations or the exam countdown, reviews due, courses and mistakes stay below.
  - The lesson-count tiles went: the same counts are now on the course cards and in Continue
    learning.
- **Course catalogue:**
  - "All levels" and level pills.
  - Course cards with the level in Playfair, its name, the level photo, and lessons done
    against the total.
  - Levels without a course appear as dashed "Not published yet" cards.
- **Course page:**
  - An emerald header with chapter, lesson and hour counts, a progress ring and Start or
    Continue.
  - A roadmap of chapters on a vertical line, with each lesson's status and "Up next".
- **Lesson workspace:**
  - A sticky outline ("Lesson 3 of 4", then the lesson's parts, with the current part
    following the scroll). It becomes a sideways row on phones.
  - A Lernziel card for the objective.
  - An emerald completion card with Next lesson.
- **Smaller changes:**
  - `useLesson(id, enabled)`.
  - `ProgressRing` gains `valueText`.
  - `PhotoPanel` gains `decorative`.
  - `lib/levels.ts` adds level names and one photo per level.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (4 new: today's tasks, level strip, lesson parts ×2; the Today's goal tests still pass with the ring), lint, types | 114 passed; clean |
| Web production build and bundle budgets | builds; all within budget (dashboard 404 of 410 KB, landing 294 of 300) |
| Browser at 1280×900 and 375×812 | dashboard, catalogue, course page and lesson workspace, through temporary pages fed with sample data (removed afterwards) |

Found and fixed while checking:
- The level was shown twice before course titles, which already start with it.
- At the end of a lesson the outline didn't mark Finish.
- On phones the outline took a whole screen, and then made the page scroll sideways.

### Known issues and limits

- **Not checked against the live API.** Docker Desktop shows an error dialog on start and
  quits, so local Supabase and the API couldn't run. The pages were checked with sample data
  in the browser and by the component tests, but not with a real signed-in learner.
- The outline can't tick individual parts: the API records only whole lessons. Parts are
  ticked once the lesson is completed.
- The dashboard is 6 KB under its JavaScript budget.

## UI phase 2: landing, sign-in and onboarding

The second UI redesign phase ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on
`feature/ui-redesign`, compared with screens 01–03 of the reference.

### What was built

- **Landing page:**
  - A header with section links.
  - A Playfair hero ("Learn German with clarity, confidence and joy"), with a photo slot behind
    a wave edge and three highlights.
  - The route chooser, eight practice areas, the A1 and A2 courses and an emerald exam panel.
  - Live pricing from `GET /v1/billing/plans`. It loads after the page, which keeps the landing
    page within its JavaScript budget.
  - Explanation languages, a closing call to action and an emerald footer that credits the
    photos.
  - The legal pages now use the same header and footer.
- **Honest copy:** the reference claims "A1–C1" and "TestDaF", which aren't true yet. The page
  says A1 and A2, Goethe and telc instead.
- **Sign-in and sign-up:**
  - One card with a photo panel, icons in the fields and 44px controls.
  - "Continue with Google" is built on Supabase OAuth, but stays hidden until
    `NEXT_PUBLIC_GOOGLE_SIGN_IN=true` (see "Decisions needed").
  - "Remember me" is left out, because sessions always persist.
- **Onboarding:**
  - A photo panel with a wave edge.
  - A numbered stepper: Goal, Level, Exam, Preferences.
  - Goal tiles with icons, the usual level and a check mark. They are still a radio group,
    with visible focus and the step announced to screen readers.
- **Photo slots:** `PhotoPanel` and `lib/photos.ts`. Until a photo is added, each slot draws an
  illustrated town in the emerald palette.

### Photos

Approved and downloaded on 6 December 2026. The first choices are in `apps/web/public/photos`
(landing 2000×1334, sign-in 1600×2400, onboarding 1600×2235), credited in the footer. For
onboarding the Monschau photo was used, because it is portrait and her face is not shown. All
are from Unsplash, under the Unsplash License (free to use, no credit required); each was
checked on its photo page, and none is Unsplash+.

| Slot | Used | Alternative |
| --- | --- | --- |
| Landing hero | Neuschwanstein in autumn, Praneeth Peiris ([page](https://unsplash.com/photos/neuschwanstein-castle-surrounded-by-autumn-trees-and-mountains-zJfw38yJTgg)) | Neuschwanstein in golden light, Luca Cavallin ([page](https://unsplash.com/photos/neuschwanstein-castle-perched-on-a-hill-under-blue-sky-NAmi0YLvxSM)) |
| Sign-in | Berliner Dom from the Spree, Nikita Pishchugin ([page](https://unsplash.com/photos/a-boat-traveling-down-a-river-in-front-of-a-large-building-wvglER65e1I)) | Berliner Dom in autumn, Anthony Reungère ([page](https://unsplash.com/photos/berlin-cathedral-berlin-sjUufQqEnHI)) |
| Onboarding | A woman by the river in Monschau, Kayla ([page](https://unsplash.com/photos/woman-sitting-on-bridge-F5fXGkCKDKE)) | A traveller with a backpack above Heidelberg, Jacob Thomas ([page](https://unsplash.com/photos/a-woman-with-a-backpack-looks-out-over-a-city-ftUfUI3Qhg4)) |

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Web tests (4 new: pricing from the catalogue and its error state, goal tiles, Google sign-in off by default), lint, types | 110 passed; clean |
| Web production build and bundle budgets | builds; all within budget (landing 294 of 300 KB, sign-in 378 of 400) |
| Browser at 1440×900 and 375×812, light and dark | landing (every section, live pricing), sign-in, sign-up, onboarding (through a temporary page, removed afterwards: choosing a goal, the stepper, step two) |

Found and fixed while checking:
- Prices wrapped inside the cards; the amount and the period are now set apart.
- Live pricing put the landing page 68 KB over its JavaScript budget; it now loads after the
  page.

### Known issues and limits

- **Placement test** (reference screen 04): not built. It needs questions and scoring in the
  backend. Onboarding still asks learners for their current level.
- **No separate public pages** for features, courses, pricing, about, contact or FAQ. The
  header links go to the landing page's sections, and a contact form needs a decision on where
  messages go.
- **Onboarding wasn't checked with a real new account in the browser**: that needs a new
  Supabase user. It was checked through a temporary page that renders the same flow, and by
  the component tests.

## UI phase 1: design system and app shell

The first of nine UI redesign phases
([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)), on `feature/ui-redesign`, from
the approved UI reference.

### What was built

- **Tokens:** the reference palette (emerald, dark emerald, ivory, terracotta, champagne gold,
  sage) in `packages/design-tokens`, with new roles for the emerald column (`sidebar-*`) and
  terracotta, soft emerald-tinted shadows, and a matching dark theme. Two text colours were
  deepened slightly to pass WCAG AA (secondary text and small terracotta text). Generated into
  web, admin and mobile.
- **Fonts:** Playfair Display for titles and display figures (with lining figures), Inter for
  the interface, in web and admin. Mobile keeps Archivo until phase 8.
- **Components:** Button (new `stamp` and `terracotta` variants), Card (`muted` and `emerald`
  variants), Badge, Progress (tones); new ProgressRing, IconTile, Stat and Kbd
  ([UI_COMPONENTS.md](UI_COMPONENTS.md)).
- **App shell:** the emerald navigation column with the reference's twelve destinations and a
  practice-record group, the upgrade panel for free-plan learners, a top bar with search,
  notifications and the account menu, a bottom bar and an emerald menu sheet on phones, and a
  new logo (flag coin and Playfair wordmark).
- **Search:** pages, courses, grammar topics and words (`/v1/vocabulary?q=`), with Ctrl+K, ⌘K
  or "/"; a word opens the Vocabulary page with the search filled in.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Design tokens (contrast in both themes, generated files) | 59 passed (16 new contrast pairs) |
| Web tests (6 new), lint, types | 106 passed; clean |
| Web production build and bundle budgets | builds; all pages within budget (dashboard 394 of 410 KB) |
| Admin, mobile, domain tests | 28, 61 and 87 passed |
| Browser (1440×900 and 375×812, light and dark) | shell, navigation, search with grammar and word results, Enter opening the Vocabulary page with the word, menu sheet, bottom bar, admin pages; no console errors |

Found and fixed while checking: Playfair's old-style figures (now lining); the flag coin
rendered square because of a duplicated SVG clip path id (now rounded with CSS); long search
results overflowed the dialog; the bottom bar read the path outside Suspense, which broke the
production build.

### Known issues and limits

- **Pages keep their old layouts** inside the new shell until their phase; they already use the
  new colours and fonts.
- **No photography** yet: a decision is needed (DEVELOPMENT_ROADMAP.md, "Decisions needed").
- **Mobile** has the new colours but still Archivo and the old layouts (phase 8).
- **Admin** has the new colours and fonts but its old shell (phase 7).

## After phase 20: account deletion and source maps

The two launch items left in the codebase after phase 20 ([LAUNCH.md](LAUNCH.md)). Also on
`feature/launch`.

### What was built

- **Account deletion** (DPDP right to erasure, a launch blocker):
  - Learners: **Delete account** in Settings on the web and under Me on Android. The app shows
    what happens (plan and renewal, invoices kept, no refund by deleting), asks for the word
    DELETE, then signs out; Android also removes downloaded chapters and queued answers.
  - Support: **Delete account** in the support console for an emailed request, with a reason and
    the user ID pasted again, recorded in the audit log. New permission `users:delete` (support,
    admin).
  - One service for both (`modules/ops/account.py`): refuses staff accounts; cancels a web
    renewal at the provider; waits for a Google Play plan to be cancelled in the store; deletes
    the rows (cascade), keeps a tombstone of the random ID, deletes the Supabase sign-in user
    (rolled back if that fails), then the recordings.
  - GST invoices are kept for tax law, with their links to the user and payment cleared.
  - A token issued before the deletion gets `401 account_deleted` instead of a new empty
    account.
  - The privacy draft now describes in-app deletion.
- **Source maps for web and admin**: the image builds upload browser source maps to Sentry
  (debug IDs, `@sentry/cli` 3.8.3 via `npx` in the build) and delete them, when the deploy
  workflow has `SENTRY_AUTH_TOKEN` (a BuildKit secret), `SENTRY_ORG` and `SENTRY_PROJECT_WEB`;
  without them no maps are made.

### Database changes

Migration `0017`: `identity.deleted_accounts` (deny-all RLS), and `billing.invoices.user_id` and
`payment_id` nullable with `ON DELETE SET NULL`. Upgrade, downgrade and re-upgrade were run;
`alembic check` reports no drift. The downgrade refuses while invoices of deleted accounts
exist.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy | clean (199 source files) |
| Backend (6 new integration tests) | 653 passed, 21 skipped (live AI tests without keys); two permission and gate registries updated for the new routes |
| Web (3 new), lint, types, bundle budgets | 99 passed; clean; all pages within budget |
| Admin lint, types, tests | clean; 28 passed |
| Mobile (3 new), lint, types | 61 passed; clean |
| Supabase helper against the local sign-in service | user created, deleted (then 404), deleting again counts as done |
| Live local API | preview, wrong confirmation refused (400), deletion 204, then `401 account_deleted`; logs hold no personal data |
| Browser | web dialog shows the staff refusal; Android screen (Expo web) and the admin dialog render, the admin button stays disabled until the ID is pasted (no real account deleted) |
| Web image build without a token | builds; upload skipped; no browser `.map` files in the image |
| Web build with `SOURCE_MAPS=true` | 74 maps for 76 chunks |

### Known issues and limits

- **Not run against Sentry**: no Sentry account yet, so the upload itself (inject and upload) is
  untested; the guard and skip paths are.
- **Android source maps not uploaded**: they come from the Gradle release build and need the
  Sentry Expo plugin and EAS Build (docs/LAUNCH.md).
- **The full deletion click-through wasn't done in the browser**: the browser pane was signed in
  to existing local accounts, which were left alone. The web and Android success paths are
  covered by component tests and the live API run.
- **Local runs keep the Supabase user** (no service key locally); staging and production have
  it.
- **Legal questions** on invoice retention, the deletion deadline for emailed requests and the
  no-refund wording are in LEGAL_REVIEW.md.

### Next recommended task

Outside the codebase (DEVELOPMENT_ROADMAP.md): Phase 0 validation, then staging (AWS account,
Terraform apply, Supabase and Sentry projects). In the codebase: B1 content and more exam papers
as teachers write and review them.

## Phase 20: commercial launch preparation

Full descriptions: [LAUNCH.md](LAUNCH.md) (gates, closed beta, scheduler, error reporting,
legal drafts), [DEPLOYMENT.md](DEPLOYMENT.md) (infrastructure and deploys),
[LEGAL_REVIEW.md](LEGAL_REVIEW.md). Decisions by the owner: Terraform and continuous deployment
written and validated but never applied (no AWS account); legal pages as drafts marked for
review, written from what the product does; invite codes and in-app feedback for the closed
beta; Sentry wired in but off until a DSN is set.

### What was built

- **Launch gates tracked honestly**: all eight PRD gates with their status. None is met; gates
  7 and 8 are partly ready; the rest need people and evidence outside the codebase.
- **Closed beta**: invite codes per cohort (hashed, shown once, revocable, rate-limited); the
  runtime switch Invite code required, which gates learners (never staff) except for two
  reviewed routes; invite screens on web and Android before onboarding; Send feedback from
  every web page and the Android Me tab, with a triage queue in the admin app; beta cohorts on
  the Analytics page.
- **Scheduler**: one process for the hourly jobs (reminders and weekly summaries, billing,
  recording purge) and the monthly calibration, with a Redis lock per job and slot, a
  heartbeat, and `--once`/`--list`.
- **Crash and error reporting**: Sentry in the API, scheduler, web, admin and Android, off
  without a DSN; minimal data collection configured in each SDK plus a scrubber on every
  report; the browser SDK loads lazily (landing page +1 KB).
- **Legal drafts**: privacy policy, terms of use, cancellation and refunds, and how DeutschAI
  uses AI, with a draft banner and highlighted placeholders, linked from the landing page,
  sign-up, the payment dialog and the Android Me tab.
- **Deployment** (written by a parallel agent, reviewed here): Terraform for AWS ap-south-1
  (network, ECS Fargate services for API, scheduler, web and admin, a migration task, ALB,
  CloudFront with WAF, Valkey, S3 buckets with lifecycle and Object Lock, KMS, Secrets Manager
  names, ECR, alarms, GitHub OIDC role) for staging and production; web and admin Dockerfiles;
  a deploy workflow (staging on every push to main, production by approval with the same API
  image); a Terraform job in CI.
- **Backend for deployment**: `DEUTSCHAI_OBJECT_STORE=s3` lets production use the task role
  instead of static keys; `DEUTSCHAI_CLIENT_IP_HEADER` takes the learner's address from
  CloudFront for per-IP limits (SECURITY.md F-04).

### Database changes

Migration `0016` adds `identity.invites`, `identity.invite_redemptions` and `quality.feedback`
(deny-all RLS). Upgrade, downgrade and re-upgrade were run on the local database and upgrade on
the test database; `alembic check` reports no drift.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (185 files) | clean |
| Backend tests (new: scheduler timing, locks and failures; every job against a real database; the invite gate end to end; feedback and its export; beta cohorts; only two routes skip the gate; client IP from CloudFront; object store without keys; error-report scrubbing on a real captured event) | 647 passed, 21 skipped (live AI tests without keys) |
| Migration `0016` up, down, up; `alembic check` | clean |
| API client regenerated | updated for the new endpoints and fields |
| Domain | 87 passed |
| Web typecheck, lint, tests (new: invite screen, feedback dialog, the four legal pages with axe; the error-report scrubbers) | clean; 96 passed; production build within the budgets (landing 287 KB, sign-in 372, overview 389, progress 385, plans 392) |
| Admin typecheck, lint, tests, production build | clean; 28 passed |
| Mobile typecheck, lint, Jest (new: web URL config, crash-report scrubbing), Android Metro bundle | clean; 58 passed; bundle exported |
| Terraform 1.17.2 `fmt -check` and `validate` (staging and production) | clean; both valid (AWS provider 6.75.0), after the changes made here |
| Docker images (by the infrastructure agent) | web and admin built, served 200 with their security headers as a non-root user |
| Browser (local) | legal pages signed out; feedback sent from the web app and triaged in admin; an invite created and revoked with its reason in the audit log; Settings and Analytics load; no CSP violations |

Found and fixed during the work:

1. **The web menu was cut off on short screens** (pre-existing): below about 700 px the menu
   sheet ended at "Plan", so settings and sign-out could not be reached. The navigation now
   scrolls.
2. The role matrix test caught the two new permissions; OPERATIONS.md and the test now list them.
3. This Sentry generation collects user data, headers and bodies by default; every SDK is now
   configured to collect none, besides the scrubbers.
4. `@sentry/cli` wanted to run an install script that downloads a binary; it is now explicitly
   disallowed (only source-map upload needs it).

### Known issues and limits

- **No launch gate is met.** See LAUNCH.md for what each needs.
- **Account deletion is missing** in the apps and the admin tool (DPDP); a launch blocker.
- **Never deployed**: the Terraform has not been applied and the deploy workflow has not run.
- **Not checked on a device**: the Android invite, feedback and crash-reporting changes were
  tested with Jest and the Metro bundle only; the new native Sentry module needs a new
  development build.
- **No Sentry account**: reporting stays off; source maps are not uploaded.
- Legal pages are drafts with placeholders; the invite screen was verified by component tests,
  since the local account is staff.

### Next recommended task

All roadmap phases are built. Next comes launch execution with the owner: staging deployment,
account deletion, the legal review, the penetration test, Phase 0 validation, content and
examiner sign-off, then the closed beta.

## Phase 19: production-readiness audit

Full descriptions: [SECURITY.md](SECURITY.md), [PERFORMANCE.md](PERFORMANCE.md),
[QA_TEST_PLAN.md](QA_TEST_PLAN.md). Decisions by the owner: an internal OWASP ASVS Level 2
review with fixes (the independent penetration test stays a launch gate); dependency and
secret scanners run now and added to CI; a built-in load script with a query review; a QA test
plan with a scripted browser pass.

### What was done

- **Security review**: assets, a STRIDE threat model per surface (learner API, staff API,
  payment webhooks, web and admin, mobile, AI providers, supply chain, data protection), the
  ASVS 4.0.3 Level 2 chapters and MASVS walked with a status for each, and a risk register of
  what stays open.
- **Fixed** (S-01 to S-08): security headers on the API (nosniff, frame denial, referrer
  policy, permissions policy, CSP, `no-store` for signed-in requests, HSTS in staging and
  production) and a Content-Security-Policy with headers on the web and admin apps; bodies over
  25 MB refused before they are read; Redis rate limits on checkout, checkout confirmation,
  sandbox completion, cancellation, refunds, payment webhooks (per IP), product events, consent
  changes, AI reports, push devices and staff exports, answered with 429 and `Retry-After`; the
  API schema and docs not served in production; a CORS wildcard refused at start-up; Android
  backups off; release app builds refuse a plain-HTTP API.
- **Scanners**, run on the whole repository and added to CI as the `security` job: pnpm audit
  (fails on high or critical), pip-audit, gitleaks over the full history (pinned release,
  checksum verified; eight false positives allowlisted narrowly).
- **Authorisation sweep**: a test lists every route that needs no signed-in user; there are
  five, all public by design (plans, billing states, payment webhooks, app config, signed
  audio links).
- **Performance**: a load script of the learner's main screens; signing in on each request now
  reads first and writes only for new users or a `last_seen_at` more than 5 minutes old (two
  statements and a commit fewer per request); plan meters in two grouped queries (the plan page
  from 19 to 7 statements); the landing page stops loading the sign-in client (354 → 285 KB
  gzip). At 50 local learners p50 fell from 32 to 15 ms and p90 from 119 to 68 ms. Per-page
  JavaScript budgets for the web app, checked in CI.
- **QA**: the test plan (automated suites, 16 manual journeys mapped to the PRD modules, device
  and browser matrix, accessibility checks, entry and exit criteria, defect priorities) and a
  browser pass over every learner and admin page under the new policies. New axe and content
  tests for plans, billing, consent and progress components.

### Tests run (6 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (181 files) | clean |
| Backend tests (6 new unit: the public-route list, API headers and CSP, the request size cap, production hiding the schema and sending HSTS, the rate limiter with a working and a broken Redis, the CORS wildcard) | 635 passed, 21 skipped (live AI tests without keys) |
| API client regenerated | no change (the rate limits don't alter the schema) |
| Domain | 87 passed |
| Web typecheck, lint, tests (5 new: axe and content checks for plans, billing, consent, the week card, mistake and mock trends) | clean; 87 passed; production build within the budgets (landing 286 KB, sign-in 371, overview 383, progress 380, plans 387) |
| Admin typecheck, lint, tests | clean; 28 passed |
| Mobile typecheck, lint, Jest (1 new: release builds refuse HTTP) | clean; 55 passed |
| Scanners | pnpm audit: no high or critical (2 moderate in Expo build tooling); pip-audit: none; gitleaks: no secrets |
| Load script (local, 2 workers) | 10, 50 and 100 learners before and after the changes (PERFORMANCE.md) |
| Browser (local API) | every learner and admin page loaded with all API calls 2xx and no CSP violations; listening audio played under the new policy |

Found and fixed during the work:

1. The rate limiter first keyed on Python's `hash()`, which differs between processes; it uses
   SHA-256 now.
2. Shared web providers imported the API error class through the module that also creates the
   Supabase client, pulling it into the landing page.
3. An exam-plan test used the machine's local date while the server counts in UTC, so it failed
   between midnight and 05:30 in India; it uses the UTC date now.

### Known issues and limits

- **No external penetration test yet**: the launch gate (F-01). The open risk register in
  SECURITY.md lists the rest: MFA on the hosted Supabase projects, inline scripts in the CSP,
  trusted proxy headers for rate-limit IPs, Supabase Auth settings, Expo tooling advisories.
- **Numbers are from one laptop**: capacity for 5,000 concurrent learners (X-NFR-20), timings
  on a mid-range phone over 4G (X-NFR-01) and AI latencies (X-NFR-02) must be measured on
  staging.
- **Not covered by the browser pass**: Android on a device, AI journeys with live providers,
  Safari, Firefox and Edge, a screen-reader pass, staff MFA end to end. The admin app has no
  automated accessibility tests (F-06).
- Motivation and insights read a learner's whole history; a daily rollup or short cache will be
  needed as history grows.

### Next recommended task

**Phase 20, commercial launch preparation.** Before it can finish: the external penetration
test, legal review of the privacy policy, terms and consent wording, a staging stack for the
load and device measurements, and real beta feedback.

## Phase 18: business intelligence and product analytics

Full description: [ANALYTICS.md](ANALYTICS.md). Decisions by the owner: first-party analytics
in Postgres (no third-party SDK); KPIs from the service's own records, extra product events
only with opt-in consent; P0 scope (ANL-FR-01 to 07); a new Product analyst role.

### What was built

- **Launch KPIs** (PRD section 18) computed from records each module already keeps, read
  through new public aggregate functions (ADR-001): onboarding completion, activation, D1/D7/D30
  retention, production practice, AI report rate, AI cost ratio, checkout completion,
  free-to-paid, refund rate, mock calibration, weekly and monthly actives, AI cost per active.
  Metrics outside the product (NPS, sponsors, CAC payback, ready-learner pass rate) are listed
  with their source. Each is judged against the PRD's success and stretch targets.
- **Metrics dictionary** in code (served to the admin app) and in ANALYTICS.md, kept in step by a
  test (ANL-NFR-03).
- **Admin Analytics**: the KPIs by group, an activation funnel, retention cohorts by sign-up
  week, use of each area, product events and consent counts; 7, 30 or 90 days; learners only
  (staff left out); figures from fewer than `analytics_min_group` learners hidden (10 by
  default, at least 5 in staging and production); every opening audited. New **Product
  analyst** role (`analytics:read`, `ai:read_usage`); finance also gets `analytics:read`.
- **Product events** (ANL-FR-06): eight events for what records can't show (onboarding steps,
  areas opened, paywall views, plan chosen, notifications opened, quota messages, weekly summary
  opened). Every property is an enumerated value or a short code; a test walks the published
  schema to prove no field can carry free text. Stored only with consent, under a random
  analytics ID; withdrawing consent deletes them, account deletion removes them, and the data
  export includes them. Apps keep events from before a decision in memory and send them only
  if the learner then allows it.
- **Consent**: asked once on the web dashboard and Android home, changeable in Settings, with
  what is and isn't collected.
- **Weekly summary** (ANL-FR-05): Monday from 09:00 local time, outside quiet hours, for learners
  active in the last two weeks: minutes against the plan, active days, lessons, texts and spoken
  answers, milestones, next week's focus and days to the exam; in the app and as a push; on by
  default, off in reminder settings; sent by the hourly reminders job.
- **Progress** (ANL-FR-01 to 04): this week against the plan and last week; the five most
  frequent mistake types with their two-week trend and a practise link; mock exam results over
  time labelled as practice estimates. Android shows the weeks and the mistake trends.

### Database changes

Migration `0015` adds `analytics.subjects`, `analytics.consents` and `analytics.events` (deny-all
RLS), `engagement.reminder_settings.weekly_summary`, and `product_analyst` to the role check.
Upgrade, downgrade and re-upgrade were run on the local and test databases; `alembic check`
reports no drift.

### Tests run (5 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (179 files) | clean |
| Backend tests (17 new unit: no free text in the event schema, taxonomy, dictionary matches the docs, all section 18 metrics, target direction, minimum group in shared environments, weekly wording; 13 new integration: consent and intake, schema refusals, pseudonymous storage with export and deletion, access and audit, KPIs, funnel and cohorts on seeded learners, hidden small groups, weekly summary on demand and on Monday, the 50-mistake error profile) | 629 passed, 21 skipped (live AI tests without keys) |
| Migration `0015` up, down, up (local and test databases); `alembic check` | clean |
| Domain (mistake trends, plan lines) | 87 passed |
| Web typecheck, lint, tests (consent gating in the event client; the weekly-summary setting) | clean; 82 passed |
| Admin typecheck, lint, tests (navigation for product analysts) | clean; 28 passed |
| Mobile typecheck, lint, Jest (consent gating on the phone) | clean; 54 passed |
| Browser (local API) | the consent question on the dashboard; allowing it, then events arriving as the plans and progress pages opened (only enumerated values stored); turning it off in Settings, which deleted every event and the analytics ID; Progress with this week and last week; the admin Analytics page with every section, figures hidden for too few learners |

Found and fixed during the work:

1. React's development double-run of effects recorded each paywall view twice; page views are
   now tracked once per mount.
2. Two existing tests compared exact response shapes and needed the new fields
   (`weekly_summary`, the mistake trend counts).
3. A schema name clashed with the speaking module's consent models (caught by its test); the
   analytics ones are now `AnalyticsConsentIn` and `AnalyticsConsentOut`.

### Known issues and limits

- **Not enough data to show figures locally**: the dashboards were checked end to end in tests
  with seeded learners; in the browser almost everything is hidden by the minimum group, as
  intended.
- **Ready-learner pass rate** needs readiness ratings kept at exam time (not stored yet).
- **Consent wording** needs legal review for DPDP before launch.
- **Not built**: A/B experiments beyond the practice experiment (ANL-FR-08), predicted ready
  date (ANL-FR-09), shareable report (ANL-FR-10), cohort benchmarks (ANL-FR-11), weekly summary
  by email, export to a warehouse or PostHog, quota messages are not yet tracked in the apps,
  and the Android Progress screen has no mock-exam trend.
- Local only: the test account allowed usage sharing for the browser check and then turned it
  off, so it is recorded as declined; its events were deleted.

### Next recommended task

**Phase 19, production-readiness audit.** Before launch for analytics: legal review of the
consent wording, re-based targets after Phase 0, and a scheduler for the hourly reminders job
(which now also sends the weekly summaries).

## Phase 17: monetisation

Full description: [BILLING.md](BILLING.md). Decisions by the owner: a sandbox gateway plus real
Razorpay and RevenueCat adapters (live test mode when keys exist); limits built and enforced in
code but switched off until prices and copy are approved; invoices from configuration, marked as
specimens until the seller's GSTIN is set.

### What was built

- **Plan catalogue** in the database, edited in the admin app with a reason; a **two-person
  price change** (the proposer can't approve, a database check backs it). Seeded with the PRD's
  indicative plans: Free, Exam Prep Monthly ₹699, Annual ₹4,999, Level Pass ₹9,999 (183 days, no
  renewal), mock oral ₹1,999 and 60 voice minutes ₹199. **No price is approved**; production
  refuses to sell an unapproved price.
- **One entitlement per account** from a live subscription or pass (web or Google Play), a
  support grant, or the free plan.
- **Usage metering** in the tutor (messages and tools), writing (corrections), speaking (tasks
  with feedback and every second of recognised voice), mock exams (sections per exam) and mock
  orals (add-on credits). Day, week and month windows in India time; add-on credits used after
  the allowance; meters with 80% and 100% states on web, Android and admin. While the
  `billing_enforced` switch is on, use beyond the allowance is refused with
  `402 quota_exceeded` before any AI call; it is off, so nothing is refused yet.
- **Payments**: the sandbox gateway (test checkout page; renewals by staff or the jobs; signed
  webhooks); Razorpay (Orders, Subscriptions, Checkout confirmation, refunds, cancel, webhook
  HMAC); RevenueCat for Google Play (Authorization check, product mapping). Every event is
  applied once.
- **Lifecycle**: renewals; failed renewals with 3 days of grace and a push; expiry; reminders 7
  days before annual and 3 days before monthly renewals; **two-tap cancel** keeping access to
  the period end; Google Play subscribers sent to the store.
- **Refunds**: automatic within a plan's window for a first web purchase (annual, Level Pass: 7
  days), otherwise a support queue with notes to the learner; staff refunds with a reason;
  refunds end what was bought (plans, unused credits).
- **GST invoices** per web payment: financial-year numbering, CGST and SGST within the seller's
  state or IGST, seller details from settings, "Specimen - not a tax invoice" until a GSTIN is
  set; a printable page from the Plan page.
- **Screens**: web Plans (contents, price with GST, renewal and cancellation terms in one view),
  test checkout, Plan and billing; Android Plan screen; admin Plans and prices, Refunds, and a
  Plan and billing card on each learner (grants, refunds, test renewals). New permissions
  `billing:manage` (support, finance, admin) and `plans:manage` (finance, admin).
- **Jobs**: `python -m deutschai.billing_jobs` for sandbox renewals, expiry, reminders, stale
  checkouts and a count of events that need attention.

### Database changes

Migration `0014` adds `billing.plans` (seeded), `price_changes`, `checkouts`,
`webhook_events`, `usage_events`, `credits`, `grants`, `refunds`, `invoices` and
`invoice_counters`, all with deny-all RLS; new columns on subscriptions and payments; `sandbox`
in the provider checks. Upgrade, downgrade and re-upgrade were run on the local and test
databases; `alembic check` reports no drift.

### Tests run (5 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (168 files) | clean |
| Backend tests (37 new unit: GST, invoice numbers, India-time windows, meters, quota messages, entitlement choice, seed catalogue, settings guards, sandbox signing, Razorpay signatures, events and API calls, RevenueCat; 18 new integration: purchases, invoices, webhooks applied once, renewal, grace and expiry, cancel, reminders, refunds, credits, enforcement, mock orals, grants, two-person prices, production guard, Google Play, ownership) | 599 passed, 21 skipped (live AI tests without keys) |
| Migration `0014` up, down, up (local and test databases); `alembic check` | clean |
| Billing jobs CLI on the local database | ran, nothing due |
| Domain (prices, terms, meters, account lines) | 84 passed |
| Web typecheck, lint, tests | clean; 79 passed |
| Admin typecheck, lint, tests (navigation for support and finance) | clean; 27 passed |
| Mobile typecheck, lint, Jest (Plan screen, route mapping) | clean; 52 passed |
| Browser (local API, sandbox gateway) | the paywall; buying the annual plan through the test checkout; Plan and billing with meters and invoice `DAI/2627/000001`; two-tap cancel; an automatic refund back to Free; admin Plans and prices with a price proposed and withdrawn; giving and ending a plan on the learner's page; the audit log showing each action with its reason |

Found and fixed during the work:

1. Monthly allowances showed "resets 31 Dec" for a reset at midnight India time on 1 January
   (a UTC date); reset times now come in India time and the apps show the learner's local day.
2. Withdrawing your own price proposal broke the database rule meant only for approvals; the
   rule now applies to approvals, with a test.
3. The shared reason dialog in the admin app kept the previous reason after a successful action,
   so the next reason was appended to it in the audit log (this also affected the phase 16
   screens). It now starts empty each time it opens. One local audit entry from before the fix
   has the joined text.
4. Add-ons that are only bought separately (mock orals) showed as "Used up"; they now read
   "Bought separately".
5. Production settings now need a real payment gateway; tests that build production settings
   were updated.

### Known issues and limits

- **Not run against real providers**: Razorpay test mode and RevenueCat with Play test purchases
  need accounts and keys. The Android purchase screen (Play Billing) is not built; the app shows
  the plan and usage and links to Google Play for store subscriptions.
- **Prices are hypotheses**: none is approved; finance and legal approval are needed before
  launch (SUB-NFR-04).
- **Limits are off**: switch on `billing_enforced` only after approval; usage is counted now.
- **Not built**: plan changes between paid plans (support handles them), Level Pass limited to
  one level, free-tier course gating, invoice email, SMS or email reminders and RBI pre-debit
  notices, provider-side reconciliation, pause, promos and referrals.
- In the browser pane the invoice opens as a download (it blocks script-opened tabs); in a normal
  browser it opens in a new tab. Its content is checked by the integration tests.
- Local only: the local billing tables were recreated after the constraint fix, so the
  browser-test purchase and refund are no longer there; the audit log keeps those actions.

### Next recommended task

**Phase 18, business intelligence and product analytics.** For monetisation before launch:
Razorpay and RevenueCat accounts in test mode, approved prices and copy, seller GST details, the
Android purchase screen, a scheduler for the billing jobs, then switching on enforcement.

## Phase 16: administration and operations dashboard

Full description: [OPERATIONS.md](OPERATIONS.md). Decisions by the owner: the operations core
(not content versioning or CSV import yet), staff MFA enforced everywhere except local
development, and one new role (AI-quality reviewer).

### What was built

- **Audit log**, append-only: every staff change, written in the same transaction as the change
  (none for failed changes), and every opening of a learner's support view. Database triggers
  refuse UPDATE, DELETE and TRUNCATE. Reasons are required for role changes, suspensions, data
  exports and setting changes.
- **MFA for staff**: staff APIs need an `aal2` session (`403 mfa_required` otherwise); the admin
  app enrols an authenticator app or asks for its code before any tool. On by default; it can be
  off only in local development.
- **Users and support**: search by ID, name or role; roles and suspension with reasons; a
  support console that gathers each module's view of a learner (account, learning totals,
  practice and reminders, exam plan, consents, AI reports, billing read-only); a full data export
  for DPDP access requests.
- **Reports on AI answers**: "Report a problem" on tutor answers, writing feedback and
  spoken-answer feedback (web and Android), stored with a snapshot of model, prompt version,
  input and output; a review queue with triage, required resolution notes, fix links and one
  reply that reaches the learner as a notification.
- **Runtime settings** without a release: AI feature switches, AI spend limits, the speech limit,
  streak freezes and the minimum app version; validated by the deployment's rules, reaching every
  server within 30 seconds. Paused features answer with a full sentence, and the learner apps say
  so up front.
- **AI usage** screen; a new **AI-quality reviewer** role; admin navigation by permission; page
  titles for every admin section.

### Database changes

Migration `0013` adds `ops.audit_events` (with its triggers), `ops.config_values` and
`quality.reports`, all with deny-all RLS, and adds `ai_quality_reviewer` to the role check.
Upgrade, downgrade and re-upgrade were run; `alembic check` reports no drift.

### Tests run (5 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (166 files) | clean |
| Backend tests (13 new unit: permission on every staff route, role matrix, runtime validation, audit redaction; 8 new integration: audit, immutability, MFA, user search, settings, support and export, report queue) | 544 passed, 21 skipped (live AI tests without keys) |
| Migration `0013` up, down, up; `alembic check`; UPDATE, DELETE and TRUNCATE on the audit table refused | clean |
| Admin typecheck, lint, tests (MFA step, navigation by permission) | clean; 26 passed |
| Web typecheck, lint, tests (report dialog with axe) | clean; 79 passed |
| Mobile typecheck, lint, Jest (report button) | clean; 48 passed |
| Domain | 78 passed |
| Browser (local API, test account as admin) | user search and the support console with real data; a report sent from a spoken answer on the web, triaged and answered in the admin app; the audit log showing those actions; the AI tutor paused in Settings, the learner's request refused with the full message and the tutor pages warning up front, then reset; reminder settings saved and reloaded both ways |

Found and fixed during the work:

1. A saved report was returned before its server-set timestamp was reloaded (500 on triage);
   rows are now refreshed after commit.
2. Test settings inherited the new local-development MFA switch from `.env`, which would have
   hidden a missing MFA check; tests now pin MFA on.
3. The speech daily-limit test changed the settings object directly; it now uses the
   configuration console, as staff would.
4. The paused-feature message showed only "It will be back soon"; the message now names the
   feature in one sentence, and pages warn before the learner starts.
5. Every admin page was titled "DeutschAI Admin" (a screen-reader problem); each section has its
   own title now.
6. A new schema name clashed with an existing one in the API description (caught by its test).
7. **A correction to the phase 15 report**: it said the test account's reminders were set back
   to Daily, but that save never reached the server (a mis-aimed click in my check, not a product
   bug; the form was re-tested both ways and works). The setting is Daily again.

### Known issues and limits

- **MFA not run end to end** in the browser: enforcement is off locally, and the local Supabase
  stack needs a restart to allow TOTP. The decision logic and the API check are tested.
- **Email search** needs `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY`; without it support finds people by
  ID or name.
- **Low-confidence AI outputs** are not added to the report queue automatically.
- **Not built** (PRD M14): content versioning, scheduled publishing and rollback; CSV import and
  export; translation management; exam reviewer and localisation editor roles; notification copy,
  plans and prices in the configuration console; sponsor administration.
- **Production set-up**: run the API as a database role that does not own `ops.audit_events`.
- Local only: the test account was given the admin role directly in the local database (outside
  the audit log, on purpose, to test the staff screens); one row labelled "test" from the
  immutability check stays in the local audit log.

### Next recommended task

**Phase 17, monetisation.** Before launch: enable TOTP on the hosted Supabase projects and enrol
every staff member, and configure the service key for email search.

## Phase 15: gamification and full UX audit

Full description: [MOTIVATION.md](MOTIVATION.md). Decisions by the owner: minutes counted from
completed work, P0 features only, the UX audit on web in the browser and mobile in code.

### What was built

- **Daily goal** (5 to 60 minutes) counted from completed work: lessons, answers, reviews,
  writing, speaking, tutor messages, mock time and listening. Every module reports daily counts
  through its public interface; the engagement module applies the rules.
- **Streak** of days with the goal met, with 2 free freezes a month used automatically, a
  neutral restart message, and a goal history so a new goal never rewrites past days.
- **XP** weighted towards writing, speaking, rewrites and mocks, with daily caps on easy work.
- **Exam countdown** with the phase, readiness per module and today's three tasks.
- **12 milestones**, awarded once with a notification and a toast; a milestones page.
- **Reminders**: chosen time, quiet hours, at most one a day (or every third day), "fewer
  reminders" in one tap, and one message per day by priority (exam countdown, streak, reviews,
  goal). Runs hourly from `python -m deutschai.reminders`.
- **Offline work credited on its day**: exercises and lesson completions synced from a phone now
  keep the time they happened.
- **Web**: Today panel and countdown on the dashboard, `/achievements`, a Reminders settings
  section, links and "Fewer reminders" on notifications, one streak everywhere.
- **Android**: the same on the home tab, a Milestones screen, reminder settings, notification
  links, and the goal streak in History.

### UX audit (web in the browser at desktop and phone width; mobile in code)

| # | Finding | Fix |
| --- | --- | --- |
| 1 | Web notifications ignored their link, so a reminder couldn't open reviews or exams | titles link to the page |
| 2 | Mobile opened server links as web paths (`/lessons/…`, `/exams/papers/…`, `/tutor/ask`, `/settings`): "not found" screens | one mapping to mobile routes, used for recommendations and notifications |
| 3 | Mobile progress bars weren't exposed to screen readers (5 places) | marked accessible |
| 4 | The exam timer on mobile scrolled out of view during a mock | also shown in the header |
| 5 | `/exams` scrolled sideways on phones (long exam name in the format picker) | columns may shrink; the name truncates |
| 6 | Standalone links on the dashboard and progress page were 21 px tall (WCAG 2.2 asks 24) | 24 px targets |
| 7 | Exams and Milestones had no page title | titles added |
| 8 | Web goal choices (10, 20 …) differed from the PRD and the API | 5, 15, 30, 45, 60 on web and mobile, earlier values kept |
| 9 | Three screens showed an "any activity" streak that could disagree with the goal streak | the goal streak everywhere |
| 10 | The mobile dialog backdrop was announced without a role; the minutes figure as a heading | fixed |

Checked and fine: no other page scrolls sideways at 375 px; one `h1` per page; every control
has a name; radio and checkbox dots are small but their labels are the targets. Automated axe
checks run on the new components in the test suite; loading axe into the live pages from a
CDN was not permitted, so the live pages were checked by hand.

### Database changes

Migration `0012` adds `engagement.goal_history` and `engagement.reminder_settings` (deny-all
RLS) and seeds the 12 milestones. Upgrade, downgrade and re-upgrade were run; `alembic check`
reports no drift. (During the work a failed command chain downgraded the local database to
`0010`, emptying the local `push_devices` and `sync_events` tables; it was brought back to head.
Only local test data was affected.)

### Tests run (5 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (142 files) | clean |
| Backend tests (23 new unit including the 60-day simulation in four time zones; 6 new integration) | 523 passed, 21 skipped (live AI tests without keys) |
| Motivation integration tests run 5 times in a row (an ordering flake in the tests was found and fixed) | stable |
| Web typecheck, lint, tests (axe on the new components) | clean; 77 passed |
| Mobile typecheck, lint, Prettier, Jest | clean; 46 passed |
| Domain tests (streak and phase wording, goal choices) | 78 passed |
| Browser (web, local API, test learner) | dashboard Today panel and countdown with real data, milestones page, reminder settings saved and reloaded, notification link to milestones, phone width on every learner page |
| Android device | not run (emulator checks set aside by the owner) |

### Known issues and limits

- **Ethical-design checklist** (in MOTIVATION.md) checked by engineering only; product and
  design leads must sign it off.
- **English only** for reminder and milestone copy (GAM-NFR-03 asks for every MVP language).
- **Weights untuned**: minutes and XP per activity are first values.
- **No scheduler** for the hourly reminder run; push delivery still off.
- **Computed on each request**; may need caching for long histories. On this machine every API
  call was slow (1 to 4 seconds) because of low free memory, so no timing conclusions were drawn.
- Not built: quests and leagues (P1), cohort challenges and share cards (P2), a plan-derived
  goal.

### Next recommended task

**Phase 16, administration and operations dashboard.** Before launch: sign off the ethical-design
checklist, translate the reminder copy, and run the Android device checks from phase 14.

## Phase 14: Android and iOS completion, offline lessons

Full description: [OFFLINE.md](OFFLINE.md).

### What was built

- **Feature parity on Android.** New tabs: Home, Learn, Practice, Exams and Me. New screens:
  grammar, vocabulary, listening, history, progress, practice sessions, the AI tutor (tools and
  streamed role plays), writing (tasks, editor, feedback), speaking (consent, sentence sets,
  spoken tasks), exam papers and attempts (timed mocks on the server's clock, autosave,
  listening play limits, speaking, results), downloads and settings.
- **Offline lessons.**
  - Chapter packs (`GET /v1/offline/chapters/{id}`) with lessons, exercises, answer keys and
    recordings, a version hash, and a downloads screen with sizes, updates and removal.
  - Offline quizzes give feedback from the keys as a preview; the server re-scores on sync.
  - Reviews work offline for loaded cards; article cards are checked on the phone.
  - Screens seen recently stay readable from a cache saved on the device.
- **Sync.** An outbox of learning events (UUIDv7 ids) in SQLite, uploaded when the network or
  the app comes back and on a back-off; `POST /v1/sync/events` applies each event once, in the
  order it happened, through the online services.
- **Online/offline bar**, showing answers waiting to upload; tapping it uploads at once.
- **Data saver:** downloads on Wi-Fi only.
- **Push, built but not delivering.** Opt-in in Settings, device registration, Android channel,
  daily reminder rules (reviews due; exam in 28, 7 and 1 days) run by
  `python -m deutschai.reminders`, deep links opened from a tapped notification. Delivery is
  off until Firebase and APNs credentials exist; `log` mode records what would be sent.
- **Microphone permission flow**: explained first, with a way to system settings if refused.
- **Update prompt** from `GET /v1/app-config` (`DEUTSCHAI_MOBILE_MIN_VERSION`).
- **iOS:** permissions and microphone text are in place; not built (no Mac or EAS Build).

### Database changes

Migration `0011` adds `learning.sync_events` and `engagement.push_devices`, with deny-all RLS.
Upgrade, downgrade and re-upgrade were run; `alembic check` reports no drift.

### Tests run (4–5 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (138 files) | clean |
| Backend tests (6 new integration, 3 new unit): sync applied once, out of order, attempts resumed, invalid and foreign event ids, packs, push devices, app config, daily reminders with deep links | 494 passed, 21 skipped (live AI provider tests without keys) |
| Migration `0011` up, down, up; `alembic check` | clean |
| Mobile typecheck, ESLint, Prettier | clean |
| Mobile Jest (8 new): outbox and downloads against real SQLite (Node's), offline review answers queued | 35 passed |
| Domain (offline scoring preview, UUIDv7, back-off, Hermes date fallback), web, API client, design tokens, logger; web and admin typecheck | 72, 74, 14, 43 and 6 passed; clean |
| Android development build (`expo run:android`, emulator API 36) | **passes** after a fix: the first attempts failed on Windows' 260-character path limit (see known issues) |
| App start on the emulator | the app opened, then crashed at start: Hermes has no `Intl.RelativeTimeFormat` (see found and fixed); after the fix it opens to the welcome screen |
| On the emulator: sign-in, downloads, airplane mode, sync, audio, recorder, notification deep link, update prompt | **not run** (the owner asked to stop the emulator checks) |

Found and fixed:

1. **Crash at start on Android.** `packages/domain/src/format.ts` created an
   `Intl.RelativeTimeFormat` when imported; Hermes doesn't have it, so every screen importing the
   domain package failed. Formatters are now created on first use, with an English fallback
   that matches `Intl`'s output (10 cases tested). Jest missed it because Node has full `Intl`.
2. A shared phone kept the previous learner's push token after sign-out; signing out now
   removes it.

### Known issues and limits

- **Windows Android builds hit the 260-character path limit.** CMake names object files after
  the full source path, and pnpm's `node_modules\.pnpm\<package>@<version>_<hash>\...` folders
  push them past 260 characters. The Android SDK's CMake 3.22.1 ships ninja 1.10.2, which ignores
  Windows long-path support (already on here). What made the build pass: a clone at a short
  path (`D:\dai`) with pnpm's flat layout (`nodeLinker: hoisted`), and ninja 1.12.1 (official
  release) copied into the SDK's `cmake.22.1in` (1.10.2 kept as `ninja-1.10.2.exe`).
  Whether ninja 1.12.1 alone is enough in this repo's folder is untested. macOS, Linux and EAS
  Build don't have this limit.
- **Checked on the emulator only up to the welcome screen.** Sign-in, downloads, offline mode,
  sync on reconnect, audio, recording, notification taps and the update prompt are tested in
  unit and integration tests, not by hand on a device.
- **iOS not built** (needs a Mac or EAS Build).
- **Push delivery off** until Firebase Cloud Messaging and APNs credentials exist; reminders
  have no scheduler yet (`python -m deutschai.reminders` must be run).
- **No web outbox** (ADR-014's IndexedDB part) and no download of server changes; devices
  refetch instead.
- **Answer keys are on the device** for downloaded chapters (by design; see OFFLINE.md).
- **Not on mobile:** requesting mock orals and reporting exam results.
- Gradle's first build downloaded the Android NDK, CMake and build tools (several GB) and ran
  with little free memory on this 16 GB machine.

### Next recommended task

**First, run the device checks listed above** on the emulator or a phone. Then **phase 15, gamification and full UX audit.** Before a store release: add Firebase and APNs
credentials and test delivery on real phones, build and test iOS with EAS Build or a Mac, and
try the app on a low-end Android phone on a poor network.

## Phase 13: exam preparation environment

Full description: [EXAMS.md](EXAMS.md).

### What was built

- **Exam formats as configuration.** Four versioned blueprints: Goethe A1, telc A1, Goethe B1
  and telc B1. Each has its modules, parts, items, points, play counts, timed blocks and pass
  rules, and lists which facts were checked on the certifier's page and which are still to
  confirm. No exam logic is coded anywhere else.
- **Practice papers.** Two original A1 papers (Goethe-style and telc-style), each with 30
  listening and reading items, a form, a writing task, three speaking parts and an explanation
  for every item. They are reviewed and published like other content, and only when they match
  their blueprint.
- **Listening voices.** 30 listening texts voiced by five computer voices (the owner's choice),
  labelled on every screen. Recordings now have a purpose, so lessons stay human-recorded.
- **Mocks and practice.**
  - Timed mocks: server-side deadlines, autosave, closing a part at its deadline, parts in the
    exam's order, listening play limits counted on the server, re-sit focus.
  - Untimed practice of any part, with answers, explanations and transcripts.
- **Scoring in code.**
  - Choice and form items are checked directly; raw points are scaled to the certifier's points.
  - Writing is scored on the phase 9 rubrics and speaking from the phase 11 feedback, both
    clearly labelled.
  - Pass rules are applied only when every module they cover is fully scored.
- **Readiness, labelled as a practice estimate.**
  - Per module: the last mock, its trend, a status and the three weakest parts, linked to practice.
  - In the learner model and the recommendations: weekly mocks in the last 28 days, a light final
    48 hours, and reporting the result afterwards.
- **Results and calibration.** Opt-in reported results with consent, verified by support staff
  (never by the learner themselves). The calibration rule (200 results, ρ ≥ 0.7, back below 0.6)
  runs from the admin app.
- **Mock orals.** Request, schedule with a video link, examiner scores per speaking part and a
  written report the learner sees. New role: examiner.
- **Admin:** exam papers (review view, JSON corrections), mock orals, exam results and
  calibration; staff with only exam permissions can use the admin app.
- **Web:** `/exams`, `/exams/papers/[id]`, `/exams/attempts/[id]`, and Exams in the navigation.

### Database changes

Migration `0010` adds `content.exam_papers`, `content.audio_assets.purpose`, the `exams` schema
(`plans`, `attempts`, `attempt_blocks`, `reported_results`, `calibrations`, `checkpoints`) and
the `examiner` role, with deny-all RLS. Upgrade, downgrade and re-upgrade were run;
`alembic check` reports no drift.

### Tests run (4 December 2026)

| Suite | Result |
| --- | --- |
| Backend lint, format and strict mypy (133 files) | clean |
| Backend unit tests (23 new) | 362 passed |
| Backend integration tests (7 new) | 123 passed |
| Web tests (9 new), admin, domain | 74, 17 and 53 passed |
| TypeScript format, lint, typecheck; API client regenerated | clean |
| Exam voices, live on Gemini (owner's key, that run only) | 30 recordings from 53 lines, 6 minutes, all calls succeeded, $0.07; key not in any log |
| Speech recognition over all 30 recordings | every script's words heard; the only differences were numbers written as digits (mean match 0.93 before counting those) |
| Browser, local API | plan and sprint; a full mock (countdown, reload keeping answers, plays and time, play limit, ads, form, writing that couldn't be scored, speaking cards); result and readiness; practice with explanations and transcripts; mock oral requested, scheduled, scored and read by the learner; result reported, self-verification refused, calibration run. Test data removed afterwards |

Found and fixed:

1. A deadline came out microseconds short, because the clock was read twice. The service now
   uses one instant per request.
2. Exam schema names clashed in the OpenAPI document; they are now prefixed.
3. A recording without a purpose skipped the human-voice rule; it now defaults to lesson rules.
4. Ads showed their name twice, and items were numbered per part instead of through the module.
5. Wrong answers showed only the letter; they now show the option.
6. Writing task instructions showed an internal note to learners.
7. The examiner's score error and the reported-result list showed internal ids.
8. `/exams` was missing from the protected routes (caught by the route test).

### Known issues and limits

- **Formats not signed off.** Durations and modules are checked; item counts, points, plays and
  pass marks must be checked against the official model tests by a curriculum lead.
- **Two A1 papers, unreviewed**, against at least four per exam in the PRD; no B1 papers.
- **Computer voices** for exam listening.
- **AI practice scores** for writing and speaking; no examiner validation.
- **No calibration data**, so every readiness figure is a practice estimate.
- **Not built:** exam-day guide, in-app examiner scheduling and reminders, the paid add-on, result
  photos, item statistics, a calibration schedule, ÖSD and TestDaF formats, mobile screens.
- The local test learner was given the examiner and support roles in the local database to test
  the staff screens.

### Next recommended task

**Phase 14, Android and iOS completion with offline lessons.** For exams: have a curriculum lead
check the four blueprints against the official model tests, and a teacher review the two papers.
