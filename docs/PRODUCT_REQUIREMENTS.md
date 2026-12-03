# DeutschAI — Product Requirements Document

**Product:** DeutschAI, an AI German exam coach for web, Android and iOS
**Document owner:** Product (Principal PM)
**Status:** Draft v1.0 for review. Requirements only: this document contains no architecture, code or implementation plan.
**Date:** 3 December 2026
**Companion documents:**
- [USER_STORIES.md](USER_STORIES.md): the full story backlog with acceptance criteria. Every story ID in this PRD resolves there.
- [FEATURE_PRIORITY_MATRIX.md](FEATURE_PRIORITY_MATRIX.md): the scoring and release placement of every feature.
- [BUSINESS_MARKET_RESEARCH.md](BUSINESS_MARKET_RESEARCH.md): the evidence behind the target users, positioning, pricing and risks. Statistics in this PRD come from that report and keep its evidence labels where they matter.

---

## How to read this document

- **Part 1** (sections 1–9) sets the product frame: the problem, goals, non-goals, users, release plan, priority rules and the cross-cutting requirements every module inherits.
- **Part 2** (modules M01–M16) gives each module the nine required sections: objective, target user, user stories, functional requirements, non-functional requirements, dependencies, acceptance criteria, MVP priority and future improvements.
- **Part 3** separates MVP from future releases in one place, then lists success metrics, open questions and release gates.

A reader with five minutes should read sections 1, 3, 6 and 17.

### ID conventions

| Item | Format | Example |
|---|---|---|
| Module | `M##` | M07 Speaking and Pronunciation |
| User story | `US-<MOD>-##` | US-SPK-03 |
| Functional requirement | `<MOD>-FR-##` | SPK-FR-04 |
| Module non-functional requirement | `<MOD>-NFR-##` | SPK-NFR-02 |
| Cross-cutting non-functional requirement | `X-NFR-##` | X-NFR-07 |

Module codes: ACC accounts, ONB onboarding and placement, CRS courses, GRM grammar, VOC vocabulary, TUT AI tutor, SPK speaking, LST listening, WRT writing, EXM exam preparation, ANL analytics, GAM gamification, SUB subscriptions, CMS admin CMS, PLT platforms, B2B sponsor portal.

---

# Part 1 — Product frame

## 1. Product summary

DeutschAI helps adults who must **prove** their German get ready to pass the official exam on the first attempt, at a fraction of the cost of classroom courses. These are adults applying for a spouse visa, a nursing licence, a university place, an Opportunity Card or settlement. The launch market is India.

The product combines five things:
1. Structured CEFR courses (A1–C1 over time; A1–B1 at MVP).
2. German-specific grammar and vocabulary training, built around the gender → case → adjective-ending error chain.
3. An AI tutor, plus AI feedback on speaking and writing, designed as a guard-railed practice partner rather than an answer machine.
4. Format-faithful practice for Goethe, telc, ÖSD and TestDaF exams, with a readiness estimate per exam module.
5. Human checkpoints (certified examiners) at the moments that matter.

**DeutschAI is not affiliated with the Goethe-Institut, telc gGmbH, ÖSD or the TestDaF-Institut, issues no certificates, and makes no pass guarantees.** This statement is a product requirement (X-NFR-14), not just a legal footnote.

## 2. Problem statement

Every step of the route to Germany has a fixed German-level gate:
- **A1** for spousal reunification (waived when the sponsor holds an EU Blue Card or a skilled-worker permit) [Verified];
- **B1** for settlement and naturalisation;
- **B2** for nurses: the German missions in India require B2 for the recognition visa in care professions, and the licence needs B2 [Verified, official sources, 3 Dec 2026];
- **B2/C1** for German-taught degrees.

The only proof accepted is an official certificate. In India a Goethe B1 exam costs ₹20,000 from January 2027, a single-module re-sit ₹5,000, and exam slots are scarce. The route to B1 through Goethe classes costs ₹85,500 (Delhi, ₹28,500 a level) to ₹96,000 (most other centres, ₹32,000 a level) in course fees, plus 36 weeks of fixed timetables. Private institutes charge about ₹11,000–25,000 a level [Verified prices, 3 Dec 2026; derived totals].

Mass-market apps are cheap but stop short of what these learners need. None of Duolingo, Babbel, Busuu or Lingoda trains learners in the actual exam formats. Their speaking and writing feedback is shallow, and they don't explain German's hardest grammar to Indian learners in their own language. General AI chatbots will happily converse, but they over-correct, lose accuracy in German and teach nothing in a structured way.

**The cost of not solving it:** learners lose exam fees and months to failed attempts. Recruiters and nursing programmes pay classroom rates for every B1 pass. Fraudulent "guaranteed" agents fill the trust gap.

## 3. Goals

**User goals**
1. **Pass on the first attempt.** Among learners DeutschAI rates "ready" for an exam module, ≥ 80% report passing that module (Release 1.1 onward, once calibration data exist).
2. **Reach the target level faster and cheaper than classes.** Median time from A1 start to a B1-ready rating is ≤ 9 months at ≥ 45 minutes a day, for a total spend under 30% of the Goethe classroom route.
3. **Speak and write with less fear.** ≥ 70% of active learners complete at least one speaking or writing task a week. Self-reported speaking confidence rises by ≥ 1 point (5-point scale) after 8 weeks.

**Business goals**
4. **Prove retention and willingness to pay in the beachhead.** Day-30 retention ≥ 8–10% (education benchmark about 2%), free-to-paid conversion ≥ 4–6% of monthly actives, refund rate < 5%, NPS ≥ 40.
5. **Prove a non-learner payer.** At least 2 paying B2B sponsors (nurse recruiters, institutes or consultancies) within 6 months of MVP launch. The B2B cost per B1-ready learner should be ≥ 40% below the ₹85,500 classroom benchmark.
6. **Keep AI affordable.** AI cost of goods sold ≤ 30% of revenue at MVP price points.

Targets are hypotheses carried over from the research report's KPI table. They become commitments only after the Phase 0 validation gate.

## 4. Non-goals

| Non-goal | Why it is out of scope |
|---|---|
| Issuing certificates, "official" scores or pass guarantees | Only certifying bodies can do this; claiming otherwise is a legal and trust risk |
| Competing with Duolingo for casual, no-deadline learners | Duolingo offers free content to B2 and bundles AI practice; there is no edge for a new entrant. Casual learners are top of funnel only |
| Learners under 18 at MVP | Adult-only launch avoids India DPDP verifiable-parental-consent obligations; the core segments are adults |
| A live-tutor marketplace (Preply-style) | Human time is used only for scarce, high-value checkpoints; a marketplace is a different business |
| Languages other than German | Depth in German is the differentiator |
| Booking official exam slots or scraping certifier sites | Legal and trust risk; DeutschAI links to official booking only |
| Institutional placement decisions (admission or hiring gates) | Would likely bring the product into EU AI Act Annex III high-risk scope; sponsors see progress, not pass/fail decisions |
| Architecture, vendor selection or implementation planning | Out of scope for this document by instruction |

## 5. Target users

### Learner personas (from the research report)

| ID | Persona | Route and target level | Payer | Release focus |
|---|---|---|---|---|
| **P6** | **Sana, the exam candidate** (27, Delhi; spouse of a Blue Card holder, or anyone with a booked exam date) | A1 (spouse visa), B1 (settlement, nursing), B2 later | Self | **MVP primary** |
| **P4** | **Anju, the nurse** (26, Kottayam, Kerala; enrolled with a recruiter) | A1 → B1 → **B2** (B2 is required for the recognition visa and the licence) | Recruiter or programme, sometimes self | **MVP primary** |
| **P3** | **Kavya, the professional / Opportunity Card applicant** (29, Bengaluru, QA engineer) | A1 → B1/B2 | Self | MVP secondary |
| **P2** | **Arjun, the student going to Germany** (24, Hyderabad) | A1–B1 (English-taught degree); B2–C1 and TestDaF (German-taught) | Self or parents | Release 2 |
| **P5** | **Olena or Ahmad, the migrant already in DACH** | A2 → B1 (DTZ), B1 → B2 job German | Jobcenter, employer, VHS | Release 3 |
| **P1** | **Riya, the curious beginner** (22, Pune) | A1–A2, no deadline | Mostly free | Funnel only |

### Internal and partner users

| ID | User | Needs |
|---|---|---|
| **I1** | Content editor (German teacher) | Author and localise lessons, items and audio |
| **I2** | Content reviewer (certified teacher, native or C2) | Approve content and AI output before it reaches learners |
| **I3** | Examiner (licensed or experienced Goethe/telc examiner) | Deliver human mock orals and writing reviews |
| **I4** | Support agent | Resolve billing, access and "the AI was wrong" reports |
| **I5** | Platform administrator | Manage roles, configuration, feature flags and audit |
| **I6** | Sponsor cohort manager (recruiter trainer, institute coordinator) | Enrol learners, track cohort progress, export reports |

## 6. Release plan and MVP definition

This PRD assumes the **Phase 0 validation gate** in the research report has been passed: ≥ 3 of 5 KPIs met, including at least one B2B letter of intent. If it has not, nothing in this document should be built.

| Release | Indicative timing (after gate) | Theme | Scope highlights |
|---|---|---|---|
| **MVP (R1.0)** | Month 0 → launch | **India beachhead: A1–B1 exam readiness** | Android + responsive web. A1, A2 and B1 courses. Grammar Academy and Vocabulary Builder for A1–B1. Text-first AI tutor with capped voice. Exam Sprechen and Schreiben practice with AI feedback. Goethe A1, Goethe B1, telc A1 and telc B1 blueprints. Learner dashboard. Streaks and exam countdown. Free, monthly, annual and Level Pass plans. Admin CMS with two-person review. Minimal sponsor portal. Human checkpoints run manually by operations. Explanations in English, Hindi and Malayalam |
| **R1.1** | ≤ 6 months after MVP | **Fast follow and the nurse B2 track** | **B2 course with B2 Pflege track; telc Deutsch B1-B2 Pflege and Goethe B2 blueprints** (pulled forward from R2 because nurses need B2 for the visa). iOS app. Goethe A2 blueprint. Tamil and Telugu explanations. Hindi and Malayalam UI. In-app human checkpoint scheduling. Calibrated readiness estimates. Care-German (Pflege) vocabulary and tutor scenarios. Fuller sponsor dashboard. Human writing review. Opt-in leagues |
| **R2** | Months 12–24 | **Deepen India, follow the diaspora** | ÖSD and telc B2 blueprints. Job-interview German. Phoneme-level pronunciation (after bias audit). Study groups. GDPR readiness for EU-resident users |
| **R3** | Months 24–36 | **Advanced levels and new corridors** | C1 course. TestDaF and Goethe C1 blueprints. DTZ. New corridor languages (Ukrainian, Arabic, Turkish, Dari and others). B2G deployments after an EU AI Act Annex III review |

### MVP in one paragraph

An Indian adult downloads the Android app or opens the website and picks a route (for example "Nursing in Germany", which needs B2 and starts with the A1–B1 path) and an exam date. A 15-minute placement test lands them on the right A1–B1 lesson, with a day-by-day plan to the exam. They study structured lessons with explanations in English, Hindi or Malayalam. They drill the gender–case chain and review vocabulary with spaced repetition. They practise speaking and writing in the real exam formats with an AI that corrects minimally and explains every change. They watch a practice score per exam module rise. Before the exam they can book a human mock oral. They pay ₹699 a month, ₹4,999 a year, or a one-time Level Pass with no auto-renewal. Their recruiter can enrol them with a licence code and see cohort progress, with the learner's consent.

## 7. Priority scheme

| Priority | Meaning | Release |
|---|---|---|
| **P0** | Must have. The MVP does not ship without it; cutting it breaks the core "get exam-ready" promise or a legal or store obligation | MVP (R1.0) |
| **P1** | Should have. Clear value; a fast follow within 6 months of launch | R1.1 |
| **P2** | Could have. Planned for the second year; design now so it is not blocked later | R2 |
| **P3** | Later. Documented as architectural insurance; not committed | R3+ |

A story or requirement inherits the **highest-priority release in which it first ships**. Scoring rules behind these placements are in [FEATURE_PRIORITY_MATRIX.md](FEATURE_PRIORITY_MATRIX.md). Any addition to P0 scope needs an equal removal or an agreed date change (scope-change rule).

## 8. Product principles

1. **Exam-ready, not app-active.** Every feature should move a measurable exam-module score. Engagement mechanics serve study, never the other way round.
2. **Structured AI, never unguarded AI.** The AI tutor scaffolds before it answers (a guarded maths tutor raised practice grades by 127%, while unguarded use later lowered scores by 17%). Correction is minimal-edit, and every explanation goes through a check step. Uncertainty is shown, not hidden.
3. **German, decoded.** Gender, case, adjective endings and word order get first-class diagnosis, not generic "grammar mistakes".
4. **Your language, your journey.** Explanations in the learner's first language. Route-specific content (spouse visa, nursing, Opportunity Card).
5. **Honest by design.** No auto-renewal traps, one-tap cancellation, clear refunds, no pass guarantees, published outcomes once statistically meaningful.
6. **Human where it counts.** Teachers approve content; examiners run checkpoints; AI provides unlimited practice in between.
7. **Built for Indian devices and networks.** Mid-range Android phones, patchy mobile data, shared devices.

## 9. Cross-cutting requirements (apply to every module)

### 9.1 Cross-cutting non-functional requirements

| ID | Category | Requirement | Priority |
|---|---|---|---|
| X-NFR-01 | Performance | Non-AI screens render usable content in ≤ 2.0 s at p90 on a reference mid-range Android device (4 GB RAM, 2022 chipset) over a 4G connection of ≥ 5 Mbps | P0 |
| X-NFR-02 | Performance (AI) | Text AI responses stream the first token in ≤ 2.5 s at p90. Speaking feedback completes in ≤ 8 s at p90 for a 60-second answer. Writing feedback completes in ≤ 15 s at p90 for 150 words | P0 |
| X-NFR-03 | Availability | Learner-facing services ≥ 99.5% monthly availability at MVP, ≥ 99.9% from R2. Planned maintenance is outside 06:00–23:00 IST | P0 |
| X-NFR-04 | Offline | Downloaded lessons, vocabulary reviews and grammar drills work offline and sync within 60 s of reconnecting without losing progress. AI features clearly show they need a connection | P0 |
| X-NFR-05 | Device support | Android 9+ (target ≥ 95% of active Indian Android devices; confirm from store data). iOS 16+ from R1.1. Web: the latest two major versions of Chrome, Edge, Safari and Firefox, responsive down to a 360 px width | P0 |
| X-NFR-06 | App size and data | Android install size ≤ 60 MB. Audio streams at adaptive bitrate. A "data saver" mode cuts media data use by ≥ 50% | P0 |
| X-NFR-07 | Accessibility | WCAG 2.2 AA on web. Platform accessibility APIs (TalkBack, VoiceOver) on mobile. Every audio item has a transcript, and every image used for meaning has alt text. Colour is never the only carrier of meaning (for example gender colours also carry der/die/das text) | P0 |
| X-NFR-08 | Localisation | UI strings externalised from day one. MVP UI in English. Learner-facing explanations in English, Hindi and Malayalam at MVP; Tamil and Telugu in R1.1. Hindi and Malayalam UI in R1.1. Unicode support for all Indic scripts and for German characters (ä, ö, ü, ß), including ß/ss and umlaut-transliteration tolerance in input | P0 |
| X-NFR-09 | Privacy (India) | Comply with the DPDP Act 2023 and DPDP Rules 2025: notice and consent in plain language in the learner's UI language; purpose limitation; consent withdrawal as easy as consent; a grievance contact; breach notification. Adults only (18+) at MVP | P0 |
| X-NFR-10 | Privacy (EU) | GDPR compliance before actively marketing to EU-resident users (R2) | P2 |
| X-NFR-11 | Voice data | Voice recordings are kept for at most 30 days by default, for feedback and dispute purposes. Use for model improvement is a separate opt-in, off by default. Learners can delete recordings at any time | P0 |
| X-NFR-12 | Security | OWASP ASVS Level 2 for web and API surfaces; OWASP MASVS for mobile apps. Encryption in transit (TLS 1.2+) and at rest. Least-privilege admin access with MFA for every internal user. An independent security test before launch | P0 |
| X-NFR-13 | AI transparency | Every AI-generated output is labelled as AI-generated. Learners are told when they are talking to an AI (EU AI Act Article 50 style disclosure, adopted globally). AI scores are labelled "practice estimate" until calibrated (see EXM-FR-11) | P0 |
| X-NFR-14 | Non-affiliation and claims | Every exam-related screen carries a visible non-affiliation statement. No copy may promise certification, pass guarantees, visas or "native fluency". Exam names are used only descriptively, subject to legal review (OQ-03) | P0 |
| X-NFR-15 | AI quality gates | No AI feature ships, or changes model or prompt, without passing its evaluation set (defined per module) at the stated threshold. Evaluation results are kept for audit | P0 |
| X-NFR-16 | AI cost guardrail | AI cost per paying user per month ≤ 30% of that user's net revenue at plan level. Voice minutes are metered per plan (see SUB-FR-07), and cost dashboards alert at 80% of budget | P0 |
| X-NFR-17 | Content safety | AI outputs pass safety filtering (harassment, sexual content, self-harm, extremism) suited to an adult education product. Role-plays refuse unsafe scenarios and redirect | P0 |
| X-NFR-18 | Observability | Every user-visible failure is logged with a correlation ID. Learner-facing errors show a plain-language message and a retry action, never a stack trace | P0 |
| X-NFR-19 | Analytics consent | Product-analytics events respect consent settings. No third-party advertising SDKs in the learning surfaces | P0 |
| X-NFR-20 | Scalability | Handle 10× the MVP launch peak (planning assumption: 5,000 concurrent learners, 500 concurrent voice sessions) without degrading past X-NFR-01/02 | P0 |

