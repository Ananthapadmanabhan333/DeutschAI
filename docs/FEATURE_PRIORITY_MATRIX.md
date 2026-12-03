# DeutschAI — Feature Priority Matrix

**Companion to:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) and [USER_STORIES.md](USER_STORIES.md)  
**Date:** 3 December 2026 · **Status:** Draft v1.0 · Requirements only; no implementation.

This matrix scores every DeutschAI feature and explains why it sits in its release. It groups all 214 functional requirements in the PRD into 126 features; each requirement belongs to exactly one feature, and a feature's release always equals the priority of its requirements in the PRD.

## 1. Scoring model

Each feature is scored 1–5 on six criteria. Scores are product judgements grounded in [BUSINESS_MARKET_RESEARCH.md](BUSINESS_MARKET_RESEARCH.md); they should be re-scored with Phase 0 evidence (section 8).

| Criterion | Weight | 1 means | 5 means |
|---|---|---|---|
| **Readiness impact (R)** | 35% of value | Little effect on passing an exam module | Directly moves an exam-module score |
| **Reach (Rc)** | 20% of value | A small or later segment | Every MVP learner (P6, P4, P3) |
| **Differentiation (D)** | 25% of value | Table stakes; incumbents have it | Unique against Duolingo, Babbel, Busuu, Lingoda and AI chat apps |
| **Business value (B)** | 20% of value | No effect on retention or revenue | Directly drives conversion, retention or sponsor revenue |
| **Confidence (C)** | Multiplier | Untested assumption or unproven technology | Proven need and proven approach |
| **Effort (E)** | Divisor | Days | Several months, including content production |

**Formula.** Value = 0.35·R + 0.20·Rc + 0.25·D + 0.20·B (range 1–5). **Priority score = Value × confidence factor ÷ effort factor**, where the confidence factor is 0.5 / 0.6 / 0.75 / 0.9 / 1.0 for C = 1–5 and the effort factor is 0.6 / 0.8 / 1.0 / 1.3 / 1.6 for E = 1–5.

**Score bands.** ≥ 2.75 → P0 (MVP) · 1.90–2.74 → P1 (R1.1) · 1.30–1.89 → P2 (R2) · < 1.30 → P3 (R3+).

**Placement rules**, applied in order:
1. **Mandatory.** Legal, store-policy, security, cost-guardrail, quality-gate and foundation features (other P0 features cannot work without them) are placed in the release that first needs them, whatever their score.
2. **Score.** Otherwise the score band decides the release.
3. **Override.** A feature may move away from its band only with a written reason: a dependency, sequencing, capacity or evidence gap. Every override is listed in section 5.

## 2. Summary by release

| Release | Features | Functional requirements | Effort points (sum of E) | Of which mandatory |
|---|---|---|---|---|
| MVP (P0) | 78 | 144 | 193 | 34 |
| R1.1 (P1) | 25 | 42 | 62 | 1 |
| R2 (P2) | 13 | 18 | 35 | 0 |
| R3+ (P3) | 10 | 10 | 34 | 0 |

**Reading the summary:** 34 of the 78 MVP features (44%) are mandatory foundations (accounts, consent, billing, CMS, platforms). The MVP is large because the core promise of exam readiness needs every exam skill (Lesen, Hören, Schreiben, Sprechen) working together; section 6 gives the order in which features would be cut if the date has to hold.

## 3. Roadmap grid (module × release)

