# Development roadmap

The order in which DeutschAI is built, why that order, and what each phase needs from
outside the codebase. Status for each phase, with evidence, lives in
[PHASE_PROGRESS.md](PHASE_PROGRESS.md).

A phase is done only when it has been run and tested, not when its code exists.

## Principles for ordering

1. **Foundations before features.** Each later phase reuses what earlier ones built: the
   AI service layer before the tutor, the tutor and the writing engine before the benchmark
   that measures them, the learner model before recommendations.
2. **One phase at a time.** Every phase ends with review, tests, documentation and a commit
   before the next starts, so a broken phase never hides under the next one.
3. **Nothing invented.** Content is original or licensed; scores that look like exam results
   are labelled as unofficial practice; customers, revenue and testimonials come only from
   real data.
4. **External dependencies are named up front.** When a phase needs something only a person
   or company can provide (API keys, a qualified teacher, recordings, payment accounts,
   legal review, devices), the phase can be built and tested locally but is not
   production-ready until that dependency is met.

## Phases

| # | Phase | Builds on | Needs from outside the codebase |
| --- | --- | --- | --- |
| 0 | Research, PRD, validation plan | — | interviews with real learners (planned, not yet held) |
| 1 | Architecture and tech stack | 0 | — |
| 2 | Development foundation (monorepo, Docker, CI) | 1 | — |
| 3 | Core backend and database | 2 | Supabase project for staging and production |
| 4 | Design systems, auth, onboarding, dashboards | 3 | — |
| 5 | Core learning engine and A1–A2 curriculum | 3, 4 | **qualified German teacher** to review the curriculum |
| 6 | AI service layer: providers, prompts, structured output, limits, cost, logging, privacy | 3 | Gemini and OpenAI API keys (server-side only), data-processing terms |
| 7 | AI tutor: explanations, translation, correction, conversation modes, streaming | 5, 6 | the same keys; teacher input on feedback quality |
| 8 | Learner intelligence: memory, weaknesses, mastery, recommendations, A/B evaluation | 5, 7 | real learner activity to evaluate against |
| 9 | Writing evaluation and exam rubrics (Goethe, telc, TestDaF, ÖSD) | 6, 7, 8 | examiners or teachers to validate rubrics |
| 10 | AI benchmark and evaluation framework (`AI_BENCHMARK.md`, `AI_EVALUATION_REPORT.md`) | 6, 7, 9 | a learner-error dataset with a usable licence, or one built and checked by a teacher |
| 11 | Speaking and pronunciation | 6, 7 | speech-to-text, text-to-speech and pronunciation-scoring providers; consented German audio samples |
| 12 | Listening and immersion, audio CMS | 5, 8 | native recordings with licences |
| 13 | Exam preparation environment | 9, 11, 12 | original exam-style material; validation before any score claims |
| 14 | Android and iOS completion, offline lessons | 5–13 | Android devices or emulator; **a Mac or EAS Build for iOS** |
| 15 | Gamification and full UX audit | 5, 8, 14 | — |
| 16 | Administration and operations dashboard | 3, 5, 6, 17 | — |
| 17 | Monetisation (plans, subscriptions, quotas, webhooks) | 3, 6 | payment provider accounts (India and international), tax advice |
| 18 | Business intelligence and product analytics | 8, 17 | consented analytics; real usage data |
| 19 | Production-readiness audit (security, performance, QA) | all | penetration test or external review recommended |
| 20 | Commercial launch preparation | all | legal review of privacy policy and terms; real beta feedback |

Phases 16 and 17 overlap: the admin dashboard's billing and AI-usage screens need the
monetisation and AI phases first, so its user, role, content and audit parts can come
earlier.

## After phase 20: launch execution

Every roadmap phase is built (see [PHASE_PROGRESS.md](PHASE_PROGRESS.md)). Phase 20 added the
closed-beta tools (invite codes, in-app feedback, beta cohorts), the job scheduler, crash and
error reporting, draft legal pages, and the Terraform and deploy pipeline, validated but never
applied ([LAUNCH.md](LAUNCH.md), [DEPLOYMENT.md](DEPLOYMENT.md)).

None of the PRD's launch gates is met yet. What remains is mostly outside the codebase, in
roughly this order:

1. **Phase 0 validation** (interviews, concierge pilot) and the venture gate, which decide
   whether and what to launch (docs/BETA_LAUNCH_PLAN.md).
2. **In the codebase**: account deletion and the source-map upload are built (after phase
   20, below). Left: B1 content and more exam papers as teachers write and review them, and
   Android source maps once Sentry and EAS Build are set up (docs/LAUNCH.md).
3. **Staging**: an AWS account, applying the Terraform, Supabase projects with MFA and Auth
   settings, Sentry projects, then the load test and device timings on staging.