### 9.2 AI quality framework (applies to M04, M06, M07, M09, M10)

The research shows three AI failure modes that matter most for German learners:
1. **Unreliable explanations.** One-shot GPT-4 explained only about 60% of German learner errors correctly; a two-step pipeline reached about 94%.
2. **Over-correction.** Models rewrite text instead of making minimal edits.
3. **Accent-driven speech-recognition errors.** One model averaged 19.7% word error rate on internationally accented speech, against 2.7% on clean read speech; no benchmark exists for Indian-accented German.

Every AI feature therefore must:

| Rule | Requirement |
|---|---|
| Gold evaluation sets | Teacher-annotated sets per feature: ≥ 1,000 learner errors for writing, ≥ 300 learner speech samples from Indian speakers of German across Hindi-, Malayalam-, Tamil- and Telugu-L1 groups, and ≥ 500 tutor Q&A pairs. Sets are refreshed quarterly |
| Release thresholds | Error-explanation accuracy ≥ 90%. Over-correction (edits beyond what a reviewer marks necessary) ≤ 10%. Speaking-feedback agreement with examiner judgements on task completion ≥ 80%. Tutor factual-error rate on grammar answers ≤ 3% |
| Uncertainty handling | When the system's confidence is below threshold it says so ("I'm not sure about this one; a teacher will check it"), routes the item to the review queue (CMS-FR-12) and never presents a guess as fact |
| Report-a-mistake | Every AI output has a one-tap "This looks wrong" action that captures the context for review. Target: 95% of reports triaged within 3 working days |
| Fairness | Speaking accuracy and scores are reported by L1 group. A gap of > 5 percentage points between groups blocks release of score-bearing features for the affected group |
| Human oversight | AI-generated learning content (exercises, examples, explanations) is never published without human review (CMS-FR-05) |


---

# Part 2 — Module requirements

Each module follows the same nine sections. Story text here is abbreviated; the full story with Given/When/Then acceptance criteria is in [USER_STORIES.md](USER_STORIES.md). The acceptance criteria in this document are **module-level release criteria**: the conditions under which the module as a whole is accepted.

---

## M01 — User Accounts and Profiles

**MVP priority: P0.** Every other module depends on identity, consent and sync.

### 1. Product objective
Let an Indian adult start learning in under two minutes. Keep progress safe across phone, laptop and shared devices. Give learners real control over their data and consents, so that "honest by design" is visible from the first screen.
**Module metric:** sign-up completion ≥ 85% of users who start sign-up; time from app open to first lesson ≤ 2 minutes at the median.

### 2. Target user
All learner personas (P1–P6). Support agent (I4) and administrator (I5) for account operations.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-ACC-01 | As an exam candidate, I want to sign up with my mobile number and a one-time code, so that I don't need to create or remember a password | P0 |
| US-ACC-02 | As a learner, I want to sign in with my Google account, so that sign-up takes one tap | P0 |
| US-ACC-03 | As a new learner, I want to confirm I am 18 or older and see in plain language what data DeutschAI collects and why, so that I can consent knowingly | P0 |
| US-ACC-04 | As a working professional, I want my progress, plan and subscription to sync between phone and laptop, so that I can study on whichever device I have | P0 |
| US-ACC-05 | As a learner, I want to set my explanation language, target exam, daily goal and notification times, so that the app fits my life | P0 |
| US-ACC-06 | As a learner, I want to download my data and delete my account from inside the app, so that I stay in control of my information | P0 |
| US-ACC-07 | As a learner, I want to switch voice-recording retention, model-improvement use and sponsor sharing on or off separately, so that I share only what I choose | P0 |
| US-ACC-08 | As a curious beginner, I want to try one lesson before signing up, so that I can judge the product first | P1 |
| US-ACC-09 | As an iPhone user, I want to sign in with Apple, so that I can keep my email private | P1 |
| US-ACC-10 | As a learner who prefers email, I want to sign up with email and password, so that I am not tied to a phone number | P1 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| ACC-FR-01 | Support sign-up and sign-in with mobile number + OTP (India +91 first, other country codes supported), with resend after 30 s, at most 5 attempts per 15 minutes, and fallback to voice OTP | P0 |
| ACC-FR-02 | Support Google sign-in on Android and web | P0 |
| ACC-FR-03 | Show an age gate (18+) and a layered privacy notice before any learning data is stored. Record consent version, timestamp and channel | P0 |
| ACC-FR-04 | Maintain one learner profile: display name, explanation language (L1), UI language, route, target exam(s) and date(s), current level, daily goal (minutes), notification preferences and time zone | P0 |
| ACC-FR-05 | Sync progress, plan, saved vocabulary, settings and entitlements across devices within 60 s of a change while online; resolve conflicts by keeping the most recent progress per item (never losing completions) | P0 |
| ACC-FR-06 | Provide a consent centre with independent toggles: voice retention (default on, 30 days), use of my recordings and texts to improve models (default off), sharing progress with a sponsor (default off until a code is redeemed, then explicit opt-in), and marketing messages (default off) | P0 |
| ACC-FR-07 | Self-service data export (machine-readable plus human-readable summary) delivered within 72 h, and in-app account deletion that completes within 30 days, with a 7-day undo window and a confirmation that names what is deleted | P0 |
| ACC-FR-08 | Session management: view active devices, sign out remotely, auto sign-out after 90 days inactive on web | P0 |
| ACC-FR-09 | Support-agent tools (via CMS): look up an account by phone or email, view entitlements and consent history (read-only), and trigger OTP reset, with every access logged | P0 |
| ACC-FR-10 | Guest mode: one starter lesson and the placement test without an account; progress carries over on sign-up | P1 |
| ACC-FR-11 | Sign in with Apple on iOS, with the same account-linking rules as Google | P1 |
| ACC-FR-12 | Email + password sign-up, with email verification and a breached-password check | P1 |
| ACC-FR-13 | Account linking: merge a phone account and a Google account owned by the same person after verification of both | P1 |
| ACC-FR-14 | Learners under 18 with verifiable parental consent (only if a school or teen segment is approved) | P3 |

### 5. Non-functional requirements
- **ACC-NFR-01:** OTP delivery ≥ 98% within 30 s across major Indian carriers. Monitor per carrier.
- **ACC-NFR-02:** Authentication endpoints rate-limited and protected against SIM-swap-style abuse (device binding, risk signals on number change).
- **ACC-NFR-03:** Personal data minimised. No collection of date of birth beyond the 18+ confirmation, and no caste, religion or similar sensitive attributes.
- **ACC-NFR-04:** Consent records immutable and retrievable for audit for the legally required period.
- Inherits X-NFR-09, X-NFR-12 and X-NFR-08.

### 6. Dependencies
- SMS/voice OTP provider with Indian DLT-registered templates.
- Google Identity (Android, web); Apple Sign-In (R1.1).
- Legal: DPDP notice text, consent wording and grievance-officer details (OQ-05).
- M13 entitlements, M14 support tools, M16 sponsor sharing.

### 7. Acceptance criteria (module release)
- [ ] A new user on the reference Android device reaches the first lesson in ≤ 2 minutes at the median in usability testing (n ≥ 20).
- [ ] No learning data is written before the 18+ confirmation and the consent record exist (verified by test).
- [ ] Progress made offline on device A appears on device B within 60 s of A reconnecting, with no lost completions in a 500-case sync test.
- [ ] Data export and account deletion work end to end, including removal from analytics and AI-review stores, and are verified by QA and privacy review.
- [ ] Each consent toggle changes downstream behaviour (for example, model-improvement off ⇒ the sample is excluded from training exports), verified by test.
- [ ] Every support-agent account access appears in the audit log.

### 8. MVP priority
**P0 in MVP:** ACC-FR-01 to 09. **R1.1:** guest mode, Apple sign-in, email sign-up, account linking. **R3+:** under-18 support.

### 9. Future improvements
- R1.1: guest mode and account linking.
- R2: passkeys; family or household plans with separate profiles on one device.
- R3: SSO for sponsors and institutions (SAML/OIDC); verifiable parental consent if a teen segment is approved.

---

## M02 — Onboarding, Goal Setting and Placement

**MVP priority: P0.** The free diagnostic is the acquisition hook named in the research report, and the plan to the exam date is the core commitment device.

### 1. Product objective
Turn "I need German for my visa" into a concrete level, exam, start point and daily plan within 20 minutes. Tell the learner honestly whether their date is realistic.
**Module metric:** ≥ 70% of sign-ups complete onboarding; ≥ 60% of those finish the placement test; ≥ 50% start the first planned lesson within 24 h.

