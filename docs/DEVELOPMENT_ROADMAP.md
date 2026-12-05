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

## Next phase: 20, commercial launch preparation

Phase 19 (production-readiness audit) is done inside the codebase: an internal OWASP ASVS
Level 2 review with a threat model and risk register ([SECURITY.md](SECURITY.md)), security
headers, a request size cap and rate limits, dependency and secret scanning in CI, a load
script with query fixes and web JavaScript budgets ([PERFORMANCE.md](PERFORMANCE.md)), and the
QA test plan with launch criteria ([QA_TEST_PLAN.md](QA_TEST_PLAN.md)). Still needed from
outside the codebase: an independent penetration test, a staging stack for load and device
measurements, MFA and Auth settings on the hosted Supabase projects.

Phase 20 prepares the commercial launch against the PRD's launch gates (section 19): staging
and production deployment (infrastructure as code, pipelines, backups, monitoring and
alerting, scheduled jobs), the closed beta (≥ 500 learners for two weeks, crash-free
≥ 99.5%), store listings, the privacy policy, terms and refund terms with legal sign-off,
support playbooks, and the go/no-go review. Several gates depend on people and evidence the
codebase can't supply (Phase 0 validation, teacher and examiner sign-off, legal review, real
beta feedback); the phase tracks them rather than claiming them.