4. **People**: qualified-teacher review of the curriculum and AI suites, examiner sign-off of
   the exam formats, legal review of the drafts ([LEGAL_REVIEW.md](LEGAL_REVIEW.md)), an
   external penetration test, support playbooks and staffing.
5. **Closed beta** of at least 500 learners for two weeks, then the go/no-go against all
   eight gates.

## UI redesign

Started 6 December 2026 on `feature/ui-redesign`, from the approved UI reference ("Complete
Application UI Design" board): a premium European editorial look with an emerald navigation
column, warm ivory pages, Playfair Display titles, champagne gold for achievement and German
photography. The visual rules are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) and the components
in [UI_COMPONENTS.md](UI_COMPONENTS.md). The backend, APIs, data and business logic stay as
they are; each phase restyles and recomposes screens on the existing endpoints.

### Audit (before phase 1)

- **Architecture:** a pnpm and Turborepo monorepo. `apps/web` (Next.js 16, App Router, Cache
  Components, Tailwind 4, TanStack Query, shadcn/ui), `apps/admin` (the same stack),
  `apps/mobile` (Expo Router, NativeWind), shared `packages/design-tokens` (one token source
  generating CSS for all three apps, with WCAG contrast tests), `packages/ui` (shadcn
  primitives), `packages/domain`, `packages/api-client` (typed from the OpenAPI document).
- **Routes:** web 41 pages (landing, four auth, onboarding, four legal, 31 signed-in), admin
  26, mobile 42 screens. All work against the real API; none are stubs.
- **Auth:** Supabase Auth (email and password, magic links), route protection in `proxy.ts`,
  the closed-beta invite gate, staff MFA in admin.
- **Gaps against the reference:**
  - **No photography:** the reference relies on photos of German places, and the repository
    has no image assets.
  - **Screens the reference shows that don't exist yet:** a placement test; public features,
    courses, pricing, about, contact and FAQ pages; Google sign-in (Supabase supports it, not
    configured); TestDaF and ÖSD formats; a lesson builder and revenue analytics in admin.
  - **Navigation:** the old one had 15 flat items. The reference has 12; the other four
    (Review, Mistakes, History, Plan) moved to a quieter group so no route was lost.
  - **Search:** no global search existed. There is no search endpoint, but the vocabulary list
    takes `q`, and courses and grammar topics are small enough to filter in the browser.
- **Broken or unfinished:** nothing found in the shell. Known from earlier phases: Android
  checked on a device only up to the welcome screen; iOS not built.

### Phases

| # | Scope | Status |
| --- | --- | --- |
| 1 | Audit, design tokens, typography, app shell and navigation, search, component library | **Done** (see PHASE_PROGRESS.md) |
| 2 | Landing and public pages, authentication, onboarding (with a placement test) | **Done**, with photos; the placement test needs backend work |
| 3 | Dashboard, course catalogue and roadmap, course details, lesson workspace and completion | **Done** (checked with sample data; the live check waits for the local stack) |
| 4 | Grammar Academy, Vocabulary Studio, flashcards and spaced repetition | **Done** (checked with sample data) |
| 5 | AI Tutor, Speaking Lab, Listening Lab, Writing Studio | **Done** (checked with sample data) |
| 6 | Examination Centre (timed tests, results), progress analytics, achievements | **Done** (checked with sample data) |
| 7 | Plans and billing, account and settings, the admin app | **Done** (checked with sample data) |
| 8 | Mobile app (Android, then iOS): fonts, tab bar, every screen | **Done**, with Playfair Display and Inter (signed-in screens not yet seen on screen) |
| 9 | Integration, responsive and accessibility passes, QA against the reference | **Done** (see PHASE_PROGRESS.md, UI phase 9; the live-API check waits for the local stack) |

### Decisions needed

1. **Photography: decided 6 December 2026.** Free-licence photos (Unsplash or Wikimedia
   Commons, credited where required), chosen by us, each download approved first. The landing,
   sign-in and onboarding photos are in (PHASE_PROGRESS.md, UI phase 2); later phases add
   theirs the same way.
2. **Pages that need new backend work**, to schedule or drop: Google sign-in (a Google Cloud
   OAuth client and a Supabase setting), a placement test (questions and scoring), TestDaF and
   ÖSD formats (blueprints and papers), a lesson builder and revenue analytics in admin, and a
   contact form (where messages go).

## 3D, animation and gamification