| Module | MVP | R1.1 | R2 | R3+ |
|---|---|---|---|---|
| **M01 User Accounts and Profiles** | F-ACC-1 Phone OTP and Google sign-in<br>F-ACC-2 18+ gate, DPDP consent and consent centre<br>F-ACC-3 Profile, session management and cross-device sync<br>F-ACC-4 Data export and in-app account deletion<br>F-ACC-5 Support-agent account tools | F-ACC-6 Guest mode (try before sign-up)<br>F-ACC-7 Sign in with Apple<br>F-ACC-8 Email sign-up and account linking | — | F-ACC-9 Under-18 support with parental consent |
| **M02 Onboarding, Goal Setting and Placement** | F-ONB-1 Route picker with sourced requirements and exemptions<br>F-ONB-2 Exam, date and target-module capture<br>F-ONB-3 Adaptive placement test with skip option<br>F-ONB-4 Plan generator with feasibility check | F-ONB-5 Speaking sample in placement and retake | F-ONB-6 Student and in-DACH route content | — |
| **M03 Structured German Courses (CEFR A1–C1)** | F-CRS-1 A1–B1 course structure and content<br>F-CRS-2 Explanation language toggle (EN/HI/ML)<br>F-CRS-3 Unit tests and test-out<br>F-CRS-4 Adaptive review insertion from errors<br>F-CRS-5 Access rules, offline downloads and resume | F-CRS-6 Route variants and teacher/cultural notes<br>F-CRS-7 B2 course with B2 Pflege track | — | F-CRS-8 C1 course |
| **M04 Grammar Academy** | F-GRM-1 A1–B1 grammar topic library with L1 explanations<br>F-GRM-2 Drills, mastery tracking and weak-topic sets<br>F-GRM-3 Root-cause diagnosis and gender–case remediation<br>F-GRM-4 Offline reference tables | F-GRM-5 Ask-the-tutor link and gender colour mode<br>F-GRM-6 B2 grammar topics | — | F-GRM-7 C1 grammar topics |
| **M05 Vocabulary Builder** | F-VOC-1 A1–B1 word lists with article, plural, audio and examples<br>F-VOC-2 Spaced repetition and der/die/das gender drill<br>F-VOC-3 Save-to-deck, exam topic decks and offline review | F-VOC-4 Care (Pflege) deck, collocations and B2 lists | F-VOC-5 Spoken recall review | F-VOC-6 Deck export |
| **M06 AI German Tutor** | F-TUT-1 Tutor Q&A in the learner's language with level control<br>F-TUT-2 Role-play scenario library with correction modes<br>F-TUT-3 Scaffolding policy and learner-context awareness<br>F-TUT-4 Capped voice mode and free-tier limits<br>F-TUT-5 AI disclosure, report-a-mistake and safety | F-TUT-6 Care scenarios and save-to-review | F-TUT-7 Interview pack and full-duplex voice | F-TUT-8 Avatar or video tutor |
| **M07 Speaking and Pronunciation** | F-SPK-1 Exam speaking simulations with AI examiner and partner<br>F-SPK-2 Speech recognition with low-confidence handling<br>F-SPK-3 Speaking feedback report (task, grammar, vocabulary, fluency)<br>F-SPK-4 Shadowing, in-lesson speaking and playback<br>F-SPK-5 Voice usage metering | F-SPK-6 Fluency trends and examiner export<br>F-SPK-7 B2 and Pflege speaking tasks | F-SPK-8 Phoneme-level pronunciation scoring | — |
| **M08 Listening Comprehension** | F-LST-1 Graded listening library with question types<br>F-LST-2 Practice player, transcript and save-to-deck<br>F-LST-3 Exam-mode listening with play rules<br>F-LST-4 Dictation | F-LST-5 Regional voices and speed ladder<br>F-LST-6 B2 and care-setting listening items | F-LST-7 Authentic content and video listening | — |
| **M09 Writing Correction** | F-WRT-1 Exam writing tasks with exam-mode lockdown<br>F-WRT-2 Minimal-edit correction pipeline with checked explanations<br>F-WRT-3 Rubric practice score and task-completion check<br>F-WRT-4 Rewrite and resubmit, free writing and model answers | F-WRT-5 Human examiner writing review<br>F-WRT-6 B2 and Pflege writing tasks | F-WRT-7 Handwriting capture by photo | F-WRT-8 Academic formats for B2–C1 and TestDaF |
| **M10 Exam Preparation (Goethe, telc, ÖSD, TestDaF)** | F-EXM-1 Exam blueprint engine with four MVP blueprints<br>F-EXM-2 Original item bank and full mock mode<br>F-EXM-3 Module practice mode and re-sit mode<br>F-EXM-4 Readiness panel with calibration rule<br>F-EXM-5 Exam sprint plan<br>F-EXM-6 Human mock-oral checkpoint (ops-run)<br>F-EXM-7 Real-result reporting for calibration<br>F-EXM-8 Non-affiliation statement and claims rules | F-EXM-9 Exam-day guide and in-app checkpoint scheduling<br>F-EXM-10 Goethe A2 blueprint<br>F-EXM-11 telc Deutsch B1-B2 Pflege and Goethe B2 blueprints | F-EXM-12 telc B2 and ÖSD blueprints; published outcome statistics | F-EXM-13 TestDaF, C1 exams and DTZ |
| **M11 Learning Analytics** | F-ANL-1 Learner progress view and exam-score trends<br>F-ANL-2 Error profile<br>F-ANL-3 Plan adherence and weekly summary<br>F-ANL-4 Event taxonomy and KPI dashboards | F-ANL-5 Experiments, predicted ready date and shareable report | F-ANL-6 Cohort benchmarking | — |
| **M12 Gamification and Motivation** | F-GAM-1 Daily goal, streak and free freezes<br>F-GAM-2 Exam countdown home card<br>F-GAM-3 Learning-weighted XP and milestones<br>F-GAM-4 Respectful reminder system | F-GAM-5 Weekly quests and opt-in leagues | F-GAM-6 Cohort challenges and share cards | — |
| **M13 Subscription and Billing Management** | F-SUB-1 CMS-configured plan catalogue and free tier<br>F-SUB-2 Monthly, annual and one-time Level Pass plans<br>F-SUB-3 Play Billing and web payments (UPI, cards) with cross-channel entitlements<br>F-SUB-4 Add-ons and AI usage metering<br>F-SUB-5 Renewal reminders, two-tap cancel, refunds and honest paywall<br>F-SUB-6 GST invoices and dunning | F-SUB-7 Subscription pause and promo or referral codes | F-SUB-8 Multi-currency pricing | F-SUB-9 Family plans |
| **M14 Admin CMS and Operations Console** | F-CMS-1 Content model, tagging, media library and bulk import<br>F-CMS-2 Two-person review workflow, AI provenance and versioning<br>F-CMS-3 Localisation management<br>F-CMS-4 Blueprint editor and route cards<br>F-CMS-5 Configuration console (plans, flags, limits)<br>F-CMS-6 Support console<br>F-CMS-7 AI-quality review queue<br>F-CMS-8 Human checkpoint operations<br>F-CMS-9 Role-based access control and audit log<br>F-CMS-10 Sponsor administration | F-CMS-11 AI drafting assistant and item analytics | F-CMS-12 Content A/B variants | — |
| **M15 Platforms: Web, Android and iOS** | F-PLT-1 Android app<br>F-PLT-2 Responsive web app<br>F-PLT-3 Parity rule, offline, push deep links and data saver<br>F-PLT-4 Accessibility, microphone permission flow and forced update | F-PLT-5 iOS app | F-PLT-6 Home-screen widgets and tablet layouts | F-PLT-7 Wear and smart-speaker experiences |
| **M16 Sponsor (B2B) Cohort Portal** | F-B2B-1 Sponsor accounts and licence codes<br>F-B2B-2 Sponsor-sharing consent, withdrawal and aggregate-only view<br>F-B2B-3 Consented sponsor dashboard and CSV export | F-B2B-4 Cohort targets, sponsor billing and manager roles | F-B2B-5 Teacher mode for partner institutes | F-B2B-6 Sponsor SSO and data API |

## 4. Master matrix

Columns: R readiness, Rc reach, D differentiation, B business value, C confidence, E effort. **Band** is where the score alone would place the feature; **Release** is the final placement; **Rule** says which placement rule decided it.

### M01 — User Accounts and Profiles

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-ACC-1 | Phone OTP and Google sign-in | ACC-FR-01, ACC-FR-02 | 2 | 5 | 1 | 4 | 5 | 2 | 3.44 | P0 | **MVP** | Mandatory: Foundation |
| F-ACC-2 | 18+ gate, DPDP consent and consent centre | ACC-FR-03, ACC-FR-06 | 1 | 5 | 2 | 3 | 4 | 2 | 2.76 | P0 | **MVP** | Mandatory: Legal |
| F-ACC-3 | Profile, session management and cross-device sync | ACC-FR-04, ACC-FR-05, ACC-FR-08 | 2 | 5 | 1 | 4 | 4 | 3 | 2.48 | P1 | **MVP** | Mandatory: Foundation |
| F-ACC-4 | Data export and in-app account deletion | ACC-FR-07 | 1 | 5 | 1 | 2 | 5 | 2 | 2.50 | P1 | **MVP** | Mandatory: Legal/store |
| F-ACC-5 | Support-agent account tools | ACC-FR-09 | 1 | 5 | 1 | 3 | 5 | 1 | 3.67 | P0 | **MVP** | Mandatory: Foundation |
| F-ACC-6 | Guest mode (try before sign-up) | ACC-FR-10 | 1 | 4 | 1 | 3 | 3 | 2 | 1.88 | P2 | **R1.1** | Override |
| F-ACC-7 | Sign in with Apple | ACC-FR-11 | 1 | 2 | 1 | 2 | 5 | 1 | 2.33 | P1 | **R1.1** | Mandatory: Store (with iOS) |
| F-ACC-8 | Email sign-up and account linking | ACC-FR-12, ACC-FR-13 | 1 | 2 | 1 | 2 | 4 | 2 | 1.57 | P2 | **R1.1** | Override |
| F-ACC-9 | Under-18 support with parental consent | ACC-FR-14 | 1 | 1 | 1 | 1 | 2 | 4 | 0.46 | P3 | **R3+** | Score |

### M02 — Onboarding, Goal Setting and Placement

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-ONB-1 | Route picker with sourced requirements and exemptions | ONB-FR-01, ONB-FR-02 | 4 | 5 | 4 | 4 | 4 | 2 | 4.72 | P0 | **MVP** | Score |
| F-ONB-2 | Exam, date and target-module capture | ONB-FR-03 | 4 | 5 | 3 | 3 | 5 | 1 | 6.25 | P0 | **MVP** | Score |
| F-ONB-3 | Adaptive placement test with skip option | ONB-FR-04, ONB-FR-05 | 4 | 5 | 3 | 4 | 3 | 3 | 2.96 | P0 | **MVP** | Score |
| F-ONB-4 | Plan generator with feasibility check | ONB-FR-06, ONB-FR-07 | 5 | 5 | 4 | 4 | 3 | 3 | 3.41 | P0 | **MVP** | Score |
| F-ONB-5 | Speaking sample in placement and retake | ONB-FR-08, ONB-FR-09 | 2 | 3 | 2 | 2 | 3 | 2 | 2.06 | P1 | **R1.1** | Score |
| F-ONB-6 | Student and in-DACH route content | ONB-FR-10 | 2 | 2 | 2 | 2 | 3 | 2 | 1.88 | P2 | **R2** | Score |