### 2. Target user
P6 exam candidate and P4 nurse (primary), P3 professional, P1 curious beginner.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-ONB-01 | As a spouse-visa applicant, I want to choose my route and see which German level and exams it needs, with links to the official source, so that I prepare for the right certificate | P0 |
| US-ONB-02 | As an exam candidate, I want to enter my exam date (or say I haven't booked yet), so that my plan works backwards from it | P0 |
| US-ONB-03 | As a learner with some German, I want a short adaptive placement test, so that I don't repeat what I already know | P0 |
| US-ONB-04 | As a complete beginner, I want to skip the placement test and start at A1, so that I don't face a test I can't do | P0 |
| US-ONB-05 | As a nurse working shifts, I want a personalised weekly study plan with daily minutes to my exam date, so that I know what to do each day | P0 |
| US-ONB-06 | As an exam candidate with a tight date, I want to be told honestly if my date is unrealistic and given options, so that I don't waste an exam fee | P0 |
| US-ONB-07 | As a learner, I want to record a short speaking sample in the placement test, so that my speaking level is part of my starting point | P1 |
| US-ONB-08 | As a returning learner, I want to retake the placement test after a break, so that my plan reflects my current level | P1 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| ONB-FR-01 | Route picker with at least: spouse/family reunification, nursing/healthcare, Opportunity Card/job seeker, skilled-worker job, Ausbildung, university study, settlement/naturalisation, general interest. Each route shows the typical required level, accepted exam families and known exemptions (for example no A1 needed when the spouse's sponsor holds an EU Blue Card or a skilled-worker permit; Opportunity Card language proof only on the points route), with a "last verified" date and an official source link maintained in the CMS (CMS-FR-09). Follow-up questions (such as the sponsor's permit type) refine the requirement shown | P0 |
| ONB-FR-02 | Every route card shows a disclaimer that requirements change and that the official authority or employer decides. DeutschAI gives guidance, not legal advice | P0 |
| ONB-FR-03 | Capture the target exam (from the MVP blueprints: Goethe A1, Goethe B1, telc A1, telc B1), the date or "not booked", and the target modules (all, or specific modules for a re-sit) | P0 |
| ONB-FR-04 | Adaptive placement test of ≤ 15 minutes covering grammar, vocabulary, reading and listening from pre-A1 to B1, ending with a CEFR estimate per skill and a recommended start lesson | P0 |
| ONB-FR-05 | Skip option ("I'm a complete beginner") that starts at A1 Unit 1 | P0 |
| ONB-FR-06 | Plan generator: from start level, target level, exam date and daily minutes, generate a weekly plan that mixes course lessons, grammar, vocabulary, speaking, writing and mocks. The plan rebalances weekly from actual progress and missed days | P0 |
| ONB-FR-07 | Feasibility check: if the expected hours needed exceed the available hours before the exam date by > 20%, show the gap and options (increase daily minutes, move the date, target fewer modules, or add human checkpoints). Hours-per-level assumptions are configurable in the CMS | P0 |
| ONB-FR-08 | Optional 60-second speaking sample scored for an indicative speaking band (label: practice estimate) | P1 |
| ONB-FR-09 | Placement retake allowed after 30 days, or on request by a support agent | P1 |
| ONB-FR-10 | Route content for in-DACH migrants (DTZ, Leben in Deutschland test awareness) and students (TestDaF, DSH awareness) | P2 |

### 5. Non-functional requirements
- **ONB-NFR-01:** The placement test estimate agrees with a teacher-administered placement within ±1 CEFR sub-level for ≥ 75% of a validation sample (n ≥ 150) before launch.
- **ONB-NFR-02:** The placement test works on a 3G-quality connection (≤ 1 Mbps) with audio pre-buffered.
- **ONB-NFR-03:** Route requirement content is reviewed at least every 90 days; stale content (> 120 days) is flagged automatically in the CMS.

### 6. Dependencies
- Verified language-requirement facts (research follow-up in progress; see OQ-01).
- M03 course map and CEFR tagging; M10 exam blueprints; M14 CMS for route content and item bank; calibrated item bank (≥ 400 placement items with difficulty parameters).

### 7. Acceptance criteria (module release)
- [ ] Every route card shows a level, accepted exam families, an official source link and a last-verified date no older than 90 days at launch.
- [ ] The placement accuracy validation (ONB-NFR-01) is met and documented.
- [ ] For 20 scripted learner scenarios, the plan generator produces plans that a teacher panel rates "realistic" in ≥ 18.
- [ ] The feasibility warning fires in every test case where hours needed exceed hours available by > 20%, and never blocks the learner from continuing.
- [ ] No copy implies that DeutschAI decides visa or recognition outcomes (claims review sign-off).

### 8. MVP priority
**P0 in MVP:** ONB-FR-01 to 07. **R1.1:** speaking sample and retake. **R2:** student and in-DACH route content.

### 9. Future improvements
- R1.1: speaking sample in placement; plan sharing with a sponsor.
- R2: calendar integration (Google Calendar) for study sessions; route content for students and in-DACH migrants.
- R3: corridor-specific routes (Kenya, the Philippines, Uzbekistan and others).

---

## M03 — Structured German Courses (CEFR A1–C1)

**MVP priority: P0 for A1, A2 and B1.** B2 (with the Pflege track) is R1.1, C1 is R3.

### 1. Product objective
Give learners a complete, teacher-designed path through each CEFR level. It should integrate the four skills and German-specific grammar, so that someone who follows it is ready for that level's exam without buying anything else.
**Module metric:** ≥ 40% of learners who start a unit complete it. Median unit-test score ≥ 70%. Level completion within the planned time for ≥ 50% of on-plan learners.

### 2. Target user
P6, P4, P3 (MVP); P4 at B2 (R1.1); P2 (R2–R3, B2–C1); P5 (R3); P1 as top-of-funnel A1.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-CRS-01 | As a beginner, I want to follow a structured A1 course of units and lessons in a clear order, so that I always know what to study next | P0 |
| US-CRS-02 | As a learner, I want each lesson to state what I'll be able to do afterwards and to practise reading, listening, speaking and writing, so that I build all four exam skills | P0 |
| US-CRS-03 | As a Malayalam-speaking nurse, I want to switch explanations to Malayalam (or Hindi or English), so that I understand grammar the first time | P0 |
| US-CRS-04 | As a learner, I want a unit test that confirms my progress, and the option to test out of units I already know, so that I don't waste time | P0 |
| US-CRS-05 | As a learner with patchy mobile data, I want to download units and study offline, so that I can learn on the bus or during breaks | P0 |
| US-CRS-06 | As a learner, I want my past mistakes to come back automatically as review items inside lessons, so that I fix weak points without planning it myself | P0 |
| US-CRS-07 | As a learner switching devices, I want to resume exactly where I stopped, so that I never redo or lose work | P0 |
| US-CRS-08 | As a nurse, I want lesson examples set in hospital and care situations where it makes sense, so that what I learn is useful in my future job | P1 |
| US-CRS-09 | As a nurse past B1, I want a B2 course with a care-German (Pflege) track, so that I can reach the B2 level my visa and licence require | P1 |
| US-CRS-10 | As a student heading to a German-taught degree, I want a C1 course, so that I can meet university entry requirements | P3 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| CRS-FR-01 | Course structure: Level → Unit → Lesson → Activity. Every lesson is tagged with CEFR level, can-do descriptors, grammar topics, vocabulary set, skills and exam-task relevance | P0 |
| CRS-FR-02 | MVP content scope: A1, A2 and B1. Planning assumption: about 12 units × 5 lessons per level (about 180 lessons total), each lesson 10–15 minutes, plus a unit test per unit and a level test per level. Final counts are set by the curriculum lead | P0 |
| CRS-FR-03 | Activity types at MVP: explanation card, example with audio, multiple choice, gap fill, drag-to-order (word order), sentence transformation, matching, listening with questions, dictation, short speaking response (M07), short writing response (M09) and dialogue role-play (M06) | P0 |
| CRS-FR-04 | Explanation language toggle (English, Hindi, Malayalam at MVP) on every explanation card, without leaving the lesson. German example text stays in German | P0 |
| CRS-FR-05 | Unit tests (pass mark configurable, default 70%) and level tests. Test-out: a learner may take a unit test before the unit; ≥ 85% marks the unit complete | P0 |
| CRS-FR-06 | Adaptive review insertion: up to 20% of each lesson's items are drawn from the learner's open error items and due grammar/vocabulary items (M04, M05) | P0 |
| CRS-FR-07 | Non-linear access: paying learners may open any lesson at their level or below. Free learners get the A1 starter units (see SUB-FR-02). Locked content shows why it is locked and what unlocks it | P0 |
| CRS-FR-08 | Offline download per unit, with storage use shown and a "remove downloads" control | P0 |
| CRS-FR-09 | Resume state saved per activity, synced across devices (ACC-FR-05) | P0 |
| CRS-FR-10 | Content variants: lessons can carry route-specific example sets (for example nursing context) chosen from the learner's route | P1 |
| CRS-FR-11 | Teacher notes and cultural notes (for example Sie/du, workplace etiquette) per lesson | P1 |
| CRS-FR-12 | B2 course (B2.1 and B2.2) and a B2 Pflege track aligned to care-sector communication | P1 |
| CRS-FR-13 | C1 course with academic and professional registers | P3 |

### 5. Non-functional requirements
- **CRS-NFR-01:** Every published lesson has passed two-person review (CMS-FR-04) by qualified teachers. Defect target: ≤ 1 confirmed content error per 50 lessons in the first 90 days after launch.
- **CRS-NFR-02:** Audio is recorded by native speakers, with a mix of German, Austrian and Swiss voices from A2 onward, at broadcast-quality loudness normalisation.
- **CRS-NFR-03:** A lesson download is ≤ 8 MB at standard quality.
- **CRS-NFR-04:** Curriculum coverage is traceable: every CEFR can-do descriptor the curriculum lead selects for A1–B1 maps to at least one lesson and one assessment item (coverage report in the CMS).

### 6. Dependencies
- Curriculum lead and teacher-authors (I1), reviewers (I2), voice talent and studio.
- M14 CMS (authoring, review, media). M04/M05 item linkage. M06/M07/M09 for AI-backed activities. M13 entitlements.

### 7. Acceptance criteria (module release)
- [ ] A1, A2 and B1 content is complete to the curriculum lead's signed-off scope, with 100% of lessons through two-person review.
- [ ] The can-do coverage report shows 100% coverage of the selected descriptors.
- [ ] The explanation toggle works on 100% of explanation cards in all three MVP languages (automated content check: no missing translations).
- [ ] Test-out and unit tests unlock and complete units correctly in all test cases.
- [ ] A downloaded unit completes offline on the reference device in airplane mode, and progress syncs on reconnect.
- [ ] Pilot learners (n ≥ 50) rate lesson clarity ≥ 4.0/5.

### 8. MVP priority
**P0 in MVP:** CRS-FR-01 to 09 (A1–B1). **R1.1:** B2 and B2 Pflege (nurses need B2 for the recognition visa), route variants and teacher/cultural notes. **R3:** C1.

### 9. Future improvements
- R1.1: B2 and B2 Pflege; nursing-context variants of A2–B1 lessons.
- R2: Austrian and Swiss variant notes; video lessons.
- R3: C1; corridor-language explanations; teacher-led cohort mode for partner institutes.

---

## M04 — Grammar Academy

**MVP priority: P0.** German-specific grammar diagnosis is a positioning pillar ("German, decoded").

### 1. Product objective
Make German's hardest grammar understandable and fixable: gender, the four cases, adjective endings, verb position, separable verbs and Perfekt. Explain it in the learner's language, drill it until it is automatic, and diagnose the **root cause** of an error rather than just the symptom (for example a wrong ending caused by a wrong noun gender).
**Module metric:** for learners who complete a topic's drills, the error rate on that topic in later lessons and exam tasks falls ≥ 30% within 4 weeks.

### 2. Target user
All MVP learners. Especially P6 and P4 approaching B1 Schreiben and Sprechen, where case and word-order errors cost marks.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-GRM-01 | As a learner, I want to browse grammar topics by CEFR level and by how often they matter in my exam, so that I study what counts first | P0 |
| US-GRM-02 | As a Hindi-speaking learner, I want each topic explained in Hindi with German examples and audio, so that I understand the rule and hear it used | P0 |
| US-GRM-03 | As a learner, I want interactive drills with instant feedback on each grammar topic, so that the rule becomes automatic | P0 |
| US-GRM-04 | As a learner who keeps getting adjective endings wrong, I want the app to tell me when the real cause is the noun's gender or the case, so that I fix the root problem | P0 |
| US-GRM-05 | As a learner, I want quick-reference tables for articles, declensions and conjugations that work offline, so that I can check a form in seconds | P0 |
| US-GRM-06 | As a learner, I want a personalised practice set built from my weakest grammar topics, so that I spend time where I lose marks | P0 |
| US-GRM-07 | As a learner, I want to see my mastery level for each grammar topic, so that I know when a topic is done | P0 |
| US-GRM-08 | As a learner, I want to ask the AI tutor a follow-up question about the rule I'm studying, so that I can clear up a doubt immediately | P1 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| GRM-FR-01 | Topic library for A1–B1 at MVP, at least: noun gender and articles; plural formation; personal pronouns; present tense (regular, irregular, sein/haben); separable and inseparable verbs; modal verbs; V2 word order and questions; negation (nicht/kein); accusative; dative; two-way prepositions; possessives; Perfekt with haben/sein; Präteritum of sein, haben and modals; imperative; comparison; subordinate clauses (weil, dass, wenn, ob) with verb-final order; reflexive verbs; adjective endings (definite, indefinite, zero article); relative clauses; genitive basics; Konjunktiv II (würde, hätte, wäre, könnte); passive basics; infinitive with zu; connectors for B1 writing | P0 |
| GRM-FR-02 | Each topic includes: a learner-language explanation; ≥ 8 German examples with audio; a common-mistakes section that names typical errors of Indian L1 speakers where the curriculum team has evidence; and links to related topics | P0 |
| GRM-FR-03 | Drill types: gap fill, choose the article, transform (case, tense), build the sentence (word order), spot and fix the error. Every answer gets immediate right/wrong feedback with a one-line reason | P0 |
| GRM-FR-04 | Root-cause diagnosis engine: for article, case and ending errors made anywhere in the product, classify the likely cause (gender, case selection, ending table, preposition government, word order) and attach the classification to the learner's error profile (ANL-FR-03) | P0 |
| GRM-FR-05 | Gender–case remediation: when gender is the root cause, schedule the noun (with article and plural) into vocabulary review (VOC-FR-04) and show the learner the link ("You wrote 'den Lampe'. 'Lampe' is feminine, so its accusative form is 'die Lampe'.") | P0 |
| GRM-FR-06 | Reference tables (articles, pronouns, adjective endings, conjugation of the 100 most common verbs), searchable and available offline | P0 |
| GRM-FR-07 | Mastery per topic (not started, learning, practising, mastered) from drill accuracy plus spaced re-tests; mastered topics are re-tested after 7, 21 and 60 days | P0 |
| GRM-FR-08 | Weak-topic practice set: on demand, a 10-minute set weighted towards the learner's three weakest topics by recent error rate | P0 |
| GRM-FR-09 | "Ask the tutor about this" entry point that opens M06 with the topic and current item as context | P1 |
| GRM-FR-10 | Gender colour coding (optional setting) applied consistently across the product, always paired with text | P1 |
| GRM-FR-11 | B2 topics (passive variants, Konjunktiv I for reported speech, extended attributes, advanced connectors) for the R1.1 B2 course | P1 |
| GRM-FR-12 | C1 topics (nominal style, advanced Konjunktiv, register) | P3 |

### 5. Non-functional requirements
- **GRM-NFR-01:** Root-cause classification accuracy ≥ 85% against teacher labels on a 500-error gold set before the classification is shown to learners. Below threshold, show the error without a cause label.
- **GRM-NFR-02:** Drill feedback appears in ≤ 300 ms (on-device or cached rules; no network round trip for deterministic drills).
- **GRM-NFR-03:** All explanations reviewed by a teacher fluent in the explanation language (not machine translation alone).

### 6. Dependencies
- M14 CMS content types for topics, drills and tables. M05 vocabulary (gender scheduling). M11 error profile. M06 tutor (R1.1 link). Gold error set from the concierge pilot and teacher annotation.

### 7. Acceptance criteria (module release)
- [ ] All GRM-FR-01 topics are published, with explanations in English, Hindi and Malayalam that have passed native-teacher review.
- [ ] The root-cause classifier meets GRM-NFR-01 on the gold set; results are documented.
- [ ] In pilot (n ≥ 50), topic-specific error rates fall ≥ 20% over 4 weeks for learners who complete the topic drills (leading indicator for the 30% goal).
- [ ] Reference tables open offline in ≤ 1 s.
- [ ] Mastery states update correctly across a scripted 60-day test.

### 8. MVP priority
**P0 in MVP:** GRM-FR-01 to 08. **R1.1:** tutor link, gender colours and B2 topics. **R3:** C1 topics.

### 9. Future improvements
- R1.1: "ask the tutor" link; gender colour mode; B2 topics.
- R2: contrastive explanations by L1 (for example Hindi postpositions vs German prepositions); grammar video explainers.
- R3: C1 topics; corridor-language explanations.

---

## M05 — Vocabulary Builder

**MVP priority: P0.**

### 1. Product objective
Build the exam vocabulary for each level, always with **article, plural and audio**, so that words are learned in the form German grammar needs. Use spaced repetition to keep them. Spacing has a medium-to-large effect in L2 learning [Verified meta-analysis].
**Module metric:** ≥ 60% of active learners do vocabulary review on ≥ 4 days a week; 30-day retention of reviewed words ≥ 85% on recall checks.

### 2. Target user
All MVP learners; P4 nurses need care vocabulary from R1.1.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-VOC-01 | As a learner, I want to learn the words my level and exam need, each with its article, plural, audio and an example sentence, so that I learn words the way I must use them | P0 |
| US-VOC-02 | As a busy learner, I want a short daily review that brings back words just before I'd forget them, so that I keep what I've learned | P0 |
| US-VOC-03 | As a learner who confuses der, die and das, I want a fast gender drill, so that articles become automatic | P0 |
| US-VOC-04 | As a learner, I want to save words I meet in lessons, listening or the tutor into my own deck, so that I can review them later | P0 |
| US-VOC-05 | As an exam candidate, I want topic decks for my exam's themes, such as family, housing, work and health, so that I'm ready for any topic | P0 |
| US-VOC-06 | As a commuter, I want to review vocabulary offline, so that I can use idle time without data | P0 |
| US-VOC-07 | As a nurse, I want a care and hospital vocabulary deck, so that I learn the words I'll use with patients and colleagues | P1 |
| US-VOC-08 | As a learner, I want to recall words by saying them aloud, so that I train speaking recall, not just recognition | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| VOC-FR-01 | Level word lists for A1–B1, built by the curriculum team to cover each level's exam vocabulary scope (planning assumption about 650 / 1,300 / 2,400 cumulative words for A1 / A2 / B1, to be set by the curriculum lead from published exam word-list scopes, used under licence or independently compiled) | P0 |
| VOC-FR-02 | Word card: lemma, article, plural, part of speech, L1 translation (English, Hindi, Malayalam), audio (native speaker), ≥ 1 example sentence with audio, and verb forms (Perfekt auxiliary, participle, separable prefix) where relevant | P0 |
| VOC-FR-03 | Spaced-repetition scheduler with review types: recognition (German → L1), recall (L1 → German, typed, with umlaut/ß tolerance rules), listening (audio → meaning) and gender (choose the article). The daily review is capped by the learner's daily goal | P0 |
| VOC-FR-04 | Gender drill mode: rapid der/die/das choice on due nouns, with feedback that shows a gender rule hint where one applies (for example -ung → die) and the exception flag | P0 |
| VOC-FR-05 | Save to my deck from any German text in lessons, transcripts, tutor chat and writing feedback (tap a word → card → save), with the lemma resolved automatically and confirmable by the learner | P0 |
| VOC-FR-06 | Topic decks aligned to the exam themes in the MVP blueprints | P0 |
| VOC-FR-07 | Offline review with later sync (X-NFR-04) | P0 |
| VOC-FR-08 | Care-German (Pflege) deck for B1–B2: body, symptoms, care actions, hospital roles, documentation phrases | P1 |
| VOC-FR-09 | Phrase and collocation cards (for example "eine Entscheidung treffen") | P1 |
| VOC-FR-12 | B2 word lists (general and care), same card standard as VOC-FR-02 | P1 |
| VOC-FR-10 | Spoken recall review using speech recognition (M07) | P2 |
| VOC-FR-11 | Export my deck (CSV/Anki-compatible) | P3 |

### 5. Non-functional requirements
- **VOC-NFR-01:** A review session of 20 cards loads in ≤ 1 s from cache; card-flip latency ≤ 100 ms.
- **VOC-NFR-02:** Typed-answer tolerance is consistent and documented (for example "ue" accepted for "ü" with a hint, wrong article marked as a partial error).
- **VOC-NFR-03:** Translations and examples are reviewed by bilingual teachers; machine translation alone is not acceptable.

### 6. Dependencies
- Word-list rights (OQ-03, legal). Voice talent. M14 CMS vocabulary content type and bulk import. M04 gender remediation. M07 for spoken recall (R2).

### 7. Acceptance criteria (module release)
- [ ] A1–B1 word lists are complete to scope, with 100% of cards carrying article (for nouns), plural, audio and an example.
- [ ] Scheduler behaviour matches the specified intervals in a simulated 90-day test.
- [ ] Save-to-deck works from every listed surface.
- [ ] A 30-day recall check in pilot shows ≥ 80% retention of reviewed words (leading indicator for the 85% goal).
- [ ] Offline review syncs without duplicate or lost reviews in a 500-case test.

### 8. MVP priority
**P0 in MVP:** VOC-FR-01 to 07. **R1.1:** Pflege deck, phrase cards and B2 lists. **R2:** spoken recall. **R3:** export.

### 9. Future improvements
- R1.1: care vocabulary; collocations.
- R1.1: B2 vocabulary.
- R2: spoken recall; image cards for A1.
- R3: C1 academic vocabulary; deck export; corridor-language translations.

---

## M06 — AI German Tutor

**MVP priority: P0, text-first with capped voice.** AI conversation alone is a commodity (Duolingo, ChatGPT and Gemini offer it), so the tutor's value lies in being level-aware, aware of the learner's errors, explaining in their first language, and being guard-railed.

### 1. Product objective
Give every learner an always-available practice partner that answers grammar and usage questions in their language and role-plays real situations at their level. It corrects without overwhelming and scaffolds instead of handing out answers, so that learners get speaking and writing reps at near-zero marginal cost while still learning.
**Module metric:** ≥ 50% of weekly actives use the tutor weekly. Reported tutor errors ≤ 1 per 200 tutor sessions after triage. Tutor sessions are associated with higher retention at 30 days (measured, not assumed).

### 2. Target user
P6, P4, P3 (MVP). Anxious speakers in particular: AI practice lowers social pressure and raises willingness to communicate [Verified].

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-TUT-01 | As a learner, I want to ask the tutor grammar and usage questions in my own language and get an answer pitched at my level, so that my doubts are cleared immediately | P0 |
| US-TUT-02 | As a learner, I want to role-play everyday and exam-style situations by text at my level, so that I practise real conversations without fear | P0 |
| US-TUT-03 | As a learner stuck on an exercise, I want hints that lead me to the answer before the tutor reveals it, so that I actually learn | P0 |
| US-TUT-04 | As a learner, I want the tutor to know my level and my weak points, so that its practice targets what I need | P0 |
| US-TUT-05 | As a learner on a paid plan, I want to talk to the tutor by voice within my monthly allowance and always see how many minutes remain, so that there are no surprises | P0 |
| US-TUT-06 | As a learner, I want to always know I am talking to an AI and to report an answer that looks wrong, so that I can trust what I learn | P0 |
| US-TUT-07 | As a learner in a role-play, I want to choose between corrections as I go and a summary at the end, so that I can keep my flow or learn immediately | P0 |
| US-TUT-08 | As a nurse, I want care scenarios such as admitting a patient, a shift handover or explaining medication times, so that I practise the German my job needs | P1 |
| US-TUT-09 | As a learner, I want to save corrections and new words from a tutor chat into my review, so that nothing I learned is lost | P1 |
| US-TUT-10 | As a professional, I want to practise a German job interview, so that I can perform in employer interviews | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| TUT-FR-01 | Q&A mode: the learner asks in German, English, Hindi or Malayalam; the tutor answers in the learner's explanation language with German examples restricted to the learner's level ± 1 sub-level, citing the related Grammar Academy topic when one exists | P0 |
| TUT-FR-02 | Role-play mode with a curated scenario library (≥ 40 scenarios across A1–B1 at MVP, for example introducing yourself, booking a doctor's appointment, renting a room, complaining about a delivery, the B1 "plan something together" task). Each scenario has goals, level and success criteria authored in the CMS | P0 |
| TUT-FR-03 | Level control: tutor German is constrained to the learner's CEFR level (vocabulary and structures). The learner can ask it to speak more simply or more naturally | P0 |
| TUT-FR-04 | Scaffolding policy: on graded exercises and exam tasks, the tutor gives up to three graded hints before revealing an answer, and never writes a learner's exam-practice response for them | P0 |
| TUT-FR-05 | Correction modes: inline (minimal correction after each turn) or summary (the top 3–5 issues at the end). Corrections follow the minimal-edit and explanation-check rules in section 9.2 | P0 |
| TUT-FR-06 | Learner context: the tutor uses the learner's level, route, current lesson and top error categories (ANL-FR-03), and nothing else from their personal data | P0 |
| TUT-FR-07 | Voice mode: push-to-talk voice turns using M07 speech recognition and native-quality German text-to-speech, metered in minutes against the plan allowance (SUB-FR-07). Remaining minutes are visible, with a warning at 80% and 100% | P0 |
| TUT-FR-08 | AI disclosure banner on first use and a persistent AI label; "Report a mistake" on every tutor message (feeds CMS-FR-12) | P0 |
| TUT-FR-09 | Safety: off-topic requests are gently redirected to German learning; unsafe content is refused (X-NFR-17); no medical, legal or immigration advice beyond pointing to official sources | P0 |
| TUT-FR-10 | Session limits for the free tier (for example 10 text messages a day) set via configuration (SUB-FR-02) | P0 |
| TUT-FR-11 | Care (Pflege) scenario pack (≥ 15 scenarios) | P1 |
| TUT-FR-12 | One-tap save of corrections and new words to vocabulary and error review | P1 |
| TUT-FR-13 | Job-interview and workplace scenario pack (B1–B2) | P2 |
| TUT-FR-14 | Real-time full-duplex voice (interruptible) once unit costs allow | P2 |
| TUT-FR-15 | Video or avatar tutor | P3 |

### 5. Non-functional requirements
- **TUT-NFR-01:** Meets section 9.2 thresholds before launch: grammar-answer factual-error rate ≤ 3% on a 500-question gold set; correction over-correction ≤ 10%.
- **TUT-NFR-02:** Text latency per X-NFR-02. A voice turn takes ≤ 3.5 s at p90 from end of speech to start of tutor audio.
- **TUT-NFR-03:** Cost per tutor minute (voice) and per message (text) is tracked per plan. The voice allowance is sized so plan-level AI cost ≤ 30% of net revenue (X-NFR-16).
- **TUT-NFR-04:** Scenario prompts and the tutor policy are versioned; any change re-runs the evaluation set (X-NFR-15).
- **TUT-NFR-05:** No learner chat content is used for model training unless the learner opted in (ACC-FR-06).

### 6. Dependencies
- LLM, speech-recognition and text-to-speech vendors (selection outside this PRD; must support German and meet section 9.2). M07 speech pipeline. M11 error profile. M14 scenario authoring and review queue. M13 metering.

### 7. Acceptance criteria (module release)
- [ ] Gold-set results meet TUT-NFR-01, signed off by the curriculum lead.
- [ ] In 50 red-team sessions, the tutor never completes an exam-practice task on the learner's behalf and never gives immigration or medical advice.
- [ ] Voice minutes are metered accurately (± 2%) against server logs, and warnings fire at 80% and 100%.
- [ ] Every tutor message carries the AI label and a working report action.
- [ ] Pilot learners (n ≥ 50) rate tutor helpfulness ≥ 4.0/5 and report "it confused me" in ≤ 10% of sessions.

### 8. MVP priority
**P0 in MVP:** TUT-FR-01 to 10. **R1.1:** Pflege scenarios and save-to-review. **R2:** interview pack and full-duplex voice. **R3:** avatar.

### 9. Future improvements
- R1.1: care scenarios; save-to-review.
- R2: job-interview and workplace packs; full-duplex voice; tutor-run weekly progress conversation.
- R3: avatar or video tutor; corridor-language support; teacher dashboards that summarise tutor sessions for partner institutes.

---

## M07 — Speaking and Pronunciation

**MVP priority: P0 for exam-format speaking with transcript feedback and word-level intelligibility.** Phoneme-level pronunciation scoring is R2, after a bias audit. Pronunciation scorers show bias by language family, and no benchmark exists for Indian-accented German.

### 1. Product objective
Give learners daily, low-anxiety speaking practice in the exact formats of their exam, with feedback on what examiners assess: task completion, range, accuracy, fluency and intelligibility. Never penalise learners for speech-recognition errors caused by their accent.
**Module metric:** ≥ 40% of weekly actives complete ≥ 2 speaking tasks a week. AI-vs-examiner agreement on task-completion judgements ≥ 80% (section 9.2).

### 2. Target user
P6 and P4 preparing for Sprechen (MVP), P3. Everyone with speaking anxiety.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-SPK-01 | As an exam candidate, I want to practise each part of my exam's speaking test with an AI examiner and partner in the real format and timing, so that the real exam feels familiar | P0 |
| US-SPK-02 | As a learner, I want to see a transcript of what I said with feedback on task completion, grammar, vocabulary and fluency, so that I know exactly what to improve | P0 |
| US-SPK-03 | As an Indian learner, I want the app to ask me to repeat when it isn't sure what it heard, rather than marking me wrong, so that my accent isn't punished | P0 |
| US-SPK-04 | As a learner, I want repeat-after-me shadowing exercises with feedback on which words were hard to understand, so that my pronunciation becomes clearer | P0 |
| US-SPK-05 | As a learner, I want short speaking responses inside lessons, so that I speak every day, not only in mock exams | P0 |
| US-SPK-06 | As a learner, I want to replay my recording next to a model answer, so that I can hear the difference myself | P0 |
| US-SPK-07 | As a learner, I want to see how my fluency (speech rate, pauses) changes over weeks, so that I can see progress | P1 |
| US-SPK-08 | As a learner, I want detailed feedback on difficult German sounds such as ü, ö, ch and r, so that I can fix specific pronunciation problems | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| SPK-FR-01 | Exam speaking simulations driven by exam blueprints (EXM-FR-01): for example Goethe A1 (introduce yourself; ask and answer on a theme with cards; make and respond to requests) and Goethe/telc B1 (plan something together, give a presentation, respond to questions). Where the real exam uses a partner, the AI plays the partner and the examiner | P0 |
| SPK-FR-02 | Recording with visible timer and preparation time matching the blueprint; re-record allowed in practice mode, not in mock mode | P0 |
| SPK-FR-03 | Speech recognition of German learner speech, returning a transcript with per-word confidence | P0 |
| SPK-FR-04 | Low-confidence handling: if overall or key-segment confidence is below threshold, prompt the learner to repeat or confirm the transcript before scoring. Low-confidence words are never counted as learner errors | P0 |
| SPK-FR-05 | Feedback report per answer: task completion (each required point addressed: yes/partly/no), grammar issues (minimal corrections, linked to Grammar Academy topics), vocabulary range notes, fluency metrics (words per minute, long pauses), and an overall practice band mapped to the exam's rubric (label: practice estimate) | P0 |
| SPK-FR-06 | Shadowing exercises: listen to a native model sentence, repeat it, get word-level intelligibility feedback (which words the recogniser could not match), and replay both | P0 |
| SPK-FR-07 | In-lesson speaking activities (short answers, read-aloud, describe the picture) using the same pipeline with lighter feedback | P0 |
| SPK-FR-08 | Recording playback next to the model answer; learner can download their own recording | P0 |
| SPK-FR-09 | Voice usage metering against the plan (SUB-FR-07); speaking exercises use far fewer minutes than open voice chat and are priced accordingly | P0 |
| SPK-FR-10 | Fluency trend chart (ANL) | P1 |
| SPK-FR-11 | Speaking-sample export to a human examiner for checkpoint review (links to EXM-FR-08) | P1 |
| SPK-FR-12 | Phoneme-level pronunciation scoring for German-specific sounds (vowel length, umlauts, ich/ach-Laut, r, final devoicing), enabled only after the fairness audit (section 9.2) | P2 |
| SPK-FR-13 | Speaking tasks for the B2 and telc B1-B2 Pflege blueprints (for example care conversations and handovers) | P1 |

### 5. Non-functional requirements
- **SPK-NFR-01:** Speech-recognition word error rate on the Indian-L1 German gold set (≥ 300 samples across Hindi, Malayalam, Tamil and Telugu L1) ≤ 15% at A2–B1 for the launch vendor configuration. Results are reported per L1 group (fairness gap ≤ 5 points).
- **SPK-NFR-02:** Feedback latency ≤ 8 s at p90 for a 60-second answer (X-NFR-02).
- **SPK-NFR-03:** Works with typical phone microphones in moderately noisy rooms. A pre-check warns if input level or noise would make scoring unreliable.
- **SPK-NFR-04:** Recordings are retained per X-NFR-11.

### 6. Dependencies
- Speech-recognition vendor benchmarked on Indian-accented German (OQ-04 is a blocking spike). Text-to-speech for AI partner voices. M10 blueprints and rubrics. M04 for linking errors to topics. M13 metering. Examiner panel to label the agreement gold set.

### 7. Acceptance criteria (module release)
- [ ] SPK-NFR-01 met and reported per L1 group. Score-bearing feedback is disabled for any group that fails the fairness gap.
- [ ] Examiner agreement on task completion ≥ 80% on ≥ 200 double-marked answers.
- [ ] In a test of 100 low-confidence recordings, 0 low-confidence words are reported as learner errors.
- [ ] Mock-mode timings match the blueprint exactly in every MVP exam.
- [ ] Every speaking report shows the "practice estimate" label and the non-affiliation statement.

### 8. MVP priority
**P0 in MVP:** SPK-FR-01 to 09. **R1.1:** fluency trends, examiner export and B2/Pflege tasks. **R2:** phoneme-level pronunciation.

### 9. Future improvements
- R1.1: fluency trends; send a recording to an examiner.
- R1.1: B2 and Pflege speaking tasks for the B2 exam blueprints.
- R2: phoneme-level pronunciation after the fairness audit; peer speaking practice in study groups (moderated).
- R3: C1 and TestDaF speaking tasks (computer-delivered format); corridor L1 fairness sets.

---

## M08 — Listening Comprehension

**MVP priority: P0.** Native-speed listening is a named B1-plateau pain point, and Hören is a scored exam module.

### 1. Product objective
Train learners to understand spoken German at exam speed and in exam formats, then beyond (native speed, regional accents), with supports that are removed step by step.
**Module metric:** median Hören practice score rises ≥ 15 percentage points over 8 weeks for learners doing ≥ 3 listening sessions a week.

### 2. Target user
All MVP learners; especially P6 and P4 before Hören, and B1 learners on the plateau.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-LST-01 | As a learner, I want graded audio at my level with comprehension questions, so that I build listening step by step | P0 |
| US-LST-02 | As a learner, I want to slow the audio down and replay single sentences, so that I can catch what I missed | P0 |
| US-LST-03 | As a learner, I want to reveal the transcript after listening and tap any word to see its meaning or save it, so that I learn from what I couldn't understand | P0 |
| US-LST-04 | As an exam candidate, I want exam-format listening practice that follows the exam's play rules, so that I'm used to the real conditions | P0 |
| US-LST-05 | As a learner, I want dictation exercises, so that I train precise listening and spelling together | P0 |
| US-LST-06 | As a learner, I want to hear Austrian, Swiss and different German speakers, so that I'm not thrown by unfamiliar voices | P1 |
| US-LST-07 | As a B1 learner stuck at slow audio, I want a speed ladder that moves me towards native speed, so that I can follow real conversations | P1 |
| US-LST-08 | As an advanced learner, I want graded authentic content such as news and podcasts, so that I practise with real-world German | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| LST-FR-01 | Listening library for A1–B1: ≥ 150 graded items at MVP (dialogues, announcements, voicemails, radio-style segments), each tagged with level, topic, speakers, speed and exam-task type | P0 |
| LST-FR-02 | Question types: multiple choice, true/false, matching, gap fill, short answer (with tolerant matching) | P0 |
| LST-FR-03 | Player controls in practice mode: 0.75× / 1.0× speed, sentence-level replay, 5-second back. Controls are disabled in exam mode | P0 |
| LST-FR-04 | Transcript reveal after the first attempt, with word tap → card → save (VOC-FR-05) | P0 |
| LST-FR-05 | Exam-mode listening tasks that follow blueprint play rules (number of plays, pauses, reading time) | P0 |
| LST-FR-06 | Dictation: sentence-by-sentence, with character-level diff feedback and umlaut/ß handling | P0 |
| LST-FR-07 | Accent and voice variety: ≥ 30% of A2–B1 items with Austrian, Swiss or regional German speakers, labelled | P1 |
| LST-FR-08 | Speed ladder: the same item at stepped speeds up to 1.25×, with comprehension check at each step | P1 |
| LST-FR-09 | Graded authentic content with licensing (for example partner broadcasters) | P2 |
| LST-FR-10 | Video listening with subtitles in German and the learner's language | P2 |
| LST-FR-11 | B2 and care-setting listening items for the R1.1 blueprints | P1 |

### 5. Non-functional requirements
- **LST-NFR-01:** Audio starts within 1 s on 4G; items pre-buffer fully before an exam-mode task starts.
- **LST-NFR-02:** Speed changes preserve pitch (no "chipmunk" effect).
- **LST-NFR-03:** Every item has a verified transcript (accessibility, X-NFR-07).

### 6. Dependencies
- Script writers and native voice talent (including Austrian and Swiss voices for R1.1). M10 blueprints. M05 save-to-deck. M14 media management. Licensing for authentic content (R2).

### 7. Acceptance criteria (module release)
- [ ] ≥ 150 items published across A1–B1 with transcripts and questions, all through two-person review.
- [ ] Exam-mode play rules match the blueprints for every MVP exam (QA checklist).
- [ ] Speed change keeps pitch on all supported platforms.
- [ ] Dictation feedback marks umlaut and ß variants according to the documented rules.

### 8. MVP priority
**P0 in MVP:** LST-FR-01 to 06. **R1.1:** accent variety, speed ladder and B2 items. **R2:** authentic content and video.

### 9. Future improvements
- R1.1: regional voices; speed ladder.
- R1.1: B2 listening for the B2 and Pflege blueprints (including care handovers and phone calls).
- R2: authentic graded content and video.
- R3: lecture-style listening for TestDaF and C1.

---

## M09 — Writing Correction

**MVP priority: P0.** Writing is scored in every target exam, competitors are weak on it, and automated writing feedback shows medium-to-large effects (g = 0.55–0.86) [Verified meta-analyses].

### 1. Product objective
Give learners unlimited exam-format writing practice with **minimal, correct, explained** corrections and a rubric-based practice score, so that they learn to write what examiners reward, not text an AI has rewritten.
**Module metric:** ≥ 30% of weekly actives submit ≥ 1 text a week. Median Schreiben practice score rises ≥ 1 rubric band over 6 weeks for learners submitting ≥ 2 texts a week.

### 2. Target user
P6, P4, P3 (MVP); P2 for academic writing later.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-WRT-01 | As an exam candidate, I want to write the exact task types of my exam (for example an A1 form and short message, or a B1 email and forum post) with a timer, so that I practise under exam conditions | P0 |
| US-WRT-02 | As a learner, I want my mistakes highlighted with the smallest possible correction and an explanation in my language, so that I understand each error without my text being rewritten | P0 |
| US-WRT-03 | As an exam candidate, I want a practice score for each exam criterion (task completion, coherence, vocabulary, grammar), so that I know where I'm losing marks | P0 |
| US-WRT-04 | As a learner, I want to rewrite and resubmit my text and see what improved, so that I learn by fixing my own work | P0 |
| US-WRT-05 | As a learner, I want to get corrections on any German text I write, within my plan's allowance, so that I can practise beyond exam tasks | P0 |
| US-WRT-06 | As a learner, I want to see a model answer at my level after I submit, so that I can compare my approach | P0 |
| US-WRT-07 | As an exam candidate, I want a certified examiner to review one of my texts, so that I get a trusted human judgement before the exam | P1 |
| US-WRT-08 | As a learner preparing for a paper-based exam, I want to photograph my handwritten text for correction, so that I practise the way I'll be tested | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| WRT-FR-01 | Exam writing tasks driven by blueprints (EXM-FR-01), with prompt, required points, word-count guidance, timer and an exam-mode lockdown (no correction until submission) | P0 |
| WRT-FR-02 | Correction pipeline: (1) detect minimal edits; (2) generate an explanation per edit in the learner's language; (3) verify each explanation against the edit before display. Edits are classified by category (gender, case, ending, verb position, conjugation, spelling, word choice, punctuation) and linked to Grammar Academy topics | P0 |
| WRT-FR-03 | Inline display: original text with highlighted edits; tap an edit to see the correction and explanation; toggle a "clean corrected version" | P0 |
| WRT-FR-04 | Rubric practice score per criterion, mapped to the target exam's published assessment criteria (as configured in the blueprint), with one strength and up to three priority fixes. Labelled "practice estimate" (X-NFR-13) | P0 |
| WRT-FR-05 | Task-completion check: for each required content point in the prompt, mark addressed / partly / missing | P0 |
| WRT-FR-06 | Rewrite and resubmit: version history with diff and score change; resubmissions of the same task within 24 h count once against the allowance | P0 |
| WRT-FR-07 | Free-writing mode (non-exam text, up to 250 words at MVP), metered per plan | P0 |
| WRT-FR-08 | Model answers written or approved by teachers for every exam task at MVP | P0 |
| WRT-FR-09 | Errors feed the learner's error profile (ANL-FR-03) and grammar remediation (GRM-FR-04) | P0 |
| WRT-FR-10 | Human examiner review add-on: the learner submits a text; the examiner returns a rubric score and comments through the CMS within 48 h | P1 |
| WRT-FR-11 | Handwriting capture via photo with text recognition, confirmed by the learner before correction | P2 |
| WRT-FR-12 | Longer formats for B2–C1 and TestDaF (argumentation, graph description) | P3 |
| WRT-FR-13 | B2 and telc B1-B2 Pflege writing tasks | P1 |

### 5. Non-functional requirements
- **WRT-NFR-01:** Section 9.2 thresholds before launch: explanation accuracy ≥ 90%, over-correction ≤ 10% on the ≥ 1,000-error gold set; rubric practice score within ±1 band of examiner marking for ≥ 80% of ≥ 200 double-marked scripts.
- **WRT-NFR-02:** Feedback ≤ 15 s at p90 for 150 words (X-NFR-02), with progressive display (edits first, rubric after).
- **WRT-NFR-03:** Learner texts are not used for training without opt-in (ACC-FR-06).

### 6. Dependencies
- LLM vendor(s) meeting section 9.2 on German. Teacher-annotated gold set (from the concierge pilot). M10 blueprints and rubrics. M04 topic links. M14 review queue and examiner workflow. M13 metering.

### 7. Acceptance criteria (module release)
- [ ] WRT-NFR-01 met on the gold set and documented; results reviewed by the curriculum lead.
- [ ] In a sample of 100 corrected texts, reviewers find no case where a correct learner sentence was changed without being flagged as "stylistic, optional".
- [ ] Every edit has an explanation in all three MVP explanation languages.
- [ ] Exam-mode writing blocks correction until submission and matches blueprint timing.
- [ ] Rubric criteria shown match the configured blueprint for each MVP exam.

### 8. MVP priority
**P0 in MVP:** WRT-FR-01 to 09. **R1.1:** examiner review and B2/Pflege tasks. **R2:** handwriting capture. **R3:** long academic formats.

### 9. Future improvements
- R1.1: paid examiner review.
- R1.1: B2 and Pflege writing tasks (formal letters, care documentation).
- R2: handwriting photos; writing-specific spaced review of the learner's recurring errors.
- R3: TestDaF and C1 formats; teacher-in-the-loop marking for partner institutes.

---

## M10 — Exam Preparation (Goethe, telc, ÖSD, TestDaF)

**MVP priority: P0. This is the core product.** MVP blueprints are Goethe-Zertifikat A1 (Start Deutsch 1), Goethe-Zertifikat B1, telc Deutsch A1 and telc Deutsch B1. Goethe A2, telc Deutsch B1-B2 Pflege and Goethe B2 follow in R1.1 (nurses need B2 for the recognition visa). ÖSD and telc B2 come in R2; TestDaF, C1 exams and the DTZ in R3.

### 1. Product objective
Get learners ready to pass a specific official exam on the first attempt. Simulate the format faithfully, show a readiness picture per exam module, drive a final-weeks plan, and add human checkpoints, while being explicit that DeutschAI is independent of the certifiers.
**Module metric (north star for the product):** pass rate among learners rated "ready" ≥ 80% (once calibrated). Mock-to-real score correlation ρ ≥ 0.7.

### 2. Target user
P6 exam candidate and P4 nurse (MVP primary), P3 (MVP), P2 for TestDaF and C1 (R3), P5 for DTZ (R3).

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-EXM-01 | As an exam candidate, I want to choose my exact exam and see its structure, timing and pass rules, so that I know what I'm preparing for | P0 |
| US-EXM-02 | As an exam candidate, I want to sit a full timed mock exam in the real format, so that I can rehearse exam day | P0 |
| US-EXM-03 | As an exam candidate, I want to practise single modules and task types, so that I can work on my weakest part | P0 |
| US-EXM-04 | As an exam candidate, I want a readiness picture for each exam module, with what's holding me back, so that I know whether I'm ready to sit the exam | P0 |
| US-EXM-05 | As an exam candidate in my final four weeks, I want my plan to switch to an exam sprint with mocks and targeted practice, so that I peak on exam day | P0 |
| US-EXM-06 | As an exam candidate, I want to book a mock oral exam with a certified human examiner, so that I get a trusted judgement before the real exam | P0 |
| US-EXM-07 | As a learner who has taken the real exam, I want to report my result, so that DeutschAI's readiness estimates get more accurate for everyone | P0 |
| US-EXM-08 | As a learner who failed one module, I want a re-sit mode that focuses only on that module, so that I pass it next time without redoing everything | P0 |
| US-EXM-09 | As an exam candidate, I want an exam-day guide with rules, what to bring and official links, so that nothing surprises me | P1 |
| US-EXM-10 | As a learner targeting A2, I want Goethe A2 preparation, so that I can certify my progress or meet an A2 requirement | P1 |
| US-EXM-11 | As a nurse, I want telc Deutsch B1-B2 Pflege and Goethe B2 preparation, so that I can meet the B2 requirement for my visa and licence | P1 |
| US-EXM-12 | As a student, I want TestDaF and Goethe C1 preparation, so that I can meet university entry requirements | P3 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| EXM-FR-01 | **Exam blueprints as configuration:** each exam is defined in the CMS (CMS-FR-08) by modules, sections, task types, timings, play rules, scoring and pass rules (for example 60% per module where applicable), rubric criteria and official reference links. No exam logic is hard-coded per exam | P0 |
| EXM-FR-02 | MVP blueprints: Goethe A1 (Start Deutsch 1), Goethe B1, telc Deutsch A1, telc Deutsch B1, each verified against the certifier's current public model test materials by the curriculum lead | P0 |
| EXM-FR-03 | Item bank of **original** practice items written to the same formats (not copied from official materials). ≥ 4 full mocks per MVP exam plus ≥ 3× that volume in section-level practice | P0 |
| EXM-FR-04 | Mock exam mode: strict timing, navigation and play rules as per blueprint; auto-scoring for reading and listening; AI rubric practice scoring for writing (M09) and speaking (M07); a results report per module with pass/fail against the exam's pass rule, labelled "practice estimate" | P0 |
| EXM-FR-05 | Practice mode for any module or task type, with hints, explanations and no timer (or optional timer) | P0 |
| EXM-FR-06 | Readiness panel per exam module: current practice score, trend, top 3 gaps (linked to practice), and a status of "not ready / getting close / practice-ready". Every status is labelled per EXM-FR-11 | P0 |
| EXM-FR-07 | Exam sprint: from 28 days before the exam date, the plan (ONB-FR-06) shifts to weekly mocks, weakest-module focus and a light final 48 hours | P0 |
| EXM-FR-08 | Human checkpoint, ops-run at MVP: the learner requests a mock oral (or writing review in R1.1) in-app; operations schedule it; the examiner delivers it by video call and enters rubric scores and comments in the CMS; the report appears in the learner's exam view. Sold as a paid add-on (SUB-FR-05) | P0 |
| EXM-FR-09 | Result reporting: after the exam date, prompt the learner (opt-in) to report official module results (scores or pass/fail), optionally with a photo of the result for verification by support | P0 |
| EXM-FR-10 | Re-sit mode: target only selected modules; plan, mocks and readiness restricted to them | P0 |
| EXM-FR-11 | **Calibration rule:** readiness is shown as a "practice estimate" until an exam module has ≥ 200 verified real results matched to prior mocks with Spearman ρ ≥ 0.7. After that it becomes a "readiness estimate" with a confidence band. Recalibration runs monthly; if ρ drops below 0.6 the label reverts automatically | P0 |
| EXM-FR-12 | Non-affiliation statement and claims rules on every exam screen and report (X-NFR-14) | P0 |
| EXM-FR-13 | Exam-day guide per exam (format reminders, permitted items, official booking and rules links), maintained in the CMS | P1 |
| EXM-FR-14 | In-app human checkpoint scheduling (examiner availability, time zones, reminders, rescheduling rules) | P1 |
| EXM-FR-15 | Goethe A2 blueprint and item bank | P1 |
| EXM-FR-16 | telc Deutsch B1-B2 Pflege and Goethe B2 blueprints and item banks | P1 |
| EXM-FR-19 | telc Deutsch B2 and ÖSD (A1–B2) blueprints | P2 |
| EXM-FR-17 | TestDaF (digital), Goethe C1, telc C1 Hochschule, DSH guidance and DTZ blueprints | P3 |
| EXM-FR-18 | Published outcome statistics (pass rates of "ready" learners per exam module), once statistically meaningful and audited | P2 |

### 5. Non-functional requirements
- **EXM-NFR-01:** Blueprint fidelity: timings, task counts and play rules match the certifier's current public model materials; reviewed at least every 6 months and whenever a certifier announces a format change.
- **EXM-NFR-02:** Mock exam state survives app crashes and connection loss (resume with the remaining time preserved, server-authoritative timing).
- **EXM-NFR-03:** Item-bank exposure control: no item appears in more than one full mock per learner; item statistics (difficulty, discrimination) tracked from launch.
- **EXM-NFR-04:** Legal sign-off on use of exam names, formats and descriptive references before launch (OQ-03, blocking).
- **EXM-NFR-05:** Result reports from learners are stored separately with explicit consent, and used only in aggregate for calibration.

### 6. Dependencies
- Legal review of exam names and formats (blocking). Curriculum lead and item writers with Goethe/telc experience. Examiner panel (I3) and an operations process for checkpoints. M07 and M09 scoring. M11 for readiness data. M13 add-on purchase. M14 blueprint and item-bank management.

### 7. Acceptance criteria (module release)
- [ ] Four MVP blueprints configured and signed off by the curriculum lead against current public model materials.
- [ ] ≥ 4 full original mocks per MVP exam, all through two-person review and a plagiarism check against official materials.
- [ ] A full mock runs end to end on the reference Android device and on web with exact timings; a forced crash mid-mock resumes with the correct remaining time.
- [ ] Practice-estimate labelling is shown on 100% of score displays (automated UI test); the calibration switch is verified with synthetic data in test.
- [ ] Human checkpoint: 10 end-to-end dry runs completed (request → schedule → deliver → report visible) with no manual data fixes.
- [ ] Legal sign-off on claims and exam-name usage recorded.

### 8. MVP priority
**P0 in MVP:** EXM-FR-01 to 12. **R1.1:** exam-day guide, in-app scheduling, Goethe A2, telc B1-B2 Pflege and Goethe B2. **R2:** telc B2 and ÖSD blueprints and published outcomes. **R3:** TestDaF, C1 and DTZ.

### 9. Future improvements
- R1.1: in-app checkpoint scheduling; Goethe A2; exam-day guide; telc B1-B2 Pflege and Goethe B2.
- R2: telc B2 and ÖSD; published outcome statistics; licensing or partnership talks with certifiers for official practice material.
- R3: TestDaF digital format; C1 exams; DTZ for in-DACH migrants; exam-booking information feeds from official partners only.

---

## M11 — Learning Analytics

**MVP priority: P0** for the learner dashboard and the internal product analytics needed to judge the launch KPIs.

### 1. Product objective
Show learners, in plain language, where they stand against their target exam and what to do next. Give the team the data to judge retention, conversion, learning outcomes and AI quality without collecting more personal data than needed.
**Module metric:** ≥ 50% of weekly actives open the progress view weekly. Every launch KPI in section 18 is measurable from day 1.

### 2. Target user
Learners P6, P4, P3 (dashboard). Internal: product, curriculum and AI-quality teams (I1, I2, I5). Sponsors see a consented subset via M16.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-ANL-01 | As a learner, I want to see my level and progress in reading, listening, writing and speaking, so that I know which skill needs work | P0 |
| US-ANL-02 | As a learner, I want to see my most frequent mistake types (for example gender, dative, verb position), so that I know what to fix | P0 |
| US-ANL-03 | As a learner, I want to see my study time and whether I'm on track with my plan, so that I can adjust before it's too late | P0 |
| US-ANL-04 | As a learner, I want a short weekly summary of progress and next steps, so that I stay on course without checking every day | P0 |
| US-ANL-05 | As an exam candidate, I want to see how my exam-module practice scores have changed over time, so that I can see whether my preparation is working | P0 |
| US-ANL-06 | As a product manager, I want dashboards for activation, retention, conversion, feature use and AI quality, so that the team can judge the launch against its KPIs | P0 |
| US-ANL-07 | As an exam candidate, I want an estimated date when I'll be practice-ready, so that I can decide when to book my exam | P1 |
| US-ANL-08 | As a learner, I want to download or share a progress report, so that I can show my recruiter or family how I'm doing | P1 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| ANL-FR-01 | Learner progress view: CEFR level per skill (from placement, unit tests and mocks), course completion per level, grammar mastery summary (GRM-FR-07) and vocabulary known/learning counts | P0 |
| ANL-FR-02 | Exam-module score trends (from EXM-FR-04/05), shown with the correct estimate labels (EXM-FR-11) | P0 |
| ANL-FR-03 | Error profile: a learner-level record of error events with category, root cause (GRM-FR-04), source (lesson, writing, speaking, tutor) and recency. The learner sees the top 5 categories with trend and a "practise this" link | P0 |
| ANL-FR-04 | Study time, active days, plan adherence (planned vs done per week) and on-track status for the exam date | P0 |
| ANL-FR-05 | Weekly summary via in-app card and push (and email if the learner opts in): wins, gaps, next week's focus | P0 |
| ANL-FR-06 | Product event taxonomy covering sign-up, onboarding steps, lesson start and complete, AI feature use, mock completion, paywall views, purchases, cancellations and report-a-mistake, with consent handling (X-NFR-19). Events carry no free text or audio | P0 |
| ANL-FR-07 | Internal dashboards: activation funnel, D1/D7/D30 retention cohorts, free-to-paid conversion, refund rate, AI cost per user, AI-quality metrics (report rate, eval scores), mock-to-real calibration | P0 |
| ANL-FR-08 | Experimentation support: feature-flag-based A/B tests with pre-registered primary metrics (paywall, onboarding, notifications) | P1 |
| ANL-FR-09 | Predicted practice-ready date per exam module, shown with a range and only when the model's back-tested error is ≤ ±3 weeks | P1 |
| ANL-FR-10 | Shareable progress report (PDF or link, learner-controlled, revocable) | P1 |
| ANL-FR-11 | Cohort benchmarking ("learners like you reached B1 in…") once data volume allows, with k-anonymity ≥ 50 | P2 |

### 5. Non-functional requirements
- **ANL-NFR-01:** Learner dashboard data is no more than 15 minutes stale; offline activity appears after sync.
- **ANL-NFR-02:** Internal analytics use pseudonymous IDs. Access to row-level data is restricted to named roles and audited.
- **ANL-NFR-03:** All metric definitions are documented in a metrics dictionary before launch (single source of truth for the section 18 KPIs).
- **ANL-NFR-04:** Learner-facing figures never present an uncalibrated estimate as a prediction of an official result.

### 6. Dependencies
- Event pipeline and analytics tooling (selection outside this PRD). M04, M07, M09 and M10 for scores and errors. M16 for the sponsor view. Legal for consent scope.

### 7. Acceptance criteria (module release)
- [ ] Every KPI in section 18 is computable from production data in a pre-launch dry run.
- [ ] Event QA: ≥ 98% of tracked events fire correctly across Android and web in the test plan.
- [ ] The error profile shows correct categories for a scripted learner with 50 seeded errors.
- [ ] No analytics event contains free text, audio or contact details (automated schema check).
- [ ] Weekly summaries are generated for 100% of eligible test accounts and respect notification settings.

### 8. MVP priority
**P0 in MVP:** ANL-FR-01 to 07. **R1.1:** experiments, predicted date and shareable report. **R2:** cohort benchmarking.

### 9. Future improvements
- R1.1: A/B testing; predicted ready date; shareable report.
- R2: cohort benchmarks; recommendations from outcome data ("learners who did X passed more often"); sponsor-level analytics.
- R3: institutional analytics, subject to an EU AI Act Annex III review for any institutional assessment use.

---

## M12 — Gamification and Motivation

**MVP priority: P0 for streaks, daily goal, exam countdown, XP and reminders.** Competitive features come later. Education apps keep about 2% of users at day 30 [Estimate], so motivation design matters. It must still serve exam readiness, not engagement for its own sake.

### 1. Product objective
Keep learners studying consistently through to their exam date. Use the exam date as the main commitment device, and add light, respectful game mechanics that reward real learning (not taps), with no shaming and no pay-to-keep-streak tactics.
**Module metric:** D30 retention ≥ 8–10%. Share of weekly actives meeting their daily goal on ≥ 4 days ≥ 35%.

### 2. Target user
All learners. Especially P1 and P3, whose external deadline is weaker.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-GAM-01 | As a learner, I want a daily goal and a streak, with a few free streak freezes for shift days, so that I build a habit without being punished for a busy day | P0 |
| US-GAM-02 | As an exam candidate, I want a countdown to my exam on my home screen with today's tasks, so that I feel the deadline and know what to do | P0 |
| US-GAM-03 | As a learner, I want XP and milestones that reflect real learning (lessons, mocks, corrections fixed), so that my effort feels recognised | P0 |
| US-GAM-04 | As a learner, I want reminders at the times I choose, and an easy way to reduce or stop them, so that reminders help rather than annoy | P0 |
| US-GAM-05 | As a learner, I want weekly quests (for example two speaking tasks and one mock section), so that I get variety and a short-term target | P1 |
| US-GAM-06 | As a competitive learner, I want to opt into weekly leagues with learners at my level, so that friendly competition keeps me going | P1 |
| US-GAM-07 | As a nurse in a recruiter cohort, I want group challenges with my batch, so that we motivate each other | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| GAM-FR-01 | Daily goal (5 / 15 / 30 / 45 / 60 minutes, or plan-derived) counted from active learning time, not app-open time | P0 |
| GAM-FR-02 | Streak with 2 free freezes a month (configurable). Freezes are never sold. Streak loss copy is neutral and offers a restart | P0 |
| GAM-FR-03 | Exam countdown card on the home screen showing days to exam, today's plan tasks and current readiness status | P0 |
| GAM-FR-04 | XP awarded for completed learning actions, weighted towards production (speaking, writing, corrected rewrites, mocks). No XP for repeated easy items beyond a daily cap | P0 |
| GAM-FR-05 | Milestones and badges for meaningful achievements (first mock, unit test passed, 100 nouns mastered, first B1 writing ≥ target band) | P0 |
| GAM-FR-06 | Reminder system: learner-chosen times, quiet hours (default 22:00–07:00 local), frequency caps (≤ 1 learning reminder a day by default), one-tap "fewer reminders" | P0 |
| GAM-FR-07 | Weekly quests generated from the learner's plan and weak areas | P1 |
| GAM-FR-08 | Opt-in leagues grouped by level and activity; no public display of real names by default; easy opt-out | P1 |
| GAM-FR-09 | Cohort and study-group challenges for sponsor cohorts (moderated) | P2 |
| GAM-FR-10 | Shareable achievement cards for social media (no personal data beyond the learner's chosen display name) | P2 |

### 5. Non-functional requirements
- **GAM-NFR-01:** No dark patterns: no fake urgency, no paid streak repair, no notifications designed to induce guilt. Reviewed against an internal ethical-design checklist before launch.
- **GAM-NFR-02:** Streak and XP calculations are correct across time zones and offline periods (server-authoritative, with offline credit on sync).
- **GAM-NFR-03:** Notification copy available in every MVP UI and explanation language.

### 6. Dependencies
- M02 plan, M10 exam date and readiness, M11 activity data, M15 push notifications, M14 configuration of rules and copy.

### 7. Acceptance criteria (module release)
- [ ] Streak, freeze and XP rules pass a scripted 60-day simulation across time zones and offline gaps.
- [ ] Default reminder settings send ≤ 1 learning reminder a day and none in quiet hours (verified in test).
- [ ] Ethical-design checklist signed off by product and design leads.
- [ ] The exam countdown shows correct days and today's tasks for 100% of test learners with an exam date.

### 8. MVP priority
**P0 in MVP:** GAM-FR-01 to 06. **R1.1:** quests and leagues. **R2:** cohort challenges and share cards.

### 9. Future improvements
- R1.1: quests; leagues.
- R2: cohort and study-group challenges; share cards; "exam buddy" pairing.
- R3: sponsor-run competitions; institute leaderboards (opt-in).

---

## M13 — Subscription and Billing Management

**MVP priority: P0.** Pricing is a hypothesis to be confirmed in Phase 0; this module must let the business change prices, limits and offers without app releases.

### 1. Product objective
Make paying simple in the ways Indians pay (UPI, cards, wallets, store billing) and make plans easy to understand. Make cancelling and refunds honest. Enforce entitlements and AI-usage allowances consistently across web, Android and iOS.
**Module metric:** checkout completion ≥ 60% of checkout starts; refund rate < 5%; involuntary churn from failed renewals ≤ 2% a month.

### 2. Target user
All paying learners; support agent (I4); finance and administrator (I5). Sponsors are billed through M16.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-SUB-01 | As a free learner, I want to see exactly what the free tier includes and what paid plans add, so that I can decide without feeling tricked | P0 |
| US-SUB-02 | As a learner, I want to buy a monthly or annual plan in rupees using UPI or a card, so that I can pay the way I normally do | P0 |
| US-SUB-03 | As an exam candidate, I want to buy a one-time Level Pass that does not auto-renew, so that I pay once for my exam goal | P0 |
| US-SUB-04 | As a subscriber, I want a reminder before every renewal and to cancel in two taps, so that I'm never charged by surprise | P0 |
| US-SUB-05 | As a learner, I want to request a refund in the app under a clear policy, so that I can get my money back when I'm entitled to | P0 |
| US-SUB-06 | As a learner, I want to buy a human mock-exam session or extra voice minutes without changing my plan, so that I pay only for what I need | P0 |
| US-SUB-07 | As a learner, I want my plan to work on web and phone whichever I bought it on, so that I don't pay twice | P0 |
| US-SUB-08 | As a learner, I want a GST invoice for every payment, so that I have proper records | P0 |
| US-SUB-09 | As a learner going through a busy month, I want to pause my subscription, so that I don't pay while I can't study | P1 |
| US-SUB-10 | As a learner, I want to use a promo or referral code, so that I can get a discount I've been offered | P1 |
| US-SUB-11 | As a learner outside India, I want prices in my currency, so that I can subscribe from another country | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| SUB-FR-01 | Plan catalogue configured in the CMS, not in app code: plan name, price per market and channel, billing period, auto-renew flag, entitlements and allowances | P0 |
| SUB-FR-02 | **Free tier** (indicative): placement test; A1 starter units; daily vocabulary review; grammar reference; limited tutor text messages a day; 1 writing correction and 1 speaking task a week; 1 sample mock section per exam | P0 |
| SUB-FR-03 | **Paid plans** (indicative prices from the research hypotheses, final after Phase 0): Exam Prep Monthly about ₹699; Exam Prep Annual about ₹4,999; **Level Pass** about ₹7,999–11,999 one-time (one level + its exam track, about 6 months' access, **no auto-renewal**). All prices shown inclusive of GST | P0 |
| SUB-FR-04 | Payment channels: Google Play Billing in the Android app (with user-choice billing where Google permits it in India); web checkout through an Indian payment gateway supporting UPI, UPI AutoPay, cards, net banking and major wallets; Apple in-app purchase in the iOS app (R1.1). Channel rules follow current store policies (OQ-08) | P0 |
| SUB-FR-05 | Add-ons: human checkpoint session (about ₹1,499–2,499), voice-minute top-up packs, examiner writing review (R1.1) | P0 |
| SUB-FR-06 | Cross-channel entitlements: one entitlement record per account, whatever the purchase channel; the app shows where to manage the plan (store or web) | P0 |
| SUB-FR-07 | AI usage metering: voice minutes, writing corrections and tutor messages counted against plan allowances (indicative paid allowance about 60 voice minutes a month, sized to X-NFR-16), with usage visible in the app and warnings at 80% and 100% | P0 |
| SUB-FR-08 | Renewal transparency: reminders 7 days before annual and 3 days before monthly renewals (in-app + push + SMS or email), plus any pre-debit notices required by RBI e-mandate rules for recurring payments (verify with payments counsel) | P0 |
| SUB-FR-09 | Cancellation in ≤ 2 taps from the plan screen for web purchases, and a direct link to store subscription management for store purchases. No retention offer may block or delay the cancel action | P0 |
| SUB-FR-10 | Refund policy configurable per plan (indicative: full refund within 7 days of a first purchase of an annual plan or Level Pass). In-app refund request for web purchases; guidance for store refunds; support-agent refund tools (CMS-FR-11) | P0 |
| SUB-FR-11 | GST-compliant invoices for web purchases, downloadable in-app and emailed on request | P0 |
| SUB-FR-12 | Dunning for failed renewals: retry schedule, grace period of 3 days with access retained, clear messaging | P0 |
| SUB-FR-13 | Paywall surfaces that state plan contents, price, renewal terms and the cancellation route in one view | P0 |
| SUB-FR-14 | Subscription pause (1–3 months) for web subscriptions; store pause where supported | P1 |
| SUB-FR-15 | Promo codes, referral credit and time-boxed offers configured in the CMS | P1 |
| SUB-FR-16 | Multi-currency pricing (EUR first) and local tax handling for new markets | P2 |
| SUB-FR-17 | Family or group plans | P3 |

### 5. Non-functional requirements
- **SUB-NFR-01:** No card data is stored by DeutschAI; payments go through PCI-DSS-compliant providers and the stores.
- **SUB-NFR-02:** Entitlement changes (purchase, renewal, cancel, refund) reflect in the app within 60 s across devices, using store server notifications and gateway webhooks with reconciliation every day.
- **SUB-NFR-03:** Daily automated reconciliation between provider records and entitlements; mismatches alert finance within 24 h.
- **SUB-NFR-04:** Pricing copy, renewal terms and refund policy approved by legal and consistent across all surfaces.

### 6. Dependencies
- Google Play Console and billing; Apple App Store Connect (R1.1); Indian payment gateway; GST registration and invoicing; legal (consumer-protection, RBI e-mandate rules, store policies). M01 accounts, M14 plan configuration and support tools, M06/M07/M09 metering hooks, M16 for sponsor licences.

### 7. Acceptance criteria (module release)
- [ ] End-to-end test purchases pass for every plan and add-on on Android (Play Billing test tracks) and web (gateway test mode), including renewal, cancellation, refund and failed renewal.
- [ ] An entitlement bought on Android is usable on web within 60 s, and vice versa.
- [ ] Renewal reminders fire on schedule in a time-accelerated test.
- [ ] Cancellation takes ≤ 2 taps for web subscriptions (usability test n ≥ 10, 100% success).
- [ ] Usage meters match server logs within ± 2%.
- [ ] Legal sign-off on paywall, renewal and refund copy.

### 8. MVP priority
**P0 in MVP:** SUB-FR-01 to 13. **R1.1:** Apple purchases (with iOS), pause, promo and referral. **R2:** multi-currency. **R3:** family plans.

### 9. Future improvements
- R1.1: iOS purchases; pause; promo and referral codes.
- R2: EUR pricing for DACH learners; outcome-linked offers (for example a discount on the next level after a reported pass).
- R3: family plans; telecom or bank bundles once retention is proven.

---

## M14 — Admin CMS and Operations Console

**MVP priority: P0.** The quality promise depends on human-reviewed content and fast correction of AI mistakes. Prices, limits and route facts must change without app releases.

### 1. Product objective
Let a small curriculum and operations team create, review, localise, publish and fix all learning content and exam blueprints. Let them run human checkpoints, handle support and AI-error reports, and configure the business, with a full audit trail.
**Module metric:** median time from a confirmed content error to a published fix ≤ 2 working days. Zero unreviewed content reaches learners.

### 2. Target user
Internal users I1–I5. Examiners (I3) for checkpoint delivery.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-CMS-01 | As a content editor, I want to author lessons, drills, vocabulary, listening items and exam items with CEFR and skill tags, so that content plugs into courses, plans and analytics automatically | P0 |
| US-CMS-02 | As a content reviewer, I want every item to pass a two-person review before publishing, so that no unchecked German reaches learners | P0 |
| US-CMS-03 | As a content editor, I want to upload and manage audio with transcripts and speaker metadata, so that listening content is accurate and accessible | P0 |
| US-CMS-04 | As a localisation editor, I want to translate explanations into Hindi and Malayalam and see what's missing, so that every learner gets explanations in their language | P0 |
| US-CMS-05 | As the curriculum lead, I want to configure exam blueprints (sections, timings, task types, scoring, rubrics), so that exam simulations match the real formats without engineering work | P0 |
| US-CMS-06 | As a content editor, I want versioning, previews on a real device, scheduled publishing and one-click rollback, so that I can release content safely | P0 |
| US-CMS-07 | As an AI-quality reviewer, I want a queue of learner "this looks wrong" reports and low-confidence AI outputs, so that I can fix errors and improve the system quickly | P0 |
| US-CMS-08 | As a support agent, I want to look up a learner, see their plan and history, grant entitlements and issue refunds, so that I can resolve tickets in one place | P0 |
| US-CMS-09 | As an administrator, I want role-based permissions and an audit log of every change, so that access is controlled and accountable | P0 |
| US-CMS-10 | As an examiner, I want to see my assigned checkpoint sessions and enter rubric scores and comments, so that learners get my feedback in their app | P0 |
| US-CMS-11 | As an administrator, I want to change plan limits, feature flags, route requirements and notification copy without an app release, so that the business can react quickly | P0 |
| US-CMS-12 | As a content editor, I want AI-drafted exercises and examples that I can edit and submit for review, so that I can produce content faster without lowering quality | P1 |
| US-CMS-13 | As the curriculum lead, I want item statistics (difficulty, discrimination, drop-off, report rate), so that I can retire or fix weak items | P1 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| CMS-FR-01 | Structured content types: course, unit, lesson, activity, grammar topic, drill, vocabulary card, listening item, writing task, speaking task, tutor scenario, exam item, mock exam, route card, notification template | P0 |
| CMS-FR-02 | Tagging: CEFR level and sub-level, can-do descriptors, skills, grammar topics, vocabulary sets, exam/task type, route relevance | P0 |
| CMS-FR-03 | Media library: audio and image upload, automatic loudness normalisation, transcript attachment, speaker metadata (variety, gender, age band), and licence/rights field | P0 |
| CMS-FR-04 | Workflow: draft → in review → changes requested → approved → scheduled → published → retired. Publishing needs approval by a reviewer who is not the author. Exam items need a reviewer with the "exam" qualification flag | P0 |
| CMS-FR-05 | AI-provenance flag on any content created with AI help; such content cannot skip human review | P0 |
| CMS-FR-06 | Versioning with diff, preview as a learner on web and on a device (preview link or QR), scheduled publish and rollback to any previous version | P0 |
| CMS-FR-07 | Localisation: per-field translations for explanation languages, missing-translation reports, and publish blocking when a required translation is missing | P0 |
| CMS-FR-08 | Exam blueprint editor (EXM-FR-01), with validation that a mock meets its blueprint before it can be published | P0 |
| CMS-FR-09 | Route requirement cards with official source URL, last-verified date and reviewer, plus an automatic stale flag at 120 days (ONB-NFR-03) | P0 |
| CMS-FR-10 | Configuration console: plan catalogue and allowances (SUB-FR-01), feature flags, free-tier limits, notification rules, hours-per-level assumptions (ONB-FR-07), with change approval for price changes | P0 |
| CMS-FR-11 | Support console: account lookup, entitlement grant and revoke with a reason code, web refund initiation, consent and purchase history (read-only), learner data-export trigger; all actions audited | P0 |
| CMS-FR-12 | AI-quality review queue: learner reports and low-confidence outputs with full context (prompt version, model version, input, output), triage states, link to the fix (content edit, gold-set addition or prompt change ticket) and reply-to-learner option | P0 |
| CMS-FR-13 | Human checkpoint operations: request list, assignment to examiners, session status, rubric score and comment entry by examiners, report publication to the learner | P0 |
| CMS-FR-14 | Role-based access control (roles: editor, reviewer, exam reviewer, localisation editor, examiner, AI-quality reviewer, support, finance, admin) with least privilege; MFA for all; immutable audit log | P0 |
| CMS-FR-15 | Bulk import and export (CSV or spreadsheet) for vocabulary, items and translations, with validation reports | P0 |
| CMS-FR-16 | AI drafting assistant for exercises, distractors and example sentences, always outputting drafts with the provenance flag | P1 |
| CMS-FR-17 | Item analytics (difficulty, discrimination, average time, drop-off, report rate) with retirement suggestions | P1 |
| CMS-FR-18 | Sponsor and cohort administration (create sponsor, seats, codes, invoices) for M16 | P0 |
| CMS-FR-19 | Content A/B variants linked to the experimentation framework | P2 |

### 5. Non-functional requirements
- **CMS-NFR-01:** CMS available ≥ 99.5% in Indian working hours. Published content reaches learners within 10 minutes (cache invalidation).
- **CMS-NFR-02:** Admin surfaces only reachable by authenticated internal users with MFA. Sensitive actions (refunds, entitlement grants, price changes) need a reason code; price changes need a second approver.
- **CMS-NFR-03:** The CMS supports at least 30 concurrent editors and an item bank of ≥ 100,000 items without degrading search (≤ 1 s).
- **CMS-NFR-04:** Accessible to editors using screen readers (WCAG 2.2 AA).

### 6. Dependencies
- Content and ops staffing (curriculum lead, editors, reviewers fluent in Hindi and Malayalam, examiners). M10 blueprint model. M13 plan model. M16 sponsor model. Security review.

### 7. Acceptance criteria (module release)
- [ ] It is impossible to publish content without a second-person approval (verified by test, including for admins).
- [ ] A content fix goes from edit to visible-in-app in ≤ 10 minutes after publish.
- [ ] Rollback restores the previous version in all clients within 10 minutes.
- [ ] Every listed role can do its tasks and nothing more (permission matrix test).
- [ ] The AI-quality queue receives 100% of reports submitted in test, with full context.
- [ ] Price and plan changes in the console reach clients without an app release (test in staging).

### 8. MVP priority
**P0 in MVP:** CMS-FR-01 to 15 and CMS-FR-18. **R1.1:** AI drafting assistant and item analytics. **R2:** content A/B variants.

### 9. Future improvements
- R1.1: AI drafting; item analytics.
- R2: content experiments; partner-institute author accounts; translation-memory tooling for new explanation languages.
- R3: marketplace of vetted examiners with scheduling and payouts; certifier-licensed content packages.

---

## M15 — Platforms: Web, Android and iOS

**MVP priority: P0 for Android and responsive web; P1 (R1.1) for iOS.** Android dominates Indian smartphone use. iOS matters for professionals and students and follows in R1.1; the team can pull it into MVP if Phase 0 data shows a large iOS share in the paying segments (OQ-07).

### 1. Product objective
Deliver one consistent DeutschAI on the devices our learners actually have: mid-range Android phones on mobile data, laptops for long writing and mock sessions, and iPhones from R1.1. Progress and purchases follow the learner everywhere.
**Module metric:** crash-free sessions ≥ 99.5% on Android; ≥ 30% of paying learners use two or more platforms; store rating ≥ 4.4.

### 2. Target user
All learners. Persona-specific: P4 (Android, shared devices, shift work), P3 (laptop and iPhone), P6 (Android and web).

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-PLT-01 | As a nurse with a mid-range Android phone, I want the app to run smoothly and not fill my storage, so that I can study on the phone I have | P0 |
| US-PLT-02 | As a professional, I want to use DeutschAI in a laptop browser for writing and full mock exams, so that I can work on a big screen with a keyboard | P0 |
| US-PLT-03 | As an iPhone user, I want a native iOS app with the same features, so that I'm not left out | P1 |
| US-PLT-04 | As a learner with patchy data, I want to see clearly what works offline and download what I need, so that I'm never stuck mid-lesson | P0 |
| US-PLT-05 | As a learner, I want notifications that open exactly the task they mention, so that I can start studying in one tap | P0 |
| US-PLT-06 | As a learner on a small data pack, I want a data-saver mode, so that DeutschAI doesn't use up my mobile data | P0 |
| US-PLT-07 | As a learner with low vision, I want screen-reader support and large text that doesn't break layouts, so that I can use DeutschAI comfortably | P0 |
| US-PLT-08 | As a learner, I want a home-screen widget with my streak and exam countdown, so that I'm reminded without opening the app | P2 |
| US-PLT-09 | As a tablet user, I want layouts designed for larger screens, so that mocks and reading feel natural | P2 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| PLT-FR-01 | Android app with the full MVP feature set, published on Google Play (India first; other markets enabled when localisation and pricing exist) | P0 |
| PLT-FR-02 | Responsive web app with the full MVP feature set, including microphone access for speaking, a keyboard-first writing experience and full-screen mock mode | P0 |
| PLT-FR-03 | iOS app at feature parity with Android, published on the App Store, with Apple sign-in and in-app purchase | P1 |
| PLT-FR-04 | Feature parity rule: any learner-facing P0 feature ships on Android and web together; a platform-specific exception needs product approval and is listed in release notes | P0 |
| PLT-FR-05 | Offline: download manager per unit, deck and mock reading/listening packs; a clear online/offline indicator; queued actions sync automatically (X-NFR-04) | P0 |
| PLT-FR-06 | Push notifications (Android, iOS) and web notifications (opt-in) with deep links to the specific lesson, review, mock or report | P0 |
| PLT-FR-07 | Data-saver mode: lower audio bitrate, no autoplay of media, deferred downloads to Wi-Fi | P0 |
| PLT-FR-08 | Accessibility per X-NFR-07: screen readers, dynamic type up to 200% without loss of content or function, minimum touch targets of 48 dp | P0 |
| PLT-FR-09 | Microphone permission flow with a plain explanation before the system prompt and a recovery path if denied | P0 |
| PLT-FR-10 | In-app update prompts when a minimum supported version is set (for example after a blueprint format change) | P0 |
| PLT-FR-11 | Home-screen widgets (streak, countdown, today's task) | P2 |
| PLT-FR-12 | Tablet and large-screen layouts | P2 |
| PLT-FR-13 | Wear or smart-speaker experiences | P3 |

### 5. Non-functional requirements
- **PLT-NFR-01:** Crash-free sessions ≥ 99.5% (Android, iOS); ANR rate within Google Play's "good behaviour" thresholds.
- **PLT-NFR-02:** Cold start ≤ 3 s on the reference Android device; app size per X-NFR-06.
- **PLT-NFR-03:** Web Core Web Vitals "good" (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1) at p75 for Indian traffic.
- **PLT-NFR-04:** Store compliance: Google Play and App Store policies on account deletion, data safety and privacy labels, subscriptions, and AI-generated content.
- **PLT-NFR-05:** Battery: a 30-minute study session uses ≤ 5% battery on the reference device.

### 6. Dependencies
- Store developer accounts and policy review. Device lab covering the top 20 Android models by Indian install share. M01 sign-in, M13 billing, M12 notifications.

### 7. Acceptance criteria (module release)
- [ ] The full MVP regression suite passes on the top 20 Indian Android models and on Chrome, Edge, Safari and Firefox (latest two versions).
- [ ] Crash-free and ANR thresholds met in a closed beta of ≥ 500 learners over 2 weeks.
- [ ] Offline test pass (airplane mode lesson, review, reconnect sync) on 5 representative devices.
- [ ] Accessibility audit (TalkBack and web screen reader) with no critical issues open.
- [ ] Store review approval with data-safety form and privacy policy published.

### 8. MVP priority
**P0 in MVP:** PLT-FR-01, 02 and 04–10 (Android + web). **R1.1:** iOS. **R2:** widgets and tablet layouts. **R3:** other devices.

### 9. Future improvements
- R1.1: iOS app.
- R2: widgets; tablet layouts; desktop-optimised mock centre.
- R3: lightweight "Lite" Android build for low-end devices if analytics show demand.

---

## M16 — Sponsor (B2B) Cohort Portal

**MVP priority: P0 (minimal).** This module is added beyond the original brief. The research identifies nurse recruiters and programmes as the first non-learner payer and sets "≥ 2 paying B2B sponsors" as a launch goal, so a minimal sponsor capability is needed at MVP. To limit EU AI Act and privacy exposure, sponsors see consented progress only; DeutschAI never makes pass/fail or hiring decisions for them.

### 1. Product objective
Let recruiters, nursing programmes, consultancies and institutes buy seats for their learners, enrol them easily, and see consented progress and practice readiness, so that they can lower their cost per B1 or B2 pass.
**Module metric:** ≥ 2 paying sponsors within 6 months of launch; ≥ 70% seat activation within 14 days of code distribution; sponsor-cohort D30 retention ≥ 2× the B2C average.

### 2. Target user
Sponsor cohort manager (I6). Sponsored learners (mainly P4). Administrator (I5) for set-up.

### 3. User stories

| ID | Story | Priority |
|---|---|---|
| US-B2B-01 | As a recruiter's training manager, I want to buy a batch of seats and receive licence codes, so that I can enrol my nurse candidates quickly | P0 |
| US-B2B-02 | As a sponsored nurse, I want to redeem my code and decide whether to share my progress with my sponsor, so that I stay in control of my data | P0 |
| US-B2B-03 | As a training manager, I want to see each consenting learner's activity, level progress and practice readiness, so that I can support those falling behind | P0 |
| US-B2B-04 | As a training manager, I want to export a cohort report, so that I can share it with my team and partners | P0 |
| US-B2B-05 | As a sponsored learner, I want to stop sharing my progress at any time, so that I can change my mind | P0 |
| US-B2B-06 | As a training manager, I want to set a target exam and date for my whole cohort, so that every learner's plan matches the programme schedule | P1 |
| US-B2B-07 | As a sponsor, I want invoices and seat usage in the portal, so that I can manage my budget | P1 |
| US-B2B-08 | As a partner-institute teacher, I want to assign practice tasks to my class and see completion, so that DeutschAI becomes my homework layer | P2 |
| US-B2B-09 | As a large sponsor, I want single sign-on and an API for learner data (with consent), so that DeutschAI fits our systems | P3 |

### 4. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| B2B-FR-01 | Sponsor accounts created by DeutschAI admins (CMS-FR-18) with seat count, plan type, term and sponsor-specific terms | P0 |
| B2B-FR-02 | Licence codes: single-use and multi-use codes with expiry; redemption grants the sponsored entitlement (M13) | P0 |
| B2B-FR-03 | Consent at redemption: explicit, separate opt-in to share named progress with the sponsor, listing exactly which data are shared (activity, level progress, practice readiness, mock results). No raw recordings, texts or tutor chats are ever shared | P0 |
| B2B-FR-04 | Sponsor dashboard (web): roster with consent status, last active, weekly study time, current level per skill, readiness status per exam module (with estimate labels), plan adherence | P0 |
| B2B-FR-05 | CSV export of the consented roster view; exports logged | P0 |
| B2B-FR-06 | Consent withdrawal from the learner's consent centre takes effect in the sponsor view within 15 minutes; the sponsor sees "sharing off" | P0 |
| B2B-FR-07 | Non-consenting learners appear only as aggregate counts (seats used), never by name | P0 |
| B2B-FR-08 | Cohort settings: target exam and date pushed to learner plans (learner can see and adjust personal pace) | P1 |
| B2B-FR-09 | Sponsor billing: invoices, seat usage, renewals in the portal | P1 |
| B2B-FR-10 | Multiple manager accounts per sponsor with roles (owner, viewer) | P1 |
| B2B-FR-11 | Teacher mode for partner institutes: classes, assignments and completion | P2 |
| B2B-FR-12 | SSO (SAML/OIDC) and a consented data API | P3 |

### 5. Non-functional requirements
- **B2B-NFR-01:** Sponsor data access limited strictly to consented fields; quarterly access review; every view and export audited.
- **B2B-NFR-02:** No sponsor-facing feature may present a pass/fail or suitability decision about a learner. Readiness is shown as practice estimates only (EU AI Act Annex III risk control; legal review OQ-06).
- **B2B-NFR-03:** Sponsor dashboard loads in ≤ 3 s for cohorts of up to 2,000 learners.

### 6. Dependencies
- M01 consent centre, M13 entitlements, M14 sponsor admin, M11 progress data. Legal: sponsor terms, data-sharing consent wording, AI Act scoping. Sales for the first sponsor pilots.

### 7. Acceptance criteria (module release)
- [ ] A pilot sponsor can be set up, buy seats, distribute codes and see consenting learners within one working day, with no engineering help.
- [ ] Withdrawal of consent removes the learner's named data from the sponsor view within 15 minutes (test).
- [ ] Automated tests confirm that no recordings, texts or chat content are reachable from sponsor surfaces.
- [ ] Legal sign-off on consent copy and sponsor terms.

### 8. MVP priority
**P0 in MVP:** B2B-FR-01 to 07. **R1.1:** cohort settings, billing, multiple managers. **R2:** teacher mode. **R3:** SSO and API.

### 9. Future improvements
- R1.1: cohort targets; sponsor billing; manager roles.
- R2: teacher mode for partner institutes; blended-learning reports for classroom partners.
- R3: SSO and API; B2G deployments (Jobcenters, VHS, Länder) after an Annex III conformity review.

---

# Part 3 — Release scope, metrics and decisions

## 17. MVP vs future releases

### 17.1 MVP (R1.0): what ships

| Module | MVP scope (P0) | Explicitly not in MVP |
|---|---|---|
| M01 Accounts | Phone OTP and Google sign-in; 18+ gate and DPDP consent; profile; cross-device sync; consent centre; data export and deletion; support lookup | Guest mode, Apple sign-in, email sign-up, account linking (R1.1); under-18 (R3+) |
| M02 Onboarding | Route picker with sourced requirements; exam and date; 15-min adaptive placement; skip to A1; plan generator; feasibility check | Speaking sample, retake (R1.1); student and in-DACH routes (R2) |
| M03 Courses | A1, A2, B1 complete; four-skill lessons; explanation toggle (EN/HI/ML); unit tests and test-out; adaptive review; offline; resume | B2 + Pflege, nursing variants, cultural notes (R1.1); C1 (R3) |
| M04 Grammar Academy | A1–B1 topics; explanations; drills; root-cause diagnosis; gender–case remediation; reference tables; mastery; weak-topic sets | Tutor link, gender colours, B2 topics (R1.1); C1 topics (R3) |
| M05 Vocabulary | A1–B1 lists with article, plural, audio; spaced repetition; gender drill; save-to-deck; exam topic decks; offline | Pflege deck, collocations, B2 lists (R1.1); spoken recall (R2); export (R3) |
| M06 AI Tutor | Q&A in learner language; ≥ 40 role-plays; level control; scaffolding; correction modes; learner context; capped voice; AI disclosure and reporting; safety | Pflege scenarios, save-to-review (R1.1); interviews, full duplex (R2); avatar (R3) |
| M07 Speaking | Exam Sprechen simulations; transcript feedback; low-confidence repeat; shadowing with word-level intelligibility; in-lesson speaking; playback; metering | Fluency trends, examiner export (R1.1); phoneme-level scoring (R2) |
| M08 Listening | ≥ 150 graded items; speed and replay; transcript and save; exam-mode play rules; dictation | Regional voices, speed ladder (R1.1); authentic content and video (R2) |
| M09 Writing | Exam writing tasks; minimal-edit correction with checked explanations; rubric practice score; task-completion check; rewrite; free writing; model answers | Examiner review (R1.1); handwriting (R2); academic formats (R3) |
| M10 Exam Prep | Blueprint engine; Goethe A1, Goethe B1, telc A1, telc B1; original item bank (≥ 4 mocks each); mock and practice modes; readiness panel; exam sprint; ops-run human mock oral; result reporting; re-sit mode; calibration rule; non-affiliation | Exam-day guide, in-app scheduling, Goethe A2, telc B1-B2 Pflege, Goethe B2 (R1.1); telc B2, ÖSD, published outcomes (R2); TestDaF, C1, DTZ (R3) |
| M11 Analytics | Learner progress, exam trends, error profile, plan adherence, weekly summary; event taxonomy; internal KPI dashboards | Experiments, predicted ready date, shareable report (R1.1); benchmarks (R2) |
| M12 Gamification | Daily goal; streak with free freezes; exam countdown; learning-weighted XP; milestones; respectful reminders | Quests, leagues (R1.1); cohort challenges, share cards (R2) |
| M13 Subscriptions | CMS-configured catalogue; free tier; monthly, annual, Level Pass; Play Billing and web (UPI etc.); add-ons; cross-channel entitlements; metering; renewal reminders; 2-tap cancel; refunds; GST invoices; dunning; honest paywall | Apple IAP, pause, promos (R1.1); multi-currency (R2); family plans (R3) |
| M14 Admin CMS | Content types and tags; media; two-person workflow; AI provenance; versioning and rollback; localisation; blueprint editor; route cards; configuration; support console; AI-quality queue; checkpoint ops; RBAC and audit; bulk import; sponsor admin | AI drafting, item analytics (R1.1); content A/B (R2) |
| M15 Platforms | Android + responsive web at parity; offline; push and deep links; data saver; accessibility; mic permission flow; forced update | iOS (R1.1); widgets, tablets (R2) |
| M16 Sponsor portal | Sponsor accounts; licence codes; consent at redemption; consented dashboard; CSV export; withdrawal; aggregate-only for non-consenting | Cohort targets, billing, roles (R1.1); teacher mode (R2); SSO/API (R3) |

**Counts across all releases:** 16 modules; 214 functional requirements (P0 144, P1 42, P2 18, P3 10); 147 user stories (P0 105, P1 29, P2 10, P3 3).

### 17.2 Future releases: summary

| Release | Headline additions |
|---|---|
| **R1.1 (≤ 6 months after MVP)** | **Nurse B2 track: B2 course with Pflege track, B2 grammar and vocabulary, telc Deutsch B1-B2 Pflege and Goethe B2 blueprints**; iOS app with Apple sign-in and purchases; Goethe A2; Tamil and Telugu explanations, Hindi and Malayalam UI; calibrated readiness estimates (when EXM-FR-11 thresholds are met); in-app human checkpoint scheduling and examiner writing review; Pflege vocabulary and tutor scenarios; nursing lesson variants; quests and opt-in leagues; predicted ready date; shareable progress report; A/B testing; sponsor cohort targets, billing and roles; guest mode; AI drafting and item analytics in the CMS |
| **R2 (months 12–24)** | telc B2 and ÖSD blueprints; phoneme-level pronunciation after a fairness audit; handwriting capture; authentic listening and video; job-interview and workplace scenarios; full-duplex voice; cohort challenges and study groups; teacher mode for partner institutes; EUR pricing and GDPR readiness; published outcome statistics; widgets and tablet layouts |
| **R3 (months 24–36)** | C1 course; TestDaF (digital), Goethe C1, telc C1 Hochschule and DTZ; corridor languages (Ukrainian, Arabic, Turkish, Dari and others); B2G deployments after an EU AI Act Annex III review; sponsor SSO and API; avatar tutor; family plans; under-18 support only if a teen segment is approved |

## 18. Success metrics

Targets are hypotheses from the research report's KPI table and must be re-based after Phase 0. "Success" is the commitment; "stretch" is the ambition.

### 18.1 Leading indicators (evaluate weekly from launch; formal review at day 30)

| Metric | Definition | Success | Stretch | Source |
|---|---|---|---|---|
| Onboarding completion | Sign-ups who finish route + placement (or skip) + plan | ≥ 70% | ≥ 80% | M11 funnel |
| Activation | New learners who complete ≥ 3 lessons and 1 speaking or writing task in the first 7 days | ≥ 35% | ≥ 45% | M11 |
| D7 retention | Learners active on day 7 after sign-up | ≥ 20% | ≥ 28% | M11 cohorts |
| Production practice | Weekly actives doing ≥ 1 speaking or writing task a week | ≥ 70% | ≥ 80% | M11 |
| AI report rate | "This looks wrong" reports confirmed as real errors, per 1,000 AI outputs | ≤ 5 | ≤ 2 | M14 queue |
| AI cost ratio | AI cost / net revenue, per plan | ≤ 30% | ≤ 20% | Cost dashboard |
| Checkout completion | Purchases / checkout starts | ≥ 60% | ≥ 70% | M13 |

### 18.2 Lagging indicators (evaluate monthly; formal review at months 3 and 6)

| Metric | Definition | Success | Stretch | Source |
|---|---|---|---|---|
| D30 retention | Learners active on day 30 | ≥ 8% | ≥ 12% | M11 |
| Free-to-paid conversion | Paying learners / monthly actives | ≥ 4% | ≥ 6% | M11 + M13 |
| Refund rate | Refunds / purchases (by count) | < 5% | < 3% | M13 |
| NPS | Paying learners, quarterly survey | ≥ 40 | ≥ 55 | Survey |
| Mock-to-real calibration | Spearman ρ between final mock module score and reported real score | ≥ 0.7 | ≥ 0.8 | M10 |
| Ready-learner pass rate | Reported passes among learners rated "ready" for that module | ≥ 80% | ≥ 90% | M10 |
| Sponsors | Paying B2B sponsors | ≥ 2 by month 6 | ≥ 5 | CRM / M16 |
| Sponsor cost per B1-ready learner | Sponsor spend / learners reaching B1 practice-ready | ≥ 40% below ₹85,500 | ≥ 60% below | M16 + finance |
| CAC payback (B2C) | Months of gross margin to recover acquisition cost | ≤ 3 months | ≤ 2 months | Finance |

## 19. MVP launch gates

MVP launches only when **all** of these hold:

1. **Phase 0 passed:** validation gate met and documented (research report, Phase 0).
2. **Content complete:** A1–B1 scope signed off; 100% two-person reviewed; all three explanation languages complete.
3. **AI quality:** every section 9.2 threshold met on the gold sets, including the fairness gap across L1 groups; results archived.
4. **Exam fidelity:** four MVP blueprints signed off; ≥ 4 original mocks each; plagiarism check passed.
5. **Legal:** sign-off on exam-name usage and claims, DPDP notice and consent, pricing, renewal and refund terms, sponsor terms and data sharing, and AI disclosure.
6. **Platform quality:** closed beta ≥ 500 learners for ≥ 2 weeks with crash-free ≥ 99.5% and no open P0/P1 defects; security test passed.
7. **Operations ready:** examiner panel (≥ 5 examiners) and checkpoint process dry-run; support playbooks; AI-quality queue staffed with a 3-working-day triage target.
8. **Measurement ready:** every section 18 metric computable in a dry run.

## 20. Open questions

| ID | Question | Owner | Blocking? |
|---|---|---|---|
| OQ-01 | **Mostly resolved 3 Dec 2026** from official sources (statutes, German missions in India, Recognition Finder): nurses B2 for the recognition visa and licence; spouse A1 with Blue Card/skilled-worker exemptions; Opportunity Card A1 German or B2 English on the points route only; Ausbildung A2 (B1 for medical professions); naturalisation B1, fast track abolished 30 Oct 2025. **Still open:** whether every Land authority accepts telc Deutsch B1-B2 Pflege, and the exact DSH/TestDaF thresholds | Research / legal | Yes, for the R1.1 Pflege track only |
| OQ-02 | Pricing: do Phase 0 Van Westendorp and pre-order results support ₹699 / ₹4,999 / Level Pass ₹7,999–11,999 and the free-tier limits? | Product / data | Yes, before paywall copy |
| OQ-03 | May we use exam names (Goethe, telc, ÖSD, TestDaF) descriptively, replicate formats with original items, and use published word-list scopes? Should we approach certifiers for licensing? | Legal / partnerships | **Yes** |
| OQ-04 | Which speech-recognition configuration meets SPK-NFR-01 on Indian-accented German? Needs a benchmark spike with the gold set before vendor commitment | AI engineering | **Yes** |
| OQ-05 | DPDP specifics: grievance-officer set-up, consent-manager integration, retention periods, phased compliance deadline | Legal | Yes |
| OQ-06 | Does the sponsor portal (progress and readiness visible to recruiters) fall within EU AI Act Annex III for any EU-based sponsor, or other rules in India? | Legal | Yes, for EU sponsors; no for Indian pilots |
| OQ-07 | Should iOS move into MVP? Decide from Phase 0 interview data on device share in paying personas (P3, P2) | Product / data | No |
| OQ-08 | Google Play billing in India: Play Billing vs user-choice billing, fees and policy constraints for web-purchased entitlements | Product / legal | Yes, for M13 |
| OQ-09 | Examiner supply: can we contract ≥ 5 experienced examiners for launch at a cost that fits ₹1,499–2,499 per session? | Operations | Yes, for EXM-FR-08 |
| OQ-10 | Voice allowance: what monthly minutes per plan keep AI COGS ≤ 30% at the chosen vendors' unit costs? | AI engineering / finance | No (configurable) |
| OQ-11 | Content production capacity: editors, reviewers and voice talent needed to deliver A1–B1 (about 180 lessons, ≥ 150 listening items, 16 mocks) in the MVP window, and the B2 + Pflege track within 6 months after it | Curriculum lead | Yes, for timeline |
| OQ-12 | Do the target hours per CEFR level used in the plan generator match the teacher panel's experience with Indian learners? | Curriculum lead / data | No |

## 21. Timeline considerations

- **Hard external dates:**
  - EU AI Act Article 50 transparency duties have applied since 2 August 2026; DeutschAI adopts AI disclosure globally from MVP (X-NFR-13).
  - Annex III high-risk obligations apply from 2 December 2027 on the current timeline; this matters for any EU institutional deployment (R3), and the date needs re-checking against the final adopted text.
  - India's DPDP Rules 2025 have an 18-month phased compliance period from November 2025 (around May 2027); the MVP must be compliant at launch regardless.
  - Goethe India exam fees rise from January 2027 (for example B1 ₹18,800 → ₹20,000), which strengthens the "cheaper than a re-sit" message.
  - Nurse cohorts that start at A1 on MVP launch reach B1 in roughly 6–9 months, so the B2 Pflege track must be live by then (R1.1 deadline). Recruiter cohorts already at B1 will ask for B2 from day one; sponsor sales should set that expectation.
- **Critical path:** content production (A1–B1 plus mocks) and the AI-quality gold sets are the longest lead items. Both need the concierge-pilot data from Phase 0, so start them before engineering.
- **Suggested phasing inside MVP:** (1) accounts, CMS, courses A1 and vocabulary; (2) grammar, listening, exam engine with Goethe A1 and telc A1; (3) writing and speaking AI with B1 blueprints; (4) billing, sponsor portal, beta. Each phase ends with an internal release to the concierge-pilot learners.
- **Scope-change rule:** any P0 addition needs an equal P0 removal or an agreed date change (section 7).

## 22. Key assumptions and risks (product view)

| Assumption or risk | Product response in this PRD |
|---|---|
| AI feedback in German can reach the section 9.2 thresholds for Indian learners | Gold sets, release thresholds, low-confidence routing, fairness gates; if not met, ship text-first features and keep human checkpoints central |
| Learners will report real exam results for calibration | Opt-in prompt with a clear benefit (better estimates); incentive such as a free week; sponsor cohorts as a second data source |
| Incumbents add exam modes | Depth: blueprint fidelity, German root-cause diagnosis, first-language explanations, human checkpoints and sponsor relationships |
| Retention falls after novelty fades | The exam date as the commitment device; sprint mode; human checkpoints; Level Pass pricing tied to a goal |
| Certifiers object to format replication | Original items only; descriptive names; legal sign-off; partnership approach (OQ-03) |
| Voice costs erode margin | Metering, allowances, text-first design, top-ups (X-NFR-16) |

Full market risk analysis: [BUSINESS_MARKET_RESEARCH.md](BUSINESS_MARKET_RESEARCH.md), "Key risks and mitigations".

## 23. Glossary

| Term | Meaning |
|---|---|
| CEFR | Common European Framework of Reference for Languages: levels A1, A2 (basic), B1, B2 (independent), C1, C2 (proficient) |
| Goethe / telc / ÖSD / TestDaF | The main certifying bodies and exams for German. TestDaF is mainly for university admission |
| DTZ | Deutsch-Test für Zuwanderer, the A2–B1 test used at the end of German integration courses |
| Pflege | Care / nursing; "Pflegedeutsch" is care-sector German |
| Blueprint | DeutschAI's configuration of an exam's structure, timings, task types and scoring rules |
| Practice estimate | Any score not yet calibrated against real exam results (EXM-FR-11) |
| Readiness estimate | A calibrated estimate with a confidence band, shown only after EXM-FR-11 thresholds are met |
| Human checkpoint | A paid mock oral (or writing review) delivered by a certified or experienced examiner |
| Sponsor | An organisation that pays for learners' seats (recruiter, programme, institute, employer) |
| L1 | The learner's first language |
| DPDP | India's Digital Personal Data Protection Act 2023 and Rules 2025 |
| Gold set | A teacher-annotated evaluation dataset used to test AI quality before release |