Started 6 December 2026 on `feature/animation`. The brief adds a 3D learning world, a motion
system, a fuller gamification engine (an XP ledger, levels, quests, opt-in leaderboards,
rewards), interactive vocabulary rooms, and sound and haptics. Plans and decisions are in
[animation/](animation/TECHNOLOGY_AUDIT.md); the gamification specification will be in
`gamification/GAMIFICATION_SPEC.md`.

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Audit, skill discovery and dependency installation | **Done**: 7 skills and the web 3D and animation packages installed |
| 2 | Animation architecture and reusable components | **Done**: motion presets, count-up, quality levels, `SceneHost`, the procedural architecture kit, sound cues, a "Motion and sound" setting, mobile presets |
| 3 | 3D landing page | **Done**: an evening town with a castle on the hill, camera drift and scroll path, floating German words, photo fallback |
| 4 | Dashboard motion and interactions | **Done**: staggered entrance, ring and bar fills, XP counting up from the last value seen, a three-state streak flame, hover lift |
| 5 | 3D learning world and CEFR progression | **Done**: the learning map at `/courses/map`, five districts opened by course progress, with a flat map without 3D |
| 6 | XP, streaks, achievements and quests (UI) | **Done**: level and rewards, quests, XP history and the opt-in leaderboard on the Achievements page |
| 7 | Interactive vocabulary environments | **Done**: vocabulary rooms at `/vocabulary/rooms` (kitchen, restaurant, city), an object per published noun with its word and "Study", and a flat plan without 3D; no audio until the API has it |
| 8 | AI tutor, speaking and listening animation | **Done**: tutor presence and typing, messages rising once, a live speaking waveform, the transcript mark, the exam countdown and the results transition |
| 9 | Mobile interactions and performance | **Done**: haptics with a Settings switch, swipe-to-grade flashcards, a 2D learning map sharing the web's unlock rule, preset entrances and fills; no 3D, and phone frame rates and haptics not yet measured on a device |
| 10 | Backend gamification integration | **Done, before stage 6**: XP ledger, levels, quests, opt-in leaderboard, rewards; integration tests wait for Docker |
| 11 | Testing, optimisation and final polish | **Done**: Playwright checks in CI, budgets held, 3D fixed for back navigation and hidden routes |

Decisions recorded in Stage 1:
- **3D only in lazy chunks:** the landing page and dashboard have 6 KB of budget left.
- **Leaderboards opt-in and off by default,** as the earlier ethical-design decision requires.
- **Architecture and sound authored in code:** procedural low-poly buildings and Web Audio
  tones, with nothing downloaded. GSAP is used only for the landing page's scroll timeline.
- **Not installed:** Lottie, Rive, post-processing and Zustand.

Decisions recorded in Stage 2 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-2)):
- **Decorative scenes stay pictures under reduced motion;** scenes people navigate with still
  load, without camera glides or ambient motion.
- **3D level and sound are device settings,** in Settings, "Motion and sound". Sound is off
  until turned on.
- **A whole town is two draw calls:** merged buildings with vertex colours, plus unlit glow for
  lit windows.

Decisions recorded in Stage 3 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-3)):
- **No GSAP for the landing scroll:** one eased number drives the camera.
- **Data saver keeps the photo** for decorative scenes; the 3D chunk is about 250 KB.
- **Floating words are HTML over the canvas,** in the site's fonts, with no gender colours.

Decisions recorded in Stage 4 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-4)):
- **One entrance per page, below a still greeting,** and every animation `motion-safe:`.
- **XP counts the gain** from the last figure this device showed, not from zero.
- **Only whole-card links lift;** list rows keep their background highlight.

Decisions recorded in Stage 5 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-5)):
- **Districts open from course progress on the client** (current level, or 80% of the level
  before) until stage 10's server data replaces the rule; no course is withheld.
- **The district list is the control and the map the picture,** so everything works by
  keyboard and screen reader.
- **The map lives at `/courses/map`,** not as a thirteenth navigation item.

Decisions recorded in Stage 7 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-7)):
- **An object appears only when its noun is published,** and the room says how many wait.
- **The word list is the control and the room the picture,** as on the learning map.
- **The rooms live at `/vocabulary/rooms`,** linked from the Vocabulary Studio.
Decisions recorded in Stage 8 (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-8)):
- **Streamed tutor text never animates per word;** a message rises once, and the reply takes
  the streamed bubble's place without moving. Live regions are unchanged.
- **The waveform reads the recording's own analyser** and never opens the microphone; under
  reduced motion it is a stepped level bar.
- **The countdown counts once per exam date, the results transition plays only after the
  learner's hand-in,** with at most one celebration and its tone only when sound is on.

Decisions recorded in Stage 10, done before Stage 6 at the user's choice (details in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md#decisions-made-in-stage-10)):
- **A derived ledger,** upserted on (user, day, source), so no XP is ever counted twice.
- **Quest bonuses once per period,** keyed (user, quest, period).
- **An opt-in leaderboard by level,** with generated German pseudonyms and each day capped.