### M03 — Structured German Courses (CEFR A1–C1)

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-CRS-1 | A1–B1 course structure and content | CRS-FR-01, CRS-FR-02, CRS-FR-03 | 5 | 5 | 2 | 5 | 4 | 5 | 2.39 | P1 | **MVP** | Mandatory: Foundation |
| F-CRS-2 | Explanation language toggle (EN/HI/ML) | CRS-FR-04 | 4 | 5 | 5 | 4 | 4 | 3 | 4.00 | P0 | **MVP** | Score |
| F-CRS-3 | Unit tests and test-out | CRS-FR-05 | 4 | 5 | 2 | 3 | 5 | 2 | 4.38 | P0 | **MVP** | Score |
| F-CRS-4 | Adaptive review insertion from errors | CRS-FR-06 | 4 | 5 | 4 | 3 | 3 | 3 | 3.00 | P0 | **MVP** | Score |
| F-CRS-5 | Access rules, offline downloads and resume | CRS-FR-07, CRS-FR-08, CRS-FR-09 | 3 | 5 | 2 | 4 | 4 | 3 | 3.01 | P0 | **MVP** | Score |
| F-CRS-6 | Route variants and teacher/cultural notes | CRS-FR-10, CRS-FR-11 | 3 | 3 | 3 | 3 | 3 | 3 | 2.25 | P1 | **R1.1** | Score |
| F-CRS-7 | B2 course with B2 Pflege track | CRS-FR-12 | 5 | 3 | 4 | 5 | 4 | 5 | 2.45 | P1 | **R1.1** | Score |
| F-CRS-8 | C1 course | CRS-FR-13 | 3 | 1 | 2 | 2 | 3 | 5 | 1.01 | P3 | **R3+** | Score |

### M04 — Grammar Academy

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-GRM-1 | A1–B1 grammar topic library with L1 explanations | GRM-FR-01, GRM-FR-02 | 5 | 5 | 4 | 4 | 4 | 4 | 3.15 | P0 | **MVP** | Score |
| F-GRM-2 | Drills, mastery tracking and weak-topic sets | GRM-FR-03, GRM-FR-07, GRM-FR-08 | 5 | 5 | 3 | 4 | 4 | 3 | 3.87 | P0 | **MVP** | Score |
| F-GRM-3 | Root-cause diagnosis and gender–case remediation | GRM-FR-04, GRM-FR-05 | 5 | 5 | 5 | 4 | 3 | 4 | 2.77 | P0 | **MVP** | Score |
| F-GRM-4 | Offline reference tables | GRM-FR-06 | 3 | 5 | 2 | 3 | 5 | 1 | 5.25 | P0 | **MVP** | Score |
| F-GRM-5 | Ask-the-tutor link and gender colour mode | GRM-FR-09, GRM-FR-10 | 2 | 4 | 3 | 2 | 4 | 1 | 3.97 | P0 | **R1.1** | Override |
| F-GRM-6 | B2 grammar topics | GRM-FR-11 | 4 | 3 | 3 | 4 | 4 | 3 | 3.19 | P0 | **R1.1** | Override |
| F-GRM-7 | C1 grammar topics | GRM-FR-12 | 2 | 1 | 2 | 2 | 3 | 3 | 1.35 | P2 | **R3+** | Override |

### M05 — Vocabulary Builder

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-VOC-1 | A1–B1 word lists with article, plural, audio and examples | VOC-FR-01, VOC-FR-02 | 4 | 5 | 3 | 4 | 4 | 4 | 2.73 | P1 | **MVP** | Mandatory: Foundation |
| F-VOC-2 | Spaced repetition and der/die/das gender drill | VOC-FR-03, VOC-FR-04 | 4 | 5 | 4 | 4 | 5 | 3 | 4.20 | P0 | **MVP** | Score |
| F-VOC-3 | Save-to-deck, exam topic decks and offline review | VOC-FR-05, VOC-FR-06, VOC-FR-07 | 3 | 5 | 3 | 4 | 4 | 2 | 4.05 | P0 | **MVP** | Score |
| F-VOC-4 | Care (Pflege) deck, collocations and B2 lists | VOC-FR-08, VOC-FR-09, VOC-FR-12 | 4 | 3 | 4 | 4 | 4 | 3 | 3.42 | P0 | **R1.1** | Override |
| F-VOC-5 | Spoken recall review | VOC-FR-10 | 2 | 3 | 3 | 2 | 3 | 2 | 2.30 | P1 | **R2** | Override |
| F-VOC-6 | Deck export | VOC-FR-11 | 1 | 1 | 1 | 1 | 4 | 1 | 1.50 | P2 | **R3+** | Override |

### M06 — AI German Tutor

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-TUT-1 | Tutor Q&A in the learner's language with level control | TUT-FR-01, TUT-FR-03 | 4 | 5 | 4 | 4 | 3 | 3 | 3.15 | P0 | **MVP** | Score |
| F-TUT-2 | Role-play scenario library with correction modes | TUT-FR-02, TUT-FR-05 | 4 | 5 | 3 | 4 | 3 | 3 | 2.96 | P0 | **MVP** | Score |
| F-TUT-3 | Scaffolding policy and learner-context awareness | TUT-FR-04, TUT-FR-06 | 4 | 5 | 4 | 3 | 3 | 2 | 3.75 | P0 | **MVP** | Score |
| F-TUT-4 | Capped voice mode and free-tier limits | TUT-FR-07, TUT-FR-10 | 3 | 4 | 3 | 4 | 3 | 4 | 1.96 | P1 | **MVP** | Mandatory: Cost guardrail |
| F-TUT-5 | AI disclosure, report-a-mistake and safety | TUT-FR-08, TUT-FR-09 | 2 | 5 | 3 | 3 | 5 | 2 | 3.81 | P0 | **MVP** | Mandatory: Legal/quality |
| F-TUT-6 | Care scenarios and save-to-review | TUT-FR-11, TUT-FR-12 | 3 | 3 | 4 | 3 | 4 | 2 | 3.66 | P0 | **R1.1** | Override |
| F-TUT-7 | Interview pack and full-duplex voice | TUT-FR-13, TUT-FR-14 | 2 | 2 | 2 | 3 | 2 | 4 | 1.02 | P3 | **R2** | Override |
| F-TUT-8 | Avatar or video tutor | TUT-FR-15 | 1 | 2 | 2 | 2 | 1 | 5 | 0.52 | P3 | **R3+** | Score |

### M07 — Speaking and Pronunciation

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-SPK-1 | Exam speaking simulations with AI examiner and partner | SPK-FR-01, SPK-FR-02 | 5 | 5 | 5 | 5 | 3 | 4 | 2.88 | P0 | **MVP** | Score |
| F-SPK-2 | Speech recognition with low-confidence handling | SPK-FR-03, SPK-FR-04 | 4 | 5 | 4 | 3 | 2 | 4 | 1.85 | P2 | **MVP** | Mandatory: Quality gate |
| F-SPK-3 | Speaking feedback report (task, grammar, vocabulary, fluency) | SPK-FR-05 | 5 | 5 | 4 | 4 | 3 | 3 | 3.41 | P0 | **MVP** | Score |
| F-SPK-4 | Shadowing, in-lesson speaking and playback | SPK-FR-06, SPK-FR-07, SPK-FR-08 | 4 | 5 | 3 | 3 | 3 | 2 | 3.52 | P0 | **MVP** | Score |
| F-SPK-5 | Voice usage metering | SPK-FR-09 | 1 | 5 | 1 | 4 | 5 | 1 | 4.00 | P0 | **MVP** | Mandatory: Cost guardrail |
| F-SPK-6 | Fluency trends and examiner export | SPK-FR-10, SPK-FR-11 | 2 | 3 | 2 | 2 | 4 | 1 | 3.30 | P0 | **R1.1** | Override |
| F-SPK-7 | B2 and Pflege speaking tasks | SPK-FR-13 | 5 | 3 | 4 | 4 | 3 | 2 | 3.89 | P0 | **R1.1** | Override |
| F-SPK-8 | Phoneme-level pronunciation scoring | SPK-FR-12 | 3 | 4 | 4 | 3 | 1 | 4 | 1.33 | P2 | **R2** | Score |

### M08 — Listening Comprehension

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-LST-1 | Graded listening library with question types | LST-FR-01, LST-FR-02 | 4 | 5 | 2 | 3 | 4 | 4 | 2.42 | P1 | **MVP** | Override |
| F-LST-2 | Practice player, transcript and save-to-deck | LST-FR-03, LST-FR-04 | 4 | 5 | 2 | 3 | 5 | 2 | 4.38 | P0 | **MVP** | Score |
| F-LST-3 | Exam-mode listening with play rules | LST-FR-05 | 5 | 5 | 4 | 4 | 5 | 2 | 5.69 | P0 | **MVP** | Score |
| F-LST-4 | Dictation | LST-FR-06 | 3 | 5 | 2 | 2 | 5 | 1 | 4.92 | P0 | **MVP** | Score |
| F-LST-5 | Regional voices and speed ladder | LST-FR-07, LST-FR-08 | 3 | 4 | 3 | 2 | 4 | 2 | 3.37 | P0 | **R1.1** | Override |
| F-LST-6 | B2 and care-setting listening items | LST-FR-11 | 4 | 3 | 3 | 3 | 4 | 3 | 3.02 | P0 | **R1.1** | Override |
| F-LST-7 | Authentic content and video listening | LST-FR-09, LST-FR-10 | 2 | 3 | 2 | 2 | 3 | 4 | 1.27 | P3 | **R2** | Override |

### M09 — Writing Correction

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-WRT-1 | Exam writing tasks with exam-mode lockdown | WRT-FR-01 | 5 | 5 | 4 | 4 | 5 | 2 | 5.69 | P0 | **MVP** | Score |
| F-WRT-2 | Minimal-edit correction pipeline with checked explanations | WRT-FR-02, WRT-FR-03, WRT-FR-09 | 5 | 5 | 5 | 5 | 3 | 4 | 2.88 | P0 | **MVP** | Score |
| F-WRT-3 | Rubric practice score and task-completion check | WRT-FR-04, WRT-FR-05 | 5 | 5 | 5 | 4 | 3 | 3 | 3.60 | P0 | **MVP** | Score |
| F-WRT-4 | Rewrite and resubmit, free writing and model answers | WRT-FR-06, WRT-FR-07, WRT-FR-08 | 4 | 5 | 3 | 4 | 4 | 2 | 4.44 | P0 | **MVP** | Score |
| F-WRT-5 | Human examiner writing review | WRT-FR-10 | 4 | 2 | 4 | 4 | 4 | 2 | 4.05 | P0 | **R1.1** | Override |
| F-WRT-6 | B2 and Pflege writing tasks | WRT-FR-13 | 5 | 3 | 4 | 4 | 3 | 2 | 3.89 | P0 | **R1.1** | Override |
| F-WRT-7 | Handwriting capture by photo | WRT-FR-11 | 2 | 2 | 3 | 2 | 2 | 3 | 1.35 | P2 | **R2** | Score |
| F-WRT-8 | Academic formats for B2–C1 and TestDaF | WRT-FR-12 | 2 | 1 | 2 | 2 | 3 | 3 | 1.35 | P2 | **R3+** | Override |

### M10 — Exam Preparation (Goethe, telc, ÖSD, TestDaF)

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-EXM-1 | Exam blueprint engine with four MVP blueprints | EXM-FR-01, EXM-FR-02 | 5 | 5 | 5 | 5 | 4 | 4 | 3.46 | P0 | **MVP** | Mandatory: Foundation |
| F-EXM-2 | Original item bank and full mock mode | EXM-FR-03, EXM-FR-04 | 5 | 5 | 5 | 5 | 4 | 5 | 2.81 | P0 | **MVP** | Score |
| F-EXM-3 | Module practice mode and re-sit mode | EXM-FR-05, EXM-FR-10 | 5 | 5 | 4 | 4 | 4 | 2 | 5.12 | P0 | **MVP** | Score |
| F-EXM-4 | Readiness panel with calibration rule | EXM-FR-06, EXM-FR-11 | 5 | 5 | 5 | 5 | 3 | 3 | 3.75 | P0 | **MVP** | Score |
| F-EXM-5 | Exam sprint plan | EXM-FR-07 | 4 | 5 | 3 | 4 | 4 | 1 | 5.93 | P0 | **MVP** | Score |
| F-EXM-6 | Human mock-oral checkpoint (ops-run) | EXM-FR-08 | 5 | 3 | 5 | 4 | 3 | 2 | 4.12 | P0 | **MVP** | Score |
| F-EXM-7 | Real-result reporting for calibration | EXM-FR-09 | 3 | 4 | 5 | 4 | 3 | 1 | 4.88 | P0 | **MVP** | Score |
| F-EXM-8 | Non-affiliation statement and claims rules | EXM-FR-12 | 1 | 5 | 1 | 3 | 5 | 1 | 3.67 | P0 | **MVP** | Mandatory: Legal |
| F-EXM-9 | Exam-day guide and in-app checkpoint scheduling | EXM-FR-13, EXM-FR-14 | 2 | 4 | 2 | 3 | 4 | 3 | 2.34 | P1 | **R1.1** | Score |
| F-EXM-10 | Goethe A2 blueprint | EXM-FR-15 | 3 | 2 | 3 | 2 | 4 | 3 | 2.34 | P1 | **R1.1** | Score |
| F-EXM-11 | telc Deutsch B1-B2 Pflege and Goethe B2 blueprints | EXM-FR-16 | 5 | 3 | 5 | 5 | 3 | 4 | 2.65 | P1 | **R1.1** | Score |
| F-EXM-12 | telc B2 and ÖSD blueprints; published outcome statistics | EXM-FR-18, EXM-FR-19 | 3 | 3 | 3 | 3 | 3 | 3 | 2.25 | P1 | **R2** | Override |
| F-EXM-13 | TestDaF, C1 exams and DTZ | EXM-FR-17 | 3 | 2 | 3 | 3 | 3 | 5 | 1.31 | P2 | **R3+** | Override |

### M11 — Learning Analytics

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-ANL-1 | Learner progress view and exam-score trends | ANL-FR-01, ANL-FR-02 | 4 | 5 | 3 | 4 | 4 | 2 | 4.44 | P0 | **MVP** | Score |
| F-ANL-2 | Error profile | ANL-FR-03 | 4 | 5 | 5 | 3 | 3 | 2 | 3.98 | P0 | **MVP** | Score |
| F-ANL-3 | Plan adherence and weekly summary | ANL-FR-04, ANL-FR-05 | 3 | 5 | 2 | 4 | 4 | 2 | 3.77 | P0 | **MVP** | Score |
| F-ANL-4 | Event taxonomy and KPI dashboards | ANL-FR-06, ANL-FR-07 | 1 | 5 | 1 | 5 | 5 | 3 | 2.60 | P1 | **MVP** | Mandatory: Foundation |
| F-ANL-5 | Experiments, predicted ready date and shareable report | ANL-FR-08, ANL-FR-09, ANL-FR-10 | 2 | 4 | 2 | 3 | 3 | 3 | 1.95 | P1 | **R1.1** | Score |
| F-ANL-6 | Cohort benchmarking | ANL-FR-11 | 2 | 3 | 2 | 2 | 2 | 2 | 1.65 | P2 | **R2** | Score |

### M12 — Gamification and Motivation

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-GAM-1 | Daily goal, streak and free freezes | GAM-FR-01, GAM-FR-02 | 2 | 5 | 1 | 4 | 4 | 1 | 4.12 | P0 | **MVP** | Score |
| F-GAM-2 | Exam countdown home card | GAM-FR-03 | 3 | 5 | 3 | 4 | 5 | 1 | 6.00 | P0 | **MVP** | Score |
| F-GAM-3 | Learning-weighted XP and milestones | GAM-FR-04, GAM-FR-05 | 2 | 5 | 1 | 3 | 4 | 2 | 2.87 | P0 | **MVP** | Score |
| F-GAM-4 | Respectful reminder system | GAM-FR-06 | 2 | 5 | 2 | 4 | 4 | 2 | 3.38 | P0 | **MVP** | Score |
| F-GAM-5 | Weekly quests and opt-in leagues | GAM-FR-07, GAM-FR-08 | 2 | 4 | 1 | 3 | 3 | 2 | 2.20 | P1 | **R1.1** | Score |
| F-GAM-6 | Cohort challenges and share cards | GAM-FR-09, GAM-FR-10 | 2 | 2 | 2 | 2 | 2 | 2 | 1.50 | P2 | **R2** | Score |

### M13 — Subscription and Billing Management

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-SUB-1 | CMS-configured plan catalogue and free tier | SUB-FR-01, SUB-FR-02 | 1 | 5 | 2 | 5 | 4 | 2 | 3.21 | P0 | **MVP** | Mandatory: Foundation |
| F-SUB-2 | Monthly, annual and one-time Level Pass plans | SUB-FR-03 | 1 | 5 | 4 | 5 | 3 | 2 | 3.14 | P0 | **MVP** | Mandatory: Foundation |
| F-SUB-3 | Play Billing and web payments (UPI, cards) with cross-channel entitlements | SUB-FR-04, SUB-FR-06 | 1 | 5 | 2 | 5 | 4 | 4 | 1.97 | P1 | **MVP** | Mandatory: Foundation |
| F-SUB-4 | Add-ons and AI usage metering | SUB-FR-05, SUB-FR-07 | 2 | 4 | 3 | 4 | 4 | 2 | 3.43 | P0 | **MVP** | Mandatory: Cost guardrail |
| F-SUB-5 | Renewal reminders, two-tap cancel, refunds and honest paywall | SUB-FR-08, SUB-FR-09, SUB-FR-10, SUB-FR-13 | 1 | 5 | 4 | 4 | 5 | 2 | 3.94 | P0 | **MVP** | Mandatory: Legal |
| F-SUB-6 | GST invoices and dunning | SUB-FR-11, SUB-FR-12 | 1 | 5 | 1 | 3 | 5 | 2 | 2.75 | P0 | **MVP** | Mandatory: Legal |
| F-SUB-7 | Subscription pause and promo or referral codes | SUB-FR-14, SUB-FR-15 | 1 | 3 | 2 | 3 | 4 | 2 | 2.31 | P1 | **R1.1** | Score |
| F-SUB-8 | Multi-currency pricing | SUB-FR-16 | 1 | 2 | 1 | 3 | 4 | 2 | 1.80 | P2 | **R2** | Score |
| F-SUB-9 | Family plans | SUB-FR-17 | 1 | 1 | 1 | 2 | 2 | 2 | 0.90 | P3 | **R3+** | Score |

### M14 — Admin CMS and Operations Console

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-CMS-1 | Content model, tagging, media library and bulk import | CMS-FR-01, CMS-FR-02, CMS-FR-03, CMS-FR-15 | 2 | 5 | 2 | 4 | 5 | 4 | 2.31 | P1 | **MVP** | Mandatory: Foundation |
| F-CMS-2 | Two-person review workflow, AI provenance and versioning | CMS-FR-04, CMS-FR-05, CMS-FR-06 | 3 | 5 | 4 | 3 | 5 | 3 | 3.65 | P0 | **MVP** | Mandatory: Quality gate |
| F-CMS-3 | Localisation management | CMS-FR-07 | 3 | 5 | 4 | 3 | 5 | 2 | 4.56 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-4 | Blueprint editor and route cards | CMS-FR-08, CMS-FR-09 | 4 | 5 | 4 | 3 | 4 | 3 | 3.60 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-5 | Configuration console (plans, flags, limits) | CMS-FR-10 | 1 | 5 | 1 | 4 | 5 | 2 | 3.00 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-6 | Support console | CMS-FR-11 | 1 | 5 | 1 | 3 | 5 | 2 | 2.75 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-7 | AI-quality review queue | CMS-FR-12 | 3 | 5 | 4 | 3 | 5 | 2 | 4.56 | P0 | **MVP** | Mandatory: Quality gate |
| F-CMS-8 | Human checkpoint operations | CMS-FR-13 | 4 | 3 | 4 | 3 | 4 | 2 | 4.05 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-9 | Role-based access control and audit log | CMS-FR-14 | 1 | 5 | 1 | 2 | 5 | 2 | 2.50 | P1 | **MVP** | Mandatory: Security |
| F-CMS-10 | Sponsor administration | CMS-FR-18 | 1 | 3 | 2 | 4 | 4 | 1 | 3.38 | P0 | **MVP** | Mandatory: Foundation |
| F-CMS-11 | AI drafting assistant and item analytics | CMS-FR-16, CMS-FR-17 | 2 | 4 | 2 | 3 | 3 | 3 | 1.95 | P1 | **R1.1** | Score |
| F-CMS-12 | Content A/B variants | CMS-FR-19 | 1 | 3 | 1 | 2 | 3 | 2 | 1.50 | P2 | **R2** | Score |

### M15 — Platforms: Web, Android and iOS

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-PLT-1 | Android app | PLT-FR-01 | 2 | 5 | 1 | 5 | 5 | 5 | 1.84 | P2 | **MVP** | Mandatory: Foundation |
| F-PLT-2 | Responsive web app | PLT-FR-02 | 2 | 4 | 1 | 4 | 5 | 4 | 1.96 | P1 | **MVP** | Mandatory: Foundation |
| F-PLT-3 | Parity rule, offline, push deep links and data saver | PLT-FR-04, PLT-FR-05, PLT-FR-06, PLT-FR-07 | 3 | 5 | 3 | 4 | 4 | 3 | 3.24 | P0 | **MVP** | Score |
| F-PLT-4 | Accessibility, microphone permission flow and forced update | PLT-FR-08, PLT-FR-09, PLT-FR-10 | 2 | 5 | 1 | 2 | 5 | 2 | 2.94 | P0 | **MVP** | Mandatory: Legal/store |
| F-PLT-5 | iOS app | PLT-FR-03 | 2 | 2 | 1 | 3 | 5 | 4 | 1.50 | P2 | **R1.1** | Override |
| F-PLT-6 | Home-screen widgets and tablet layouts | PLT-FR-11, PLT-FR-12 | 1 | 2 | 1 | 2 | 4 | 2 | 1.57 | P2 | **R2** | Score |
| F-PLT-7 | Wear and smart-speaker experiences | PLT-FR-13 | 1 | 1 | 1 | 1 | 2 | 3 | 0.60 | P3 | **R3+** | Score |

### M16 — Sponsor (B2B) Cohort Portal

| ID | Feature | Requirements | R | Rc | D | B | C | E | Score | Band | Release | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F-B2B-1 | Sponsor accounts and licence codes | B2B-FR-01, B2B-FR-02 | 2 | 3 | 4 | 5 | 4 | 1 | 4.95 | P0 | **MVP** | Score |
| F-B2B-2 | Sponsor-sharing consent, withdrawal and aggregate-only view | B2B-FR-03, B2B-FR-06, B2B-FR-07 | 1 | 3 | 3 | 4 | 5 | 1 | 4.17 | P0 | **MVP** | Mandatory: Legal |
| F-B2B-3 | Consented sponsor dashboard and CSV export | B2B-FR-04, B2B-FR-05 | 3 | 3 | 4 | 5 | 4 | 2 | 4.11 | P0 | **MVP** | Score |
| F-B2B-4 | Cohort targets, sponsor billing and manager roles | B2B-FR-08, B2B-FR-09, B2B-FR-10 | 2 | 3 | 3 | 4 | 4 | 2 | 3.21 | P0 | **R1.1** | Override |
| F-B2B-5 | Teacher mode for partner institutes | B2B-FR-11 | 3 | 2 | 4 | 3 | 3 | 3 | 2.29 | P1 | **R2** | Override |
| F-B2B-6 | Sponsor SSO and data API | B2B-FR-12 | 1 | 1 | 2 | 3 | 3 | 3 | 1.24 | P3 | **R3+** | Score |

## 5. Overrides and mandatory placements

### 5.1 Overrides (release differs from score band)

| ID | Feature | Band | Release | Reason |
|---|---|---|---|---|
| F-ACC-6 | Guest mode (try before sign-up) | P2 | R1.1 | Pulled forward: cheap way to test the try-before-sign-up conversion hypothesis early |
| F-ACC-8 | Email sign-up and account linking | P2 | R1.1 | Pulled forward: account linking is needed once Apple sign-in ships with iOS in R1.1 |
| F-GRM-5 | Ask-the-tutor link and gender colour mode | P0 | R1.1 | Fast-follow rule: low-effort enhancement of a working P0 flow; also depends on the tutor (F-TUT-1) being stable in production |
| F-GRM-6 | B2 grammar topics | P0 | R1.1 | Sequenced: ships with the R1.1 B2 course it serves |
| F-GRM-7 | C1 grammar topics | P2 | R3+ | Sequenced: ships with the C1 course (F-CRS-8) |
| F-VOC-4 | Care (Pflege) deck, collocations and B2 lists | P0 | R1.1 | Sequenced: care vocabulary matters from B1 onward and ships with the nurse B2 track in R1.1 |
| F-VOC-5 | Spoken recall review | P1 | R2 | Held back: depends on speech recognition proving accurate on Indian-accented German at scale (OQ-04) |
| F-VOC-6 | Deck export | P2 | R3+ | Held back: no evidence of learner demand |
| F-TUT-6 | Care scenarios and save-to-review | P0 | R1.1 | Sequenced: general A1–B1 scenarios cover the MVP; care scenarios ship with the nurse B2 track |
| F-TUT-7 | Interview pack and full-duplex voice | P3 | R2 | Pulled forward: the professional persona (P3) expansion in R2 needs interview German |
| F-SPK-6 | Fluency trends and examiner export | P0 | R1.1 | Fast-follow rule; the examiner export also needs in-app checkpoint scheduling (F-EXM-9) |
| F-SPK-7 | B2 and Pflege speaking tasks | P0 | R1.1 | Sequenced: ships with the R1.1 B2 and Pflege blueprints |
| F-LST-1 | Graded listening library with question types | P1 | MVP | Dependency: Hören is a scored module in all four MVP exams, and exam-mode listening (F-LST-3) needs this library |
| F-LST-5 | Regional voices and speed ladder | P0 | R1.1 | Fast-follow rule: the practice player covers the MVP; the regional-voice content follows the A1–B1 core audio |
| F-LST-6 | B2 and care-setting listening items | P0 | R1.1 | Sequenced: ships with the R1.1 B2 and Pflege blueprints |
| F-LST-7 | Authentic content and video listening | P3 | R2 | Pulled forward: native-speed listening is the B1-plateau pain point named in the research, and content licensing needs a long lead time |
| F-WRT-5 | Human examiner writing review | P0 | R1.1 | Operations capacity: the examiner panel first proves the mock-oral checkpoint (F-EXM-6); writing review follows once supply is proven (OQ-09) |
| F-WRT-6 | B2 and Pflege writing tasks | P0 | R1.1 | Sequenced: ships with the R1.1 B2 and Pflege blueprints |
| F-WRT-8 | Academic formats for B2–C1 and TestDaF | P2 | R3+ | Sequenced: TestDaF and C1 are R3 scope |
| F-EXM-12 | telc B2 and ÖSD blueprints; published outcome statistics | P1 | R2 | Capacity: R1.1 already carries the nurse B2 blueprints; general B2 and ÖSD demand is lower in the beachhead |
| F-EXM-13 | TestDaF, C1 exams and DTZ | P2 | R3+ | Segment sequencing: students on German-taught degrees (P2) and in-DACH migrants (P5) are R3 segments |
| F-PLT-5 | iOS app | P2 | R1.1 | Sequenced: Android dominates Indian smartphone use; iOS follows in R1.1 unless Phase 0 shows a large iOS share among paying personas (OQ-07) |
| F-B2B-4 | Cohort targets, sponsor billing and manager roles | P0 | R1.1 | Fast-follow: MVP sponsors are a few pilots billed offline; automate after the first 2 paying sponsors |
| F-B2B-5 | Teacher mode for partner institutes | P1 | R2 | Capacity: depends on institute partnerships proven in R1.1 |

### 5.2 Mandatory features placed regardless of score

| ID | Feature | Gate type | Band | Release |
|---|---|---|---|---|
| F-ACC-1 | Phone OTP and Google sign-in | Foundation | P0 | MVP |
| F-ACC-2 | 18+ gate, DPDP consent and consent centre | Legal | P0 | MVP |
| F-ACC-3 | Profile, session management and cross-device sync | Foundation | P1 | MVP |
| F-ACC-4 | Data export and in-app account deletion | Legal/store | P1 | MVP |
| F-ACC-5 | Support-agent account tools | Foundation | P0 | MVP |
| F-ACC-7 | Sign in with Apple | Store (with iOS) | P1 | R1.1 |
| F-CRS-1 | A1–B1 course structure and content | Foundation | P1 | MVP |
| F-VOC-1 | A1–B1 word lists with article, plural, audio and examples | Foundation | P1 | MVP |
| F-TUT-4 | Capped voice mode and free-tier limits | Cost guardrail | P1 | MVP |
| F-TUT-5 | AI disclosure, report-a-mistake and safety | Legal/quality | P0 | MVP |
| F-SPK-2 | Speech recognition with low-confidence handling | Quality gate | P2 | MVP |
| F-SPK-5 | Voice usage metering | Cost guardrail | P0 | MVP |
| F-EXM-1 | Exam blueprint engine with four MVP blueprints | Foundation | P0 | MVP |
| F-EXM-8 | Non-affiliation statement and claims rules | Legal | P0 | MVP |
| F-ANL-4 | Event taxonomy and KPI dashboards | Foundation | P1 | MVP |
| F-SUB-1 | CMS-configured plan catalogue and free tier | Foundation | P0 | MVP |
| F-SUB-2 | Monthly, annual and one-time Level Pass plans | Foundation | P0 | MVP |
| F-SUB-3 | Play Billing and web payments (UPI, cards) with cross-channel entitlements | Foundation | P1 | MVP |
| F-SUB-4 | Add-ons and AI usage metering | Cost guardrail | P0 | MVP |
| F-SUB-5 | Renewal reminders, two-tap cancel, refunds and honest paywall | Legal | P0 | MVP |
| F-SUB-6 | GST invoices and dunning | Legal | P0 | MVP |
| F-CMS-1 | Content model, tagging, media library and bulk import | Foundation | P1 | MVP |
| F-CMS-2 | Two-person review workflow, AI provenance and versioning | Quality gate | P0 | MVP |
| F-CMS-3 | Localisation management | Foundation | P0 | MVP |
| F-CMS-4 | Blueprint editor and route cards | Foundation | P0 | MVP |
| F-CMS-5 | Configuration console (plans, flags, limits) | Foundation | P0 | MVP |
| F-CMS-6 | Support console | Foundation | P0 | MVP |
| F-CMS-7 | AI-quality review queue | Quality gate | P0 | MVP |
| F-CMS-8 | Human checkpoint operations | Foundation | P0 | MVP |
| F-CMS-9 | Role-based access control and audit log | Security | P1 | MVP |
| F-CMS-10 | Sponsor administration | Foundation | P0 | MVP |
| F-PLT-1 | Android app | Foundation | P2 | MVP |
| F-PLT-2 | Responsive web app | Foundation | P1 | MVP |
| F-PLT-4 | Accessibility, microphone permission flow and forced update | Legal/store | P0 | MVP |
| F-B2B-2 | Sponsor-sharing consent, withdrawal and aggregate-only view | Legal | P0 | MVP |

## 6. Value–effort view and the MVP cut line

Quadrants use Value (before confidence and effort) ≥ 3.5 as "high value" and E ≥ 4 as "high effort". Only MVP and R1.1 features are shown.

**Quick wins (high value, lower effort)** (40): F-EXM-4 Readiness panel with calibration rule (MVP); F-WRT-3 Rubric practice score and task-completion check (MVP); F-ONB-4 Plan generator with feasibility check (MVP); F-SPK-3 Speaking feedback report (task, grammar, vocabulary, fluency) (MVP); F-LST-3 Exam-mode listening with play rules (MVP); F-WRT-1 Exam writing tasks with exam-mode lockdown (MVP); F-EXM-3 Module practice mode and re-sit mode (MVP); F-CRS-2 Explanation language toggle (EN/HI/ML) (MVP); F-EXM-6 Human mock-oral checkpoint (ops-run) (MVP); F-GRM-2 Drills, mastery tracking and weak-topic sets (MVP); F-ANL-2 Error profile (MVP); F-ONB-1 Route picker with sourced requirements and exemptions (MVP); F-VOC-2 Spaced repetition and der/die/das gender drill (MVP); F-TUT-1 Tutor Q&A in the learner's language with level control (MVP); F-SPK-7 B2 and Pflege speaking tasks (R1.1); F-WRT-6 B2 and Pflege writing tasks (R1.1); F-CRS-4 Adaptive review insertion from errors (MVP); F-TUT-3 Scaffolding policy and learner-context awareness (MVP); F-CMS-4 Blueprint editor and route cards (MVP); F-ONB-3 Adaptive placement test with skip option (MVP); F-TUT-2 Role-play scenario library with correction modes (MVP); F-WRT-4 Rewrite and resubmit, free writing and model answers (MVP); F-EXM-5 Exam sprint plan (MVP); F-ANL-1 Learner progress view and exam-score trends (MVP); F-EXM-7 Real-result reporting for calibration (MVP); F-VOC-4 Care (Pflege) deck, collocations and B2 lists (R1.1); F-ONB-2 Exam, date and target-module capture (MVP); F-SPK-4 Shadowing, in-lesson speaking and playback (MVP); F-CMS-2 Two-person review workflow, AI provenance and versioning (MVP); F-CMS-3 Localisation management (MVP); F-CMS-7 AI-quality review queue (MVP); F-B2B-3 Consented sponsor dashboard and CSV export (MVP); F-CMS-8 Human checkpoint operations (MVP); F-VOC-3 Save-to-deck, exam topic decks and offline review (MVP); F-WRT-5 Human examiner writing review (R1.1); F-GAM-2 Exam countdown home card (MVP); F-PLT-3 Parity rule, offline, push deep links and data saver (MVP); F-GRM-6 B2 grammar topics (R1.1); F-CRS-3 Unit tests and test-out (MVP); F-LST-2 Practice player, transcript and save-to-deck (MVP)

**Big bets (high value, high effort)** (12): F-SPK-1 Exam speaking simulations with AI examiner and partner (MVP); F-WRT-2 Minimal-edit correction pipeline with checked explanations (MVP); F-EXM-1 Exam blueprint engine with four MVP blueprints (MVP); F-EXM-2 Original item bank and full mock mode (MVP); F-GRM-3 Root-cause diagnosis and gender–case remediation (MVP); F-EXM-11 telc Deutsch B1-B2 Pflege and Goethe B2 blueprints (R1.1); F-GRM-1 A1–B1 grammar topic library with L1 explanations (MVP); F-CRS-7 B2 course with B2 Pflege track (R1.1); F-CRS-1 A1–B1 course structure and content (MVP); F-SPK-2 Speech recognition with low-confidence handling (MVP); F-VOC-1 A1–B1 word lists with article, plural, audio and examples (MVP); F-LST-1 Graded listening library with question types (MVP)

**Fill-ins (lower value, lower effort)** (45): F-LST-6 B2 and care-setting listening items (R1.1); F-SUB-2 Monthly, annual and one-time Level Pass plans (MVP); F-CRS-5 Access rules, offline downloads and resume (MVP); F-ANL-3 Plan adherence and weekly summary (MVP); F-B2B-1 Sponsor accounts and licence codes (MVP); F-TUT-6 Care scenarios and save-to-review (R1.1); F-SUB-5 Renewal reminders, two-tap cancel, refunds and honest paywall (MVP); F-GRM-4 Offline reference tables (MVP); F-TUT-5 AI disclosure, report-a-mistake and safety (MVP); F-SUB-4 Add-ons and AI usage metering (MVP); F-CRS-6 Route variants and teacher/cultural notes (R1.1); F-GAM-4 Respectful reminder system (MVP); F-LST-5 Regional voices and speed ladder (R1.1); F-LST-4 Dictation (MVP); F-SUB-1 CMS-configured plan catalogue and free tier (MVP); F-B2B-4 Cohort targets, sponsor billing and manager roles (R1.1); F-ACC-1 Phone OTP and Google sign-in (MVP); F-ACC-3 Profile, session management and cross-device sync (MVP); F-GAM-1 Daily goal, streak and free freezes (MVP); F-GRM-5 Ask-the-tutor link and gender colour mode (R1.1); F-EXM-9 Exam-day guide and in-app checkpoint scheduling (R1.1); F-ANL-4 Event taxonomy and KPI dashboards (MVP); F-ANL-5 Experiments, predicted ready date and shareable report (R1.1); F-CMS-11 AI drafting assistant and item analytics (R1.1); F-EXM-10 Goethe A2 blueprint (R1.1); F-GAM-3 Learning-weighted XP and milestones (MVP); F-B2B-2 Sponsor-sharing consent, withdrawal and aggregate-only view (MVP); F-ACC-2 18+ gate, DPDP consent and consent centre (MVP); F-SPK-5 Voice usage metering (MVP); F-CMS-5 Configuration console (plans, flags, limits) (MVP); F-GAM-5 Weekly quests and opt-in leagues (R1.1); F-PLT-4 Accessibility, microphone permission flow and forced update (MVP); F-CMS-10 Sponsor administration (MVP); F-ACC-5 Support-agent account tools (MVP); F-ONB-5 Speaking sample in placement and retake (R1.1); F-SPK-6 Fluency trends and examiner export (R1.1); F-EXM-8 Non-affiliation statement and claims rules (MVP); F-SUB-6 GST invoices and dunning (MVP); F-CMS-6 Support console (MVP); F-SUB-7 Subscription pause and promo or referral codes (R1.1); F-ACC-4 Data export and in-app account deletion (MVP); F-ACC-6 Guest mode (try before sign-up) (R1.1); F-CMS-9 Role-based access control and audit log (MVP); F-ACC-7 Sign in with Apple (R1.1); F-ACC-8 Email sign-up and account linking (R1.1)

**Heavy lifts (lower value, high effort)** (6): F-TUT-4 Capped voice mode and free-tier limits (MVP); F-CMS-1 Content model, tagging, media library and bulk import (MVP); F-PLT-1 Android app (MVP); F-SUB-3 Play Billing and web payments (UPI, cards) with cross-channel entitlements (MVP); F-PLT-2 Responsive web app (MVP); F-PLT-5 iOS app (R1.1)

### MVP cut line

The priority score measures return on effort, so it favours cheap features. It decides release placement, not what to sacrifice. If the launch date must hold and capacity falls short, cut **non-mandatory MVP features in order of lowest value first** (Value before confidence and effort; ties broken by cutting the higher-effort feature first). Features that other MVP features depend on are excluded. Record every cut as a scope change (PRD section 7). Mandatory features are never cut; the launch moves instead.

| Cut order | ID | Feature | Value | Effort | Consequence of cutting |
|---|---|---|---|---|---|
| 1 | F-GAM-3 | Learning-weighted XP and milestones | 2.55 | 2 | Less visible reward for effort; the streak and exam countdown keep the habit loop going. Frees little capacity |
| 2 | F-GAM-1 | Daily goal, streak and free freezes | 2.75 | 1 | Weaker daily-habit loop and a D7/D30 retention risk. Frees very little capacity, so cut only as a last resort |
| 3 | F-LST-4 | Dictation | 2.95 | 1 | No precise-listening and spelling practice; listening comprehension items remain |
| 4 | F-GAM-4 | Respectful reminder system | 3.00 | 2 | Fall back to one fixed daily reminder with default quiet hours; no learner-chosen times or frequency control. Retention risk |
| 5 | F-GRM-4 | Offline reference tables | 3.15 | 1 | Learners look up forms in topic pages instead of fast offline tables; minor loss |
| 6 | F-ANL-3 | Plan adherence and weekly summary | 3.35 | 2 | Learners lose the on-track signal and weekly summary; plan drift goes unnoticed until the exam sprint |
| 7 | F-CRS-3 | Unit tests and test-out | 3.50 | 2 | Progress is confirmed by lesson completion only; learners with prior German must work through units they already know |
| 8 | F-VOC-3 | Save-to-deck, exam topic decks and offline review | 3.60 | 2 | Learners cannot save words from lessons or study topic decks; core spaced repetition remains |


**Excluded from the cut list because other MVP features depend on them:** F-B2B-1 (needed by the mandatory sponsor-consent feature F-B2B-2 and the B2B launch goal); F-CRS-5 (access rules are needed by the paywall and free tier (F-SUB-1)); F-LST-2 (transcripts are required for accessibility (X-NFR-07)); F-LST-1 (the Hören library is needed by exam-mode listening (F-LST-3)); F-PLT-3 (offline support implements the cross-cutting requirement X-NFR-04, and push notifications carry reminders).

Cutting all eight frees only 13 of the MVP's 193 effort points. If more capacity is needed, the realistic lever is **content scope**, not features: launch with the A1 and B1 exam tracks plus A2 lessons, and two full mocks per exam instead of four, then add the rest within 8 weeks of launch.

## 7. Never-cut core

These non-mandatory MVP features have the highest value and carry the positioning ("exam-ready, not just app-active"). If any of them slips, the launch slips:

- **F-EXM-2 Original item bank and full mock mode** (value 5.00)
- **F-EXM-4 Readiness panel with calibration rule** (value 5.00)
- **F-SPK-1 Exam speaking simulations with AI examiner and partner** (value 5.00)
- **F-WRT-2 Minimal-edit correction pipeline with checked explanations** (value 5.00)
- **F-GRM-3 Root-cause diagnosis and gender–case remediation** (value 4.80)
- **F-WRT-3 Rubric practice score and task-completion check** (value 4.80)
- **F-EXM-3 Module practice mode and re-sit mode** (value 4.55)
- **F-GRM-1 A1–B1 grammar topic library with L1 explanations** (value 4.55)
- **F-LST-3 Exam-mode listening with play rules** (value 4.55)
- **F-ONB-4 Plan generator with feasibility check** (value 4.55)
- **F-SPK-3 Speaking feedback report (task, grammar, vocabulary, fluency)** (value 4.55)
- **F-WRT-1 Exam writing tasks with exam-mode lockdown** (value 4.55)

## 8. Re-scoring cadence

- **After Phase 0:** re-score Confidence and Business value using interview, smoke-test, concierge-pilot and sponsor evidence; re-run the placement rules.
- **Before each release planning cycle:** re-score Effort with engineering and the curriculum lead; review every override.
- **After MVP launch (day 30 and day 90):** re-score Readiness impact with real usage and mock-to-real calibration data.
- Any change in release placement is reflected in the PRD priority tables and USER_STORIES.md in the same change.
