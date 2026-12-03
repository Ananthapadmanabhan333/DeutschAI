# DeutschAI — User Stories

**Companion to:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) (requirements) and [FEATURE_PRIORITY_MATRIX.md](FEATURE_PRIORITY_MATRIX.md) (prioritisation)  
**Date:** 3 December 2026 · **Status:** Draft v1.0 · Requirements only; no implementation.

This is the full story backlog. Every story has a stable ID, the persona it serves, a priority and target release, the functional requirements it traces to, and testable acceptance criteria in Given/When/Then form. Story wording and priorities are identical to the module tables in the PRD; this file adds the acceptance criteria.

## Keys

**Priority and release**

| Priority | Release | Meaning |
|---|---|---|
| P0 | MVP (R1.0) | Must have for launch |
| P1 | R1.1 (≤ 6 months after MVP) | Fast follow, including the nurse B2 track |
| P2 | R2 (months 12–24) | Planned second-year scope |
| P3 | R3+ (months 24–36) | Later; documented for design foresight |

**Personas** (defined in PRD section 5)

| Code | Persona | Code | Internal or partner user |
|---|---|---|---|
| P1 | Riya, curious beginner | I1 | Content editor |
| P2 | Arjun, student | I2 | Content reviewer |
| P3 | Kavya, professional | I3 | Examiner |
| P4 | Anju, nurse | I4 | Support agent |
| P5 | Olena/Ahmad, migrant in DACH | I5 | Administrator / product |
| P6 | Sana, exam candidate | I6 | Sponsor cohort manager |

**Definition of Ready** (before a story enters a sprint): acceptance criteria agreed; dependencies in the PRD module section available or stubbed; content needs identified with the curriculum lead; designs reviewed for the three MVP explanation languages; AI stories have their gold-set evaluation defined (PRD section 9.2).

**Definition of Done:** all acceptance criteria pass on Android and web (and iOS from R1.1); cross-cutting requirements X-NFR-01 to X-NFR-20 respected; analytics events added (ANL-FR-06); accessibility checked; copy reviewed for claims (X-NFR-14) and localised; AI stories meet their evaluation threshold.

## Summary

| Module | P0 (MVP) | P1 (R1.1) | P2 (R2) | P3 (R3+) | Total |
|---|---|---|---|---|---|
| M01 User Accounts and Profiles | 7 | 3 | 0 | 0 | 10 |
| M02 Onboarding, Goal Setting and Placement | 6 | 2 | 0 | 0 | 8 |
| M03 Structured German Courses (CEFR A1–C1) | 7 | 2 | 0 | 1 | 10 |
| M04 Grammar Academy | 7 | 1 | 0 | 0 | 8 |
| M05 Vocabulary Builder | 6 | 1 | 1 | 0 | 8 |
| M06 AI German Tutor | 7 | 2 | 1 | 0 | 10 |
| M07 Speaking and Pronunciation | 6 | 1 | 1 | 0 | 8 |
| M08 Listening Comprehension | 5 | 2 | 1 | 0 | 8 |
| M09 Writing Correction | 6 | 1 | 1 | 0 | 8 |
| M10 Exam Preparation (Goethe, telc, ÖSD, TestDaF) | 8 | 3 | 0 | 1 | 12 |
| M11 Learning Analytics | 6 | 2 | 0 | 0 | 8 |
| M12 Gamification and Motivation | 4 | 2 | 1 | 0 | 7 |
| M13 Subscription and Billing Management | 8 | 2 | 1 | 0 | 11 |
| M14 Admin CMS and Operations Console | 11 | 2 | 0 | 0 | 13 |
| M15 Platforms: Web, Android and iOS | 6 | 1 | 2 | 0 | 9 |
| M16 Sponsor (B2B) Cohort Portal | 5 | 2 | 1 | 1 | 9 |
| **Total** | **105** | **29** | **10** | **3** | **147** |

## MVP story index (P0)

The launch backlog at a glance. Each line links to the full story below.

- **M01 User Accounts and Profiles:** [US-ACC-01](#us-acc-01), [US-ACC-02](#us-acc-02), [US-ACC-03](#us-acc-03), [US-ACC-04](#us-acc-04), [US-ACC-05](#us-acc-05), [US-ACC-06](#us-acc-06), [US-ACC-07](#us-acc-07)
- **M02 Onboarding, Goal Setting and Placement:** [US-ONB-01](#us-onb-01), [US-ONB-02](#us-onb-02), [US-ONB-03](#us-onb-03), [US-ONB-04](#us-onb-04), [US-ONB-05](#us-onb-05), [US-ONB-06](#us-onb-06)
- **M03 Structured German Courses (CEFR A1–C1):** [US-CRS-01](#us-crs-01), [US-CRS-02](#us-crs-02), [US-CRS-03](#us-crs-03), [US-CRS-04](#us-crs-04), [US-CRS-05](#us-crs-05), [US-CRS-06](#us-crs-06), [US-CRS-07](#us-crs-07)
- **M04 Grammar Academy:** [US-GRM-01](#us-grm-01), [US-GRM-02](#us-grm-02), [US-GRM-03](#us-grm-03), [US-GRM-04](#us-grm-04), [US-GRM-05](#us-grm-05), [US-GRM-06](#us-grm-06), [US-GRM-07](#us-grm-07)
- **M05 Vocabulary Builder:** [US-VOC-01](#us-voc-01), [US-VOC-02](#us-voc-02), [US-VOC-03](#us-voc-03), [US-VOC-04](#us-voc-04), [US-VOC-05](#us-voc-05), [US-VOC-06](#us-voc-06)
- **M06 AI German Tutor:** [US-TUT-01](#us-tut-01), [US-TUT-02](#us-tut-02), [US-TUT-03](#us-tut-03), [US-TUT-04](#us-tut-04), [US-TUT-05](#us-tut-05), [US-TUT-06](#us-tut-06), [US-TUT-07](#us-tut-07)
- **M07 Speaking and Pronunciation:** [US-SPK-01](#us-spk-01), [US-SPK-02](#us-spk-02), [US-SPK-03](#us-spk-03), [US-SPK-04](#us-spk-04), [US-SPK-05](#us-spk-05), [US-SPK-06](#us-spk-06)
- **M08 Listening Comprehension:** [US-LST-01](#us-lst-01), [US-LST-02](#us-lst-02), [US-LST-03](#us-lst-03), [US-LST-04](#us-lst-04), [US-LST-05](#us-lst-05)
- **M09 Writing Correction:** [US-WRT-01](#us-wrt-01), [US-WRT-02](#us-wrt-02), [US-WRT-03](#us-wrt-03), [US-WRT-04](#us-wrt-04), [US-WRT-05](#us-wrt-05), [US-WRT-06](#us-wrt-06)
- **M10 Exam Preparation (Goethe, telc, ÖSD, TestDaF):** [US-EXM-01](#us-exm-01), [US-EXM-02](#us-exm-02), [US-EXM-03](#us-exm-03), [US-EXM-04](#us-exm-04), [US-EXM-05](#us-exm-05), [US-EXM-06](#us-exm-06), [US-EXM-07](#us-exm-07), [US-EXM-08](#us-exm-08)
- **M11 Learning Analytics:** [US-ANL-01](#us-anl-01), [US-ANL-02](#us-anl-02), [US-ANL-03](#us-anl-03), [US-ANL-04](#us-anl-04), [US-ANL-05](#us-anl-05), [US-ANL-06](#us-anl-06)
- **M12 Gamification and Motivation:** [US-GAM-01](#us-gam-01), [US-GAM-02](#us-gam-02), [US-GAM-03](#us-gam-03), [US-GAM-04](#us-gam-04)
- **M13 Subscription and Billing Management:** [US-SUB-01](#us-sub-01), [US-SUB-02](#us-sub-02), [US-SUB-03](#us-sub-03), [US-SUB-04](#us-sub-04), [US-SUB-05](#us-sub-05), [US-SUB-06](#us-sub-06), [US-SUB-07](#us-sub-07), [US-SUB-08](#us-sub-08)
- **M14 Admin CMS and Operations Console:** [US-CMS-01](#us-cms-01), [US-CMS-02](#us-cms-02), [US-CMS-03](#us-cms-03), [US-CMS-04](#us-cms-04), [US-CMS-05](#us-cms-05), [US-CMS-06](#us-cms-06), [US-CMS-07](#us-cms-07), [US-CMS-08](#us-cms-08), [US-CMS-09](#us-cms-09), [US-CMS-10](#us-cms-10), [US-CMS-11](#us-cms-11)
- **M15 Platforms: Web, Android and iOS:** [US-PLT-01](#us-plt-01), [US-PLT-02](#us-plt-02), [US-PLT-04](#us-plt-04), [US-PLT-05](#us-plt-05), [US-PLT-06](#us-plt-06), [US-PLT-07](#us-plt-07)
- **M16 Sponsor (B2B) Cohort Portal:** [US-B2B-01](#us-b2b-01), [US-B2B-02](#us-b2b-02), [US-B2B-03](#us-b2b-03), [US-B2B-04](#us-b2b-04), [US-B2B-05](#us-b2b-05)

---

## M01 — User Accounts and Profiles

### US-ACC-01

> As an exam candidate, I want to sign up with my mobile number and a one-time code, so that I don't need to create or remember a password

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-01

**Acceptance criteria**

- [ ] Given a new user with an Indian mobile number, when they enter it and the correct 6-digit code, then an account is created and they land on the consent screen.
- [ ] Given a wrong code, when it is entered 5 times within 15 minutes, then further attempts are blocked for 15 minutes with a plain-language message.
- [ ] Given no SMS arrives within 30 s, when the user taps "Call me instead", then a voice OTP is delivered.
- [ ] Negative: the phone number is never shown in full on shared screens after sign-in (masked to the last 4 digits).

### US-ACC-02

> As a learner, I want to sign in with my Google account, so that sign-up takes one tap

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-02

**Acceptance criteria**

- [ ] Given a user on Android or web, when they choose "Continue with Google" and approve, then they are signed in without entering a password.
- [ ] Given the Google email already belongs to an account, when they sign in, then they reach that existing account, not a duplicate.
- [ ] Given they cancel the Google dialog, then they return to the sign-in screen with no error and no partial account.

### US-ACC-03

> As a new learner, I want to confirm I am 18 or older and see in plain language what data DeutschAI collects and why, so that I can consent knowingly

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-03

**Acceptance criteria**

- [ ] Given a new account, when the consent screen loads, then it shows an 18+ confirmation and a layered notice in the chosen UI language before any learning data is saved.
- [ ] Given the user does not confirm 18+, then no learning data is stored and they see a polite explanation that DeutschAI is for adults.
- [ ] Given the user consents, then the consent version, timestamp and channel are recorded and visible later in the consent centre.

### US-ACC-04

> As a working professional, I want my progress, plan and subscription to sync between phone and laptop, so that I can study on whichever device I have

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-05

**Acceptance criteria**

- [ ] Given a learner completes a lesson on their phone while online, when they open the web app, then that lesson shows as complete within 60 s.
- [ ] Given progress was made offline on two devices, when both reconnect, then all completions from both devices are kept.
- [ ] Given a plan purchased on Android, when the learner signs in on web, then the paid features are available.

### US-ACC-05

> As a learner, I want to set my explanation language, target exam, daily goal and notification times, so that the app fits my life

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-04

**Acceptance criteria**

- [ ] Given a learner in settings, when they change the explanation language to Malayalam, then all explanation cards show Malayalam from the next screen onward.
- [ ] Given they change their daily goal or notification time, then the plan and reminders use the new values from the next day.
- [ ] Given they change the target exam or date, then the plan is regenerated and they are told what changed.

### US-ACC-06

> As a learner, I want to download my data and delete my account from inside the app, so that I stay in control of my information

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-07

**Acceptance criteria**

- [ ] Given a learner requests a data export, then they receive a downloadable file (machine-readable plus a readable summary) within 72 h and a notice when it is ready.
- [ ] Given a learner requests account deletion, then they see what will be deleted, must confirm, and can undo within 7 days.
- [ ] Given 30 days pass after a confirmed deletion, then the account and its learning data are removed from production stores, including AI review queues.
- [ ] Given an active store subscription, when deletion is requested, then the learner is told to cancel it in the store first and given the link.

### US-ACC-07

> As a learner, I want to switch voice-recording retention, model-improvement use and sponsor sharing on or off separately, so that I share only what I choose

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ACC-FR-06

**Acceptance criteria**

- [ ] Given the consent centre, then voice retention, model-improvement use, sponsor sharing and marketing each have a separate toggle with a one-sentence explanation.
- [ ] Given model-improvement use is off (the default), then none of the learner's recordings or texts appear in training exports.
- [ ] Given the learner turns off voice retention, then existing recordings are deleted within 24 h and new ones are deleted after feedback is produced.

### US-ACC-08

> As a curious beginner, I want to try one lesson before signing up, so that I can judge the product first

**Persona:** P1 Riya, curious beginner · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ACC-FR-10

**Acceptance criteria**

- [ ] Given a visitor without an account, when they choose "Try a lesson", then they can complete one starter lesson and the placement test.
- [ ] Given they then sign up, then the guest progress is attached to the new account.
- [ ] Negative: guest mode never unlocks AI voice, writing correction or mocks.

### US-ACC-09

> As an iPhone user, I want to sign in with Apple, so that I can keep my email private

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ACC-FR-11

**Acceptance criteria**

- [ ] Given an iOS user, when they choose Sign in with Apple (including "Hide my email"), then an account is created or opened without exposing their email.
- [ ] Given the same person later signs in on web, then they can reach the same account through the account-linking flow.

### US-ACC-10

> As a learner who prefers email, I want to sign up with email and password, so that I am not tied to a phone number

**Persona:** P2 Arjun, student · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ACC-FR-12

**Acceptance criteria**

- [ ] Given a user signing up with email, when they set a password, then passwords found in known breach lists are rejected with an explanation.
- [ ] Given they have not verified their email within 7 days, then they are reminded and paid purchases require verification.

---

## M02 — Onboarding, Goal Setting and Placement

### US-ONB-01

> As a spouse-visa applicant, I want to choose my route and see which German level and exams it needs, with links to the official source, so that I prepare for the right certificate

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-01, ONB-FR-02

**Acceptance criteria**

- [ ] Given the route picker, when the learner chooses "Spouse/family reunification", then they see A1, the accepted exams (Goethe, telc, ÖSD A1), the exemption question about the sponsor's permit, an official source link and a last-verified date.
- [ ] Given they answer that the sponsor holds an EU Blue Card, then they are told A1 is not required for the visa and are offered a general A1 goal instead.
- [ ] Given any route card, then a disclaimer states that authorities decide and that DeutschAI gives guidance, not legal advice.

### US-ONB-02

> As an exam candidate, I want to enter my exam date (or say I haven't booked yet), so that my plan works backwards from it

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-03

**Acceptance criteria**

- [ ] Given the exam step, when the learner enters a date, then the plan works back from that date.
- [ ] Given they choose "Not booked yet", then they get a target month suggestion and a reminder to add the date later.
- [ ] Given a re-sit learner, when they select only the failed modules, then later plans include only those modules.

### US-ONB-03

> As a learner with some German, I want a short adaptive placement test, so that I don't repeat what I already know

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-04

**Acceptance criteria**

- [ ] Given a learner with some German, when they take the placement test, then it ends within 15 minutes for 90% of learners.
- [ ] Given the test is complete, then they see an estimated CEFR level per skill and a recommended starting lesson.
- [ ] Given a dropped connection mid-test, when they reconnect within 24 h, then the test resumes where it stopped.

### US-ONB-04

> As a complete beginner, I want to skip the placement test and start at A1, so that I don't face a test I can't do

**Persona:** P1 Riya, curious beginner · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-05

**Acceptance criteria**

- [ ] Given the placement screen, when a learner taps "I'm a complete beginner", then they start A1 Unit 1 without any test.
- [ ] Given they later want a test, then the placement test remains available from the plan screen.

### US-ONB-05

> As a nurse working shifts, I want a personalised weekly study plan with daily minutes to my exam date, so that I know what to do each day

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-06

**Acceptance criteria**

- [ ] Given a start level, target, exam date and daily minutes, when the plan is generated, then each week lists lessons, grammar, vocabulary, speaking, writing and (when relevant) mocks.
- [ ] Given the learner misses days, when the week ends, then the next week rebalances and says what moved.
- [ ] Given a learner on night shifts, when they set study days, then the plan uses only those days.

### US-ONB-06

> As an exam candidate with a tight date, I want to be told honestly if my date is unrealistic and given options, so that I don't waste an exam fee

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ONB-FR-07

**Acceptance criteria**

- [ ] Given the hours needed exceed the hours available before the exam by more than 20%, then the learner sees the gap in hours and options (more minutes a day, later date, fewer modules, human checkpoints).
- [ ] Given the warning, then the learner can still continue with their original date.
- [ ] Negative: the warning never says the learner "will fail".

### US-ONB-07

> As a learner, I want to record a short speaking sample in the placement test, so that my speaking level is part of my starting point

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ONB-FR-08

**Acceptance criteria**

- [ ] Given the optional speaking step, when the learner records 60 s, then they get an indicative speaking band labelled "practice estimate".
- [ ] Given microphone permission is denied, then the step is skipped without blocking onboarding.

### US-ONB-08

> As a returning learner, I want to retake the placement test after a break, so that my plan reflects my current level

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ONB-FR-09

**Acceptance criteria**

- [ ] Given 30 days since the last placement, when the learner chooses retake, then a new test runs and the plan updates to the new level.
- [ ] Given fewer than 30 days, then retake is offered only through support.

---

## M03 — Structured German Courses (CEFR A1–C1)

### US-CRS-01

> As a beginner, I want to follow a structured A1 course of units and lessons in a clear order, so that I always know what to study next

**Persona:** P1 Riya, curious beginner · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-01, CRS-FR-02

**Acceptance criteria**

- [ ] Given an A1 learner, when they open the course, then they see units in order with the next recommended lesson highlighted.
- [ ] Given a lesson is complete, then the next lesson is suggested immediately.
- [ ] Given the curriculum, then A1, A2 and B1 each contain the signed-off number of units and lessons.

### US-CRS-02

> As a learner, I want each lesson to state what I'll be able to do afterwards and to practise reading, listening, speaking and writing, so that I build all four exam skills

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-01, CRS-FR-03

**Acceptance criteria**

- [ ] Given any lesson, when it opens, then it shows a can-do goal in the learner's explanation language.
- [ ] Given the lesson activities, then across each unit there is at least one reading, listening, speaking and writing activity.

### US-CRS-03

> As a Malayalam-speaking nurse, I want to switch explanations to Malayalam (or Hindi or English), so that I understand grammar the first time

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-04

**Acceptance criteria**

- [ ] Given an explanation card, when the learner taps the language toggle, then the explanation switches between English, Hindi and Malayalam without leaving the lesson.
- [ ] Given the switch, then German examples stay in German.
- [ ] Negative: no explanation card is published with a missing translation in an MVP language.

### US-CRS-04

> As a learner, I want a unit test that confirms my progress, and the option to test out of units I already know, so that I don't waste time

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-05

**Acceptance criteria**

- [ ] Given a unit test, when the learner scores at or above the pass mark (default 70%), then the unit is marked complete.
- [ ] Given a learner takes the test before starting the unit and scores ≥ 85%, then the unit is marked complete ("tested out").
- [ ] Given they fail, then they see which topics to review and can retake after reviewing.

### US-CRS-05

> As a learner with patchy mobile data, I want to download units and study offline, so that I can learn on the bus or during breaks

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-08

**Acceptance criteria**

- [ ] Given an online learner, when they tap download on a unit, then storage size is shown and the unit becomes available offline.
- [ ] Given airplane mode, when they open the downloaded unit, then all non-AI activities work.
- [ ] Given they reconnect, then offline progress syncs within 60 s.

### US-CRS-06

> As a learner, I want my past mistakes to come back automatically as review items inside lessons, so that I fix weak points without planning it myself

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-06

**Acceptance criteria**

- [ ] Given a learner with open error items, when they start a new lesson, then up to 20% of its items are review items from those errors.
- [ ] Given a review item is answered correctly twice on different days, then it leaves the open-error list.

### US-CRS-07

> As a learner switching devices, I want to resume exactly where I stopped, so that I never redo or lose work

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CRS-FR-09

**Acceptance criteria**

- [ ] Given a learner stops mid-lesson on one device, when they open another device, then the lesson resumes at the same activity.
- [ ] Negative: no completed activity is shown as incomplete after switching devices.

### US-CRS-08

> As a nurse, I want lesson examples set in hospital and care situations where it makes sense, so that what I learn is useful in my future job

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** CRS-FR-10

**Acceptance criteria**

- [ ] Given a learner on the nursing route, when they open an A2–B1 lesson with a nursing variant, then examples use care settings.
- [ ] Given a learner on another route, then they see the default examples.

### US-CRS-09

> As a nurse past B1, I want a B2 course with a care-German (Pflege) track, so that I can reach the B2 level my visa and licence require

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** CRS-FR-12

**Acceptance criteria**

- [ ] Given a learner who finished B1, when they open the course, then B2.1 and B2.2 are available, with a Pflege track for nursing-route learners.
- [ ] Given the B2 Pflege track, then lessons cover care communication (patient conversations, handovers, documentation) mapped to the telc B1-B2 Pflege blueprint.

### US-CRS-10

> As a student heading to a German-taught degree, I want a C1 course, so that I can meet university entry requirements

**Persona:** P2 Arjun, student · **Priority:** P3 · **Release:** R3+ · **Traces to:** CRS-FR-13

**Acceptance criteria**

- [ ] Given a B2-complete learner, when they open the course, then a C1 course with academic and professional registers is available.

---

## M04 — Grammar Academy

### US-GRM-01

> As a learner, I want to browse grammar topics by CEFR level and by how often they matter in my exam, so that I study what counts first

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-01

**Acceptance criteria**

- [ ] Given the Grammar Academy, when a learner filters by level, then they see that level's topics.
- [ ] Given a target exam, then topics are tagged by exam relevance and sortable "most important first".

### US-GRM-02

> As a Hindi-speaking learner, I want each topic explained in Hindi with German examples and audio, so that I understand the rule and hear it used

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-02

**Acceptance criteria**

- [ ] Given a topic, when a Hindi-explanation learner opens it, then the explanation is in Hindi with at least 8 German examples that each have audio.
- [ ] Given the topic, then a "common mistakes" section and links to related topics are shown.

### US-GRM-03

> As a learner, I want interactive drills with instant feedback on each grammar topic, so that the rule becomes automatic

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-03

**Acceptance criteria**

- [ ] Given a drill, when the learner answers, then right/wrong feedback with a one-line reason appears in ≤ 300 ms.
- [ ] Given a wrong answer, then the correct form is shown and the item returns later in the set.

### US-GRM-04

> As a learner who keeps getting adjective endings wrong, I want the app to tell me when the real cause is the noun's gender or the case, so that I fix the root problem

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-04, GRM-FR-05

**Acceptance criteria**

- [ ] Given a learner writes "den Lampe", when the error is analysed, then it is classified as a gender root cause (Lampe is feminine) and the explanation says so.
- [ ] Given a gender root cause, then the noun with article and plural is added to vocabulary review.
- [ ] Given classifier confidence below threshold, then the error is shown without a root-cause label.

### US-GRM-05

> As a learner, I want quick-reference tables for articles, declensions and conjugations that work offline, so that I can check a form in seconds

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-06

**Acceptance criteria**

- [ ] Given the reference section, when the learner searches "Dativ" or opens adjective endings, then the table opens in ≤ 1 s, also offline.
- [ ] Given a verb in the top 100, when searched, then its present, Perfekt and Präteritum forms are shown.

### US-GRM-06

> As a learner, I want a personalised practice set built from my weakest grammar topics, so that I spend time where I lose marks

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-08

**Acceptance criteria**

- [ ] Given a learner with error data, when they choose "Practise my weak spots", then a 10-minute set weighted towards their three weakest topics starts.
- [ ] Given a new learner without error data, then the option suggests a topic diagnostic instead.

### US-GRM-07

> As a learner, I want to see my mastery level for each grammar topic, so that I know when a topic is done

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GRM-FR-07

**Acceptance criteria**

- [ ] Given topic drills and re-tests, then each topic shows one of: not started, learning, practising, mastered.
- [ ] Given a mastered topic, then re-tests are scheduled after 7, 21 and 60 days, and failing one moves the topic back to practising.

### US-GRM-08

> As a learner, I want to ask the AI tutor a follow-up question about the rule I'm studying, so that I can clear up a doubt immediately

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** GRM-FR-09

**Acceptance criteria**

- [ ] Given a learner in a topic or drill, when they tap "Ask the tutor about this", then the tutor opens with the topic and current item as context.

---

## M05 — Vocabulary Builder

### US-VOC-01

> As a learner, I want to learn the words my level and exam need, each with its article, plural, audio and an example sentence, so that I learn words the way I must use them

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-01, VOC-FR-02

**Acceptance criteria**

- [ ] Given a noun card, then it shows the article, plural, translation in the explanation language, audio and at least one example sentence with audio.
- [ ] Given a verb card, then it shows the Perfekt auxiliary and participle, and marks separable prefixes.
- [ ] Given the learner's level, then new words come from that level's list first.

### US-VOC-02

> As a busy learner, I want a short daily review that brings back words just before I'd forget them, so that I keep what I've learned

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-03

**Acceptance criteria**

- [ ] Given due words, when the learner opens the daily review, then the session length fits their daily goal.
- [ ] Given a typed recall answer with "ue" for "ü", then it is accepted with a hint about the umlaut.
- [ ] Given a correct answer, then the next review is scheduled later; given a wrong answer, it comes back sooner.

### US-VOC-03

> As a learner who confuses der, die and das, I want a fast gender drill, so that articles become automatic

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-04

**Acceptance criteria**

- [ ] Given due nouns, when the learner starts the gender drill, then they choose der, die or das under a short timer.
- [ ] Given a noun with a gender rule (for example -ung), then the feedback shows the rule; given an exception, it is flagged as one.

### US-VOC-04

> As a learner, I want to save words I meet in lessons, listening or the tutor into my own deck, so that I can review them later

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-05

**Acceptance criteria**

- [ ] Given German text in a lesson, transcript, tutor chat or writing feedback, when the learner taps a word, then a card with the lemma appears with a save option.
- [ ] Given an inflected form ("Häusern"), then the saved card uses the lemma ("das Haus, die Häuser") after learner confirmation.

### US-VOC-05

> As an exam candidate, I want topic decks for my exam's themes, such as family, housing, work and health, so that I'm ready for any topic

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-06

**Acceptance criteria**

- [ ] Given the target exam, when the learner opens topic decks, then decks for that exam's themes are listed with progress.

### US-VOC-06

> As a commuter, I want to review vocabulary offline, so that I can use idle time without data

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** VOC-FR-07

**Acceptance criteria**

- [ ] Given airplane mode, when the learner runs a review session, then it works and results sync on reconnect without duplicates.

### US-VOC-07

> As a nurse, I want a care and hospital vocabulary deck, so that I learn the words I'll use with patients and colleagues

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** VOC-FR-08

**Acceptance criteria**

- [ ] Given a nursing-route learner at B1 or above, when they open decks, then the care vocabulary deck is offered, covering body, symptoms, care actions, hospital roles and documentation phrases.

### US-VOC-08

> As a learner, I want to recall words by saying them aloud, so that I train speaking recall, not just recognition

**Persona:** P3 Kavya, professional · **Priority:** P2 · **Release:** R2 · **Traces to:** VOC-FR-10

**Acceptance criteria**

- [ ] Given spoken recall mode, when the learner says the German word, then it is marked correct if recognised with high confidence.
- [ ] Given low recognition confidence, then the learner is asked to repeat or type instead, and is not marked wrong.

---

## M06 — AI German Tutor

### US-TUT-01

> As a learner, I want to ask the tutor grammar and usage questions in my own language and get an answer pitched at my level, so that my doubts are cleared immediately

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-01, TUT-FR-03

**Acceptance criteria**

- [ ] Given a learner asks in Hindi why "weil" moves the verb, then the answer is in Hindi, uses German examples at their level, and links the Grammar Academy topic.
- [ ] Given a question beyond their level, then the tutor simplifies or flags that the topic belongs to a higher level.

### US-TUT-02

> As a learner, I want to role-play everyday and exam-style situations by text at my level, so that I practise real conversations without fear

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-02, TUT-FR-03

**Acceptance criteria**

- [ ] Given the scenario library, when an A2 learner picks "Booking a doctor's appointment", then the tutor plays the receptionist using A2-level German.
- [ ] Given the scenario goals are met, then the tutor ends the role-play and summarises what went well.
- [ ] Given the learner writes "simpler please", then the tutor's next turns use simpler language.

### US-TUT-03

> As a learner stuck on an exercise, I want hints that lead me to the answer before the tutor reveals it, so that I actually learn

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-04

**Acceptance criteria**

- [ ] Given a learner asks for the answer to a graded exercise, then the tutor gives a first hint, and up to three hints before revealing.
- [ ] Given an exam-practice writing task, when the learner asks the tutor to write it, then the tutor declines and offers to help plan or check it.

### US-TUT-04

> As a learner, I want the tutor to know my level and my weak points, so that its practice targets what I need

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-06

**Acceptance criteria**

- [ ] Given a learner whose top error category is the dative, when they start a role-play, then the tutor creates chances to use the dative and comments on it.
- [ ] Negative: the tutor does not reference personal data beyond level, route, current lesson and error categories.

### US-TUT-05

> As a learner on a paid plan, I want to talk to the tutor by voice within my monthly allowance and always see how many minutes remain, so that there are no surprises

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-07, TUT-FR-10

**Acceptance criteria**

- [ ] Given a paid learner, when they switch to voice, then remaining minutes are visible during the session.
- [ ] Given 80% and 100% of the allowance are reached, then they get warnings, and at 100% voice stops with a top-up offer while text continues.
- [ ] Given a free learner, then voice is not available and the daily text limit is shown.

### US-TUT-06

> As a learner, I want to always know I am talking to an AI and to report an answer that looks wrong, so that I can trust what I learn

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-08, TUT-FR-09

**Acceptance criteria**

- [ ] Given the first tutor use, then a disclosure explains that the tutor is an AI that can make mistakes.
- [ ] Given any tutor message, when the learner taps "This looks wrong", then the report is sent to the review queue with context and the learner gets a confirmation.
- [ ] Given a request for visa or medical advice, then the tutor points to official sources instead of advising.

### US-TUT-07

> As a learner in a role-play, I want to choose between corrections as I go and a summary at the end, so that I can keep my flow or learn immediately

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** TUT-FR-05

**Acceptance criteria**

- [ ] Given inline mode, then each learner turn gets a minimal correction with a short explanation.
- [ ] Given summary mode, then no corrections appear during the role-play and the top 3–5 issues appear at the end.
- [ ] Negative: correct learner sentences are not rewritten.

### US-TUT-08

> As a nurse, I want care scenarios such as admitting a patient, a shift handover or explaining medication times, so that I practise the German my job needs

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** TUT-FR-11

**Acceptance criteria**

- [ ] Given a nursing-route learner, when they open scenarios, then at least 15 care scenarios are available (for example admission, handover, medication times).

### US-TUT-09

> As a learner, I want to save corrections and new words from a tutor chat into my review, so that nothing I learned is lost

**Persona:** P6 Sana, exam candidate · **Priority:** P1 · **Release:** R1.1 · **Traces to:** TUT-FR-12

**Acceptance criteria**

- [ ] Given a correction or new word in a chat, when the learner taps save, then it is added to error review or the vocabulary deck.

### US-TUT-10

> As a professional, I want to practise a German job interview, so that I can perform in employer interviews

**Persona:** P3 Kavya, professional · **Priority:** P2 · **Release:** R2 · **Traces to:** TUT-FR-13

**Acceptance criteria**

- [ ] Given the interview pack, when a B1+ learner starts "Job interview: software tester", then the tutor runs a structured interview and gives feedback on answers and register.

---

## M07 — Speaking and Pronunciation

### US-SPK-01

> As an exam candidate, I want to practise each part of my exam's speaking test with an AI examiner and partner in the real format and timing, so that the real exam feels familiar

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-01, SPK-FR-02

**Acceptance criteria**

- [ ] Given the Goethe B1 blueprint, when the learner starts "Plan something together", then the AI plays the partner with the blueprint's timing.
- [ ] Given mock mode, then re-recording is not allowed; given practice mode, then re-recording is allowed.

### US-SPK-02

> As a learner, I want to see a transcript of what I said with feedback on task completion, grammar, vocabulary and fluency, so that I know exactly what to improve

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-03, SPK-FR-05

**Acceptance criteria**

- [ ] Given a finished answer, then the learner sees a transcript, task-completion marks for each required point, grammar corrections linked to topics, vocabulary notes, fluency metrics and a practice band.
- [ ] Given any band, then it carries the "practice estimate" label.

### US-SPK-03

> As an Indian learner, I want the app to ask me to repeat when it isn't sure what it heard, rather than marking me wrong, so that my accent isn't punished

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-04

**Acceptance criteria**

- [ ] Given recognition confidence below threshold, then the learner is asked to repeat or confirm the transcript before feedback.
- [ ] Negative: words recognised with low confidence are never listed as learner errors.

### US-SPK-04

> As a learner, I want repeat-after-me shadowing exercises with feedback on which words were hard to understand, so that my pronunciation becomes clearer

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-06

**Acceptance criteria**

- [ ] Given a shadowing item, when the learner repeats the model sentence, then words the recogniser could not match are highlighted and both recordings can be replayed.

### US-SPK-05

> As a learner, I want short speaking responses inside lessons, so that I speak every day, not only in mock exams

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-07

**Acceptance criteria**

- [ ] Given a lesson with a speaking activity, when the learner records, then they get lighter feedback (key error, one tip) within 8 s.

### US-SPK-06

> As a learner, I want to replay my recording next to a model answer, so that I can hear the difference myself

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SPK-FR-08

**Acceptance criteria**

- [ ] Given a completed answer, then the learner can play their recording and the model answer one after the other, and download their own recording.

### US-SPK-07

> As a learner, I want to see how my fluency (speech rate, pauses) changes over weeks, so that I can see progress

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** SPK-FR-10

**Acceptance criteria**

- [ ] Given at least 3 weeks of speaking activity, then a chart shows words per minute and long pauses per week.

### US-SPK-08

> As a learner, I want detailed feedback on difficult German sounds such as ü, ö, ch and r, so that I can fix specific pronunciation problems

**Persona:** P3 Kavya, professional · **Priority:** P2 · **Release:** R2 · **Traces to:** SPK-FR-12

**Acceptance criteria**

- [ ] Given phoneme-level scoring has passed the fairness audit, when a learner records, then they get feedback on specific sounds (for example ü vs u, ich-Laut).
- [ ] Given the audit fails for an L1 group, then phoneme scores are not shown to that group.

---

## M08 — Listening Comprehension

### US-LST-01

> As a learner, I want graded audio at my level with comprehension questions, so that I build listening step by step

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** LST-FR-01, LST-FR-02

**Acceptance criteria**

- [ ] Given an A2 learner, when they open listening, then items are filtered to A2 by default with topic and speed shown.
- [ ] Given they answer the questions, then they see the score and the correct answers with explanations.

### US-LST-02

> As a learner, I want to slow the audio down and replay single sentences, so that I can catch what I missed

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** LST-FR-03

**Acceptance criteria**

- [ ] Given practice mode, then the learner can play at 0.75× or 1.0× without pitch change, replay a sentence and jump back 5 s.
- [ ] Given exam mode, then these controls are hidden.

### US-LST-03

> As a learner, I want to reveal the transcript after listening and tap any word to see its meaning or save it, so that I learn from what I couldn't understand

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** LST-FR-04

**Acceptance criteria**

- [ ] Given the first attempt is submitted, then the transcript can be revealed.
- [ ] Given a tapped word in the transcript, then its card opens with a save option.

### US-LST-04

> As an exam candidate, I want exam-format listening practice that follows the exam's play rules, so that I'm used to the real conditions

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** LST-FR-05

**Acceptance criteria**

- [ ] Given a Goethe B1 Hören task in exam mode, then the audio plays the number of times the blueprint allows, with the reading time and pauses the blueprint defines.

### US-LST-05

> As a learner, I want dictation exercises, so that I train precise listening and spelling together

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** LST-FR-06

**Acceptance criteria**

- [ ] Given a dictation, when the learner types a sentence, then character-level differences are highlighted and umlaut/ß variants are marked per the documented rules.

### US-LST-06

> As a learner, I want to hear Austrian, Swiss and different German speakers, so that I'm not thrown by unfamiliar voices

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** LST-FR-07

**Acceptance criteria**

- [ ] Given A2–B1 listening, then at least 30% of items feature Austrian, Swiss or regional German speakers, each labelled with the variety.

### US-LST-07

> As a B1 learner stuck at slow audio, I want a speed ladder that moves me towards native speed, so that I can follow real conversations

**Persona:** P6 Sana, exam candidate · **Priority:** P1 · **Release:** R1.1 · **Traces to:** LST-FR-08

**Acceptance criteria**

- [ ] Given the speed ladder, when the learner passes the comprehension check at one speed, then the next step increases speed up to 1.25×.

### US-LST-08

> As an advanced learner, I want graded authentic content such as news and podcasts, so that I practise with real-world German

**Persona:** P3 Kavya, professional · **Priority:** P2 · **Release:** R2 · **Traces to:** LST-FR-09

**Acceptance criteria**

- [ ] Given licensed authentic content, when a B1+ learner opens it, then it has a level estimate, transcript and comprehension questions.

---

## M09 — Writing Correction

### US-WRT-01

> As an exam candidate, I want to write the exact task types of my exam (for example an A1 form and short message, or a B1 email and forum post) with a timer, so that I practise under exam conditions

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-01

**Acceptance criteria**

- [ ] Given the Goethe B1 Schreiben blueprint, when the learner starts task 1 in exam mode, then the timer, required points and word guidance match the blueprint.
- [ ] Given exam mode, then no correction is shown until submission.

### US-WRT-02

> As a learner, I want my mistakes highlighted with the smallest possible correction and an explanation in my language, so that I understand each error without my text being rewritten

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-02, WRT-FR-03

**Acceptance criteria**

- [ ] Given a submitted text, then each error is highlighted with the smallest correction and an explanation in the learner's language.
- [ ] Given an edit, when tapped, then its category (for example "case: dative after mit") and a link to the topic are shown.
- [ ] Negative: correct sentences are not rewritten; optional style suggestions are marked "optional".

### US-WRT-03

> As an exam candidate, I want a practice score for each exam criterion (task completion, coherence, vocabulary, grammar), so that I know where I'm losing marks

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-04, WRT-FR-05

**Acceptance criteria**

- [ ] Given an exam task submission, then a practice score per rubric criterion, one strength and up to three priority fixes are shown, labelled "practice estimate".
- [ ] Given the prompt's required points, then each is marked addressed, partly or missing.

### US-WRT-04

> As a learner, I want to rewrite and resubmit my text and see what improved, so that I learn by fixing my own work

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-06

**Acceptance criteria**

- [ ] Given a corrected text, when the learner rewrites and resubmits within 24 h, then a diff and the score change are shown and the allowance is charged once.

### US-WRT-05

> As a learner, I want to get corrections on any German text I write, within my plan's allowance, so that I can practise beyond exam tasks

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-07

**Acceptance criteria**

- [ ] Given free-writing mode, when the learner submits up to 250 words, then it is corrected and counted against the plan's allowance.
- [ ] Given the allowance is used up, then the learner sees the reset date and top-up options.

### US-WRT-06

> As a learner, I want to see a model answer at my level after I submit, so that I can compare my approach

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** WRT-FR-08

**Acceptance criteria**

- [ ] Given an exam task submission, then a teacher-approved model answer at the learner's level can be opened.
- [ ] Negative: the model answer is not shown before submission in exam mode.

### US-WRT-07

> As an exam candidate, I want a certified examiner to review one of my texts, so that I get a trusted human judgement before the exam

**Persona:** P6 Sana, exam candidate · **Priority:** P1 · **Release:** R1.1 · **Traces to:** WRT-FR-10

**Acceptance criteria**

- [ ] Given a purchased examiner review, when the learner submits a text, then an examiner's rubric scores and comments appear within 48 h.

### US-WRT-08

> As a learner preparing for a paper-based exam, I want to photograph my handwritten text for correction, so that I practise the way I'll be tested

**Persona:** P6 Sana, exam candidate · **Priority:** P2 · **Release:** R2 · **Traces to:** WRT-FR-11

**Acceptance criteria**

- [ ] Given a photo of a handwritten text, then the recognised text is shown for the learner to confirm or fix before correction.

---

## M10 — Exam Preparation (Goethe, telc, ÖSD, TestDaF)

### US-EXM-01

> As an exam candidate, I want to choose my exact exam and see its structure, timing and pass rules, so that I know what I'm preparing for

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-01, EXM-FR-02, EXM-FR-12

**Acceptance criteria**

- [ ] Given the exam selector, then Goethe A1, Goethe B1, telc A1 and telc B1 are available at MVP.
- [ ] Given an exam is selected, then its modules, timings, task types and pass rules are shown with a link to the certifier's official page.
- [ ] Given any exam screen, then the non-affiliation statement is visible.

### US-EXM-02

> As an exam candidate, I want to sit a full timed mock exam in the real format, so that I can rehearse exam day

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-03, EXM-FR-04

**Acceptance criteria**

- [ ] Given a full mock, when started, then every section follows the blueprint's timing, navigation and play rules.
- [ ] Given the mock is finished, then reading and listening are auto-scored, writing and speaking get AI practice scores, and the report shows pass/fail per module against the exam's pass rule, labelled "practice estimate".
- [ ] Given the app crashes mid-mock, when the learner reopens it, then the mock resumes with the correct remaining time.
- [ ] Negative: no full mock repeats an item the learner saw in an earlier full mock.

### US-EXM-03

> As an exam candidate, I want to practise single modules and task types, so that I can work on my weakest part

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-05

**Acceptance criteria**

- [ ] Given practice mode, when the learner picks a module or task type, then they get items with hints and explanations and an optional timer.

### US-EXM-04

> As an exam candidate, I want a readiness picture for each exam module, with what's holding me back, so that I know whether I'm ready to sit the exam

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-06, EXM-FR-11

**Acceptance criteria**

- [ ] Given practice data, then each exam module shows a practice score, trend, top 3 gaps with practice links, and a status.
- [ ] Given the module has fewer than 200 verified matched results or ρ < 0.7, then all readiness wording uses "practice estimate".
- [ ] Given calibration thresholds are met, then the status becomes a "readiness estimate" with a confidence band; given ρ later drops below 0.6, then it reverts automatically.

### US-EXM-05

> As an exam candidate in my final four weeks, I want my plan to switch to an exam sprint with mocks and targeted practice, so that I peak on exam day

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-07

**Acceptance criteria**

- [ ] Given an exam date 28 days away, then the plan switches to sprint mode with weekly mocks and weakest-module focus.
- [ ] Given the last 48 hours, then the plan becomes light review only.

### US-EXM-06

> As an exam candidate, I want to book a mock oral exam with a certified human examiner, so that I get a trusted judgement before the real exam

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-08

**Acceptance criteria**

- [ ] Given a learner with a checkpoint purchase, when they request a mock oral, then operations confirm a slot and send the video-call details.
- [ ] Given the session is done, then the examiner's rubric scores and comments appear in the learner's exam view.
- [ ] Given a no-show by the examiner, then the learner gets a free reschedule or refund.

### US-EXM-07

> As a learner who has taken the real exam, I want to report my result, so that DeutschAI's readiness estimates get more accurate for everyone

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-09

**Acceptance criteria**

- [ ] Given the exam date has passed, then the learner is asked (opt-in) to report results per module.
- [ ] Given they report and attach a result photo, then support can mark it verified; only verified results feed calibration.
- [ ] Given they decline, then they are not asked again for that exam.

### US-EXM-08

> As a learner who failed one module, I want a re-sit mode that focuses only on that module, so that I pass it next time without redoing everything

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** EXM-FR-10

**Acceptance criteria**

- [ ] Given re-sit mode for the Goethe B1 Sprechen module, then plan, mocks and readiness cover only Sprechen.

### US-EXM-09

> As an exam candidate, I want an exam-day guide with rules, what to bring and official links, so that nothing surprises me

**Persona:** P6 Sana, exam candidate · **Priority:** P1 · **Release:** R1.1 · **Traces to:** EXM-FR-13

**Acceptance criteria**

- [ ] Given an exam within 14 days, then the exam-day guide (format reminders, permitted items, official links) is shown on the exam screen.

### US-EXM-10

> As a learner targeting A2, I want Goethe A2 preparation, so that I can certify my progress or meet an A2 requirement

**Persona:** P1 Riya, curious beginner · **Priority:** P1 · **Release:** R1.1 · **Traces to:** EXM-FR-15

**Acceptance criteria**

- [ ] Given R1.1, when a learner selects Goethe A2, then a blueprint and at least 4 original mocks are available.

### US-EXM-11

> As a nurse, I want telc Deutsch B1-B2 Pflege and Goethe B2 preparation, so that I can meet the B2 requirement for my visa and licence

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** EXM-FR-16

**Acceptance criteria**

- [ ] Given R1.1, when a nursing-route learner selects telc Deutsch B1-B2 Pflege or Goethe B2, then blueprints and at least 4 original mocks each are available.
- [ ] Given the Pflege exam, then speaking and writing tasks use care scenarios matching the blueprint.

### US-EXM-12

> As a student, I want TestDaF and Goethe C1 preparation, so that I can meet university entry requirements

**Persona:** P2 Arjun, student · **Priority:** P3 · **Release:** R3+ · **Traces to:** EXM-FR-17

**Acceptance criteria**

- [ ] Given R3, when a student selects TestDaF, then the digital format is simulated with its section structure and TDN-style practice reporting.

---

## M11 — Learning Analytics

### US-ANL-01

> As a learner, I want to see my level and progress in reading, listening, writing and speaking, so that I know which skill needs work

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-01

**Acceptance criteria**

- [ ] Given the progress view, then the learner sees an estimated level per skill, course completion per level, grammar mastery and vocabulary counts.

### US-ANL-02

> As a learner, I want to see my most frequent mistake types (for example gender, dative, verb position), so that I know what to fix

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-03

**Acceptance criteria**

- [ ] Given at least 20 error events, then the top 5 error categories with trend arrows and "practise this" links are shown.

### US-ANL-03

> As a learner, I want to see my study time and whether I'm on track with my plan, so that I can adjust before it's too late

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-04

**Acceptance criteria**

- [ ] Given an exam plan, then the learner sees study time this week vs plan and an on-track / behind status with the hours gap.

### US-ANL-04

> As a learner, I want a short weekly summary of progress and next steps, so that I stay on course without checking every day

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-05

**Acceptance criteria**

- [ ] Given a week ends, then the learner gets an in-app card and a push (respecting quiet hours) with wins, gaps and next week's focus.
- [ ] Given email opt-in, then the same summary is emailed.

### US-ANL-05

> As an exam candidate, I want to see how my exam-module practice scores have changed over time, so that I can see whether my preparation is working

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-02

**Acceptance criteria**

- [ ] Given mocks and practice over time, then a chart shows each module's practice score by week with the correct estimate label.

### US-ANL-06

> As a product manager, I want dashboards for activation, retention, conversion, feature use and AI quality, so that the team can judge the launch against its KPIs

**Persona:** I5 Administrator / product · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** ANL-FR-06, ANL-FR-07

**Acceptance criteria**

- [ ] Given production data, then dashboards show the activation funnel, D1/D7/D30 cohorts, conversion, refunds, AI cost per user, AI-quality metrics and calibration.
- [ ] Negative: no dashboard exposes free text, audio or contact details.

### US-ANL-07

> As an exam candidate, I want an estimated date when I'll be practice-ready, so that I can decide when to book my exam

**Persona:** P6 Sana, exam candidate · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ANL-FR-09

**Acceptance criteria**

- [ ] Given back-tested error is within ±3 weeks, then a predicted practice-ready date range is shown per module; otherwise it is hidden.

### US-ANL-08

> As a learner, I want to download or share a progress report, so that I can show my recruiter or family how I'm doing

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** ANL-FR-10

**Acceptance criteria**

- [ ] Given the learner creates a shareable report, then they choose the contents, get a PDF or link, and can revoke the link at any time.

---

## M12 — Gamification and Motivation

### US-GAM-01

> As a learner, I want a daily goal and a streak, with a few free streak freezes for shift days, so that I build a habit without being punished for a busy day

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GAM-FR-01, GAM-FR-02

**Acceptance criteria**

- [ ] Given a daily goal, then only active learning time counts towards it.
- [ ] Given a missed day with a freeze available, then the streak is kept and one of the 2 monthly freezes is used.
- [ ] Negative: freezes cannot be bought, and a lost streak shows neutral wording and a restart option.

### US-GAM-02

> As an exam candidate, I want a countdown to my exam on my home screen with today's tasks, so that I feel the deadline and know what to do

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GAM-FR-03

**Acceptance criteria**

- [ ] Given an exam date, then the home screen shows days left, today's tasks and the readiness status.

### US-GAM-03

> As a learner, I want XP and milestones that reflect real learning (lessons, mocks, corrections fixed), so that my effort feels recognised

**Persona:** P1 Riya, curious beginner · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GAM-FR-04, GAM-FR-05

**Acceptance criteria**

- [ ] Given learning actions, then XP is awarded with higher weight for speaking, writing, rewrites and mocks.
- [ ] Given repeated easy items beyond the daily cap, then no further XP is awarded.
- [ ] Given a milestone (for example the first full mock), then a badge is unlocked.

### US-GAM-04

> As a learner, I want reminders at the times I choose, and an easy way to reduce or stop them, so that reminders help rather than annoy

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** GAM-FR-06

**Acceptance criteria**

- [ ] Given default settings, then at most one learning reminder a day is sent, never between 22:00 and 07:00 local time.
- [ ] Given the learner taps "fewer reminders", then the frequency halves immediately.

### US-GAM-05

> As a learner, I want weekly quests (for example two speaking tasks and one mock section), so that I get variety and a short-term target

**Persona:** P1 Riya, curious beginner · **Priority:** P1 · **Release:** R1.1 · **Traces to:** GAM-FR-07

**Acceptance criteria**

- [ ] Given a new week, then quests are generated from the learner's plan and weak areas and shown with progress.

### US-GAM-06

> As a competitive learner, I want to opt into weekly leagues with learners at my level, so that friendly competition keeps me going

**Persona:** P1 Riya, curious beginner · **Priority:** P1 · **Release:** R1.1 · **Traces to:** GAM-FR-08

**Acceptance criteria**

- [ ] Given a learner opts into leagues, then they join a group at a similar level and activity, shown by display name only, and can leave at any time.

### US-GAM-07

> As a nurse in a recruiter cohort, I want group challenges with my batch, so that we motivate each other

**Persona:** P4 Anju, nurse · **Priority:** P2 · **Release:** R2 · **Traces to:** GAM-FR-09

**Acceptance criteria**

- [ ] Given a sponsor cohort with challenges enabled, then cohort members see a shared goal and progress, with moderation controls for the cohort manager.

---

## M13 — Subscription and Billing Management

### US-SUB-01

> As a free learner, I want to see exactly what the free tier includes and what paid plans add, so that I can decide without feeling tricked

**Persona:** P1 Riya, curious beginner · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-02, SUB-FR-13

**Acceptance criteria**

- [ ] Given a free learner opens the plans screen, then a comparison shows free vs paid features, limits, prices, renewal terms and how to cancel.

### US-SUB-02

> As a learner, I want to buy a monthly or annual plan in rupees using UPI or a card, so that I can pay the way I normally do

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-03, SUB-FR-04

**Acceptance criteria**

- [ ] Given web checkout, when the learner pays by UPI, card or net banking, then the plan activates within 60 s and a confirmation is shown.
- [ ] Given Android, when they buy in-app, then Google Play Billing (or permitted user-choice billing) is used and the plan activates.
- [ ] Given prices, then they are shown in INR inclusive of GST.

### US-SUB-03

> As an exam candidate, I want to buy a one-time Level Pass that does not auto-renew, so that I pay once for my exam goal

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-03

**Acceptance criteria**

- [ ] Given a Level Pass purchase, then access runs for the stated period and it never auto-renews.
- [ ] Given 14 days before expiry, then the learner is told the end date and their options.

### US-SUB-04

> As a subscriber, I want a reminder before every renewal and to cancel in two taps, so that I'm never charged by surprise

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-08, SUB-FR-09

**Acceptance criteria**

- [ ] Given an annual plan, then a reminder arrives 7 days before renewal (3 days for monthly) by in-app message, push and SMS or email.
- [ ] Given a web subscription, when the learner cancels, then it takes no more than 2 taps from the plan screen and is confirmed immediately.
- [ ] Given a store subscription, then the cancel action opens the store's subscription page.

### US-SUB-05

> As a learner, I want to request a refund in the app under a clear policy, so that I can get my money back when I'm entitled to

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-10

**Acceptance criteria**

- [ ] Given a first annual or Level Pass purchase on web within 7 days, when the learner requests a refund in-app, then a full refund is processed and access ends.
- [ ] Given a store purchase, then the app explains how to request a refund from the store.

### US-SUB-06

> As a learner, I want to buy a human mock-exam session or extra voice minutes without changing my plan, so that I pay only for what I need

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-05

**Acceptance criteria**

- [ ] Given any plan, when the learner buys a human checkpoint or a voice top-up, then it is added without changing the plan.

### US-SUB-07

> As a learner, I want my plan to work on web and phone whichever I bought it on, so that I don't pay twice

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-06

**Acceptance criteria**

- [ ] Given a plan bought on Android, when the learner uses web, then the same entitlements apply and the plan page says where to manage billing.

### US-SUB-08

> As a learner, I want a GST invoice for every payment, so that I have proper records

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** SUB-FR-11

**Acceptance criteria**

- [ ] Given a web payment, then a GST-compliant invoice can be downloaded in-app and emailed on request.

### US-SUB-09

> As a learner going through a busy month, I want to pause my subscription, so that I don't pay while I can't study

**Persona:** P4 Anju, nurse · **Priority:** P1 · **Release:** R1.1 · **Traces to:** SUB-FR-14

**Acceptance criteria**

- [ ] Given a web subscription, when the learner pauses for 1–3 months, then no charges occur and access resumes automatically, with a reminder 3 days before.

### US-SUB-10

> As a learner, I want to use a promo or referral code, so that I can get a discount I've been offered

**Persona:** P1 Riya, curious beginner · **Priority:** P1 · **Release:** R1.1 · **Traces to:** SUB-FR-15

**Acceptance criteria**

- [ ] Given a valid promo or referral code, when applied at checkout, then the discount is shown before payment; an invalid code gives a clear reason.

### US-SUB-11

> As a learner outside India, I want prices in my currency, so that I can subscribe from another country

**Persona:** P5 Olena/Ahmad, migrant in DACH · **Priority:** P2 · **Release:** R2 · **Traces to:** SUB-FR-16

**Acceptance criteria**

- [ ] Given a learner in Germany, when they open plans, then prices are shown in EUR with local tax handling.

---

## M14 — Admin CMS and Operations Console

### US-CMS-01

> As a content editor, I want to author lessons, drills, vocabulary, listening items and exam items with CEFR and skill tags, so that content plugs into courses, plans and analytics automatically

**Persona:** I1 Content editor · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-01, CMS-FR-02

**Acceptance criteria**

- [ ] Given a new lesson draft, then the editor must set CEFR level, can-do descriptors, skills and grammar topics before submitting for review.
- [ ] Given an item without required tags, then submission is blocked with a list of missing fields.

### US-CMS-02

> As a content reviewer, I want every item to pass a two-person review before publishing, so that no unchecked German reaches learners

**Persona:** I2 Content reviewer · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-04, CMS-FR-05

**Acceptance criteria**

- [ ] Given an item in review, then only a reviewer other than the author can approve it, and exam items need an exam-qualified reviewer.
- [ ] Given AI-provenance content, then it cannot be published without human approval.
- [ ] Negative: no role, including admin, can publish its own unreviewed item.

### US-CMS-03

> As a content editor, I want to upload and manage audio with transcripts and speaker metadata, so that listening content is accurate and accessible

**Persona:** I1 Content editor · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-03

**Acceptance criteria**

- [ ] Given an audio upload, then loudness is normalised, a transcript is required before publishing, and speaker metadata and rights are recorded.

### US-CMS-04

> As a localisation editor, I want to translate explanations into Hindi and Malayalam and see what's missing, so that every learner gets explanations in their language

**Persona:** I1 Content editor · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-07

**Acceptance criteria**

- [ ] Given an explanation field, then translations for each explanation language are edited side by side, and a report lists missing ones.
- [ ] Given a missing required translation, then publishing is blocked.

### US-CMS-05

> As the curriculum lead, I want to configure exam blueprints (sections, timings, task types, scoring, rubrics), so that exam simulations match the real formats without engineering work

**Persona:** I1 Content editor · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-08

**Acceptance criteria**

- [ ] Given the blueprint editor, then the curriculum lead can define modules, sections, task types, timings, play rules, scoring and rubrics.
- [ ] Given a mock that does not match its blueprint, then it cannot be published.

### US-CMS-06

> As a content editor, I want versioning, previews on a real device, scheduled publishing and one-click rollback, so that I can release content safely

**Persona:** I1 Content editor · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-06

**Acceptance criteria**

- [ ] Given a published item, when the editor changes it, then a new version is created with a diff, can be previewed on web and device, and scheduled.
- [ ] Given a rollback, then the previous version is live in all clients within 10 minutes.

### US-CMS-07

> As an AI-quality reviewer, I want a queue of learner "this looks wrong" reports and low-confidence AI outputs, so that I can fix errors and improve the system quickly

**Persona:** I2 Content reviewer · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-12

**Acceptance criteria**

- [ ] Given a learner report or low-confidence output, then it appears in the queue with prompt, model version, input and output.
- [ ] Given triage, then the reviewer can mark it valid or invalid, link a fix and reply to the learner.

### US-CMS-08

> As a support agent, I want to look up a learner, see their plan and history, grant entitlements and issue refunds, so that I can resolve tickets in one place

**Persona:** I4 Support agent · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-11

**Acceptance criteria**

- [ ] Given a support agent searches by phone or email, then they see the plan, purchases, consent history (read-only) and recent activity.
- [ ] Given an entitlement grant or web refund, then a reason code is required and the action is audited.

### US-CMS-09

> As an administrator, I want role-based permissions and an audit log of every change, so that access is controlled and accountable

**Persona:** I5 Administrator / product · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-14

**Acceptance criteria**

- [ ] Given role-based access, then each role can do only its permitted actions (permission matrix test).
- [ ] Given any change, then the audit log records who, what, when and before/after values, and cannot be edited.

### US-CMS-10

> As an examiner, I want to see my assigned checkpoint sessions and enter rubric scores and comments, so that learners get my feedback in their app

**Persona:** I3 Examiner · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-13

**Acceptance criteria**

- [ ] Given an examiner logs in, then they see only their assigned sessions, can mark completion and enter rubric scores and comments that publish to the learner.

### US-CMS-11

> As an administrator, I want to change plan limits, feature flags, route requirements and notification copy without an app release, so that the business can react quickly

**Persona:** I5 Administrator / product · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** CMS-FR-10, CMS-FR-09

**Acceptance criteria**

- [ ] Given a change to free-tier limits or a feature flag, then clients pick it up without an app release.
- [ ] Given a price change, then a second approver must confirm before it goes live.
- [ ] Given a route card not verified for 120 days, then it is flagged as stale.

### US-CMS-12

> As a content editor, I want AI-drafted exercises and examples that I can edit and submit for review, so that I can produce content faster without lowering quality

**Persona:** I1 Content editor · **Priority:** P1 · **Release:** R1.1 · **Traces to:** CMS-FR-16

**Acceptance criteria**

- [ ] Given the AI drafting assistant, when an editor generates exercises, then the drafts carry the AI-provenance flag and go through normal review.

### US-CMS-13

> As the curriculum lead, I want item statistics (difficulty, discrimination, drop-off, report rate), so that I can retire or fix weak items

**Persona:** I1 Content editor · **Priority:** P1 · **Release:** R1.1 · **Traces to:** CMS-FR-17

**Acceptance criteria**

- [ ] Given at least 100 responses on an item, then difficulty, discrimination, average time, drop-off and report rate are shown, with a retirement suggestion for poor items.

---

## M15 — Platforms: Web, Android and iOS

### US-PLT-01

> As a nurse with a mid-range Android phone, I want the app to run smoothly and not fill my storage, so that I can study on the phone I have

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-01

**Acceptance criteria**

- [ ] Given the reference mid-range Android device, then cold start is ≤ 3 s, the install is ≤ 60 MB, and the MVP regression suite passes on the top 20 Indian models.

### US-PLT-02

> As a professional, I want to use DeutschAI in a laptop browser for writing and full mock exams, so that I can work on a big screen with a keyboard

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-02

**Acceptance criteria**

- [ ] Given a laptop browser, then writing, full mocks (full-screen) and speaking (microphone) work across the supported browsers.

### US-PLT-03

> As an iPhone user, I want a native iOS app with the same features, so that I'm not left out

**Persona:** P3 Kavya, professional · **Priority:** P1 · **Release:** R1.1 · **Traces to:** PLT-FR-03

**Acceptance criteria**

- [ ] Given R1.1, then the iOS app passes the same regression suite as Android, with Apple sign-in and in-app purchase.

### US-PLT-04

> As a learner with patchy data, I want to see clearly what works offline and download what I need, so that I'm never stuck mid-lesson

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-05

**Acceptance criteria**

- [ ] Given connection loss, then an offline indicator appears, downloaded content stays usable, and AI features say they need a connection.
- [ ] Given reconnection, then queued actions sync automatically.

### US-PLT-05

> As a learner, I want notifications that open exactly the task they mention, so that I can start studying in one tap

**Persona:** P6 Sana, exam candidate · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-06

**Acceptance criteria**

- [ ] Given a reminder about a due mock, when tapped, then the app opens that mock's start screen.

### US-PLT-06

> As a learner on a small data pack, I want a data-saver mode, so that DeutschAI doesn't use up my mobile data

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-07

**Acceptance criteria**

- [ ] Given data-saver mode, then audio uses the lower bitrate, media does not autoplay, and downloads wait for Wi-Fi; data use falls by ≥ 50% in a standard session test.

### US-PLT-07

> As a learner with low vision, I want screen-reader support and large text that doesn't break layouts, so that I can use DeutschAI comfortably

**Persona:** P3 Kavya, professional · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** PLT-FR-08

**Acceptance criteria**

- [ ] Given TalkBack or a web screen reader, then all core flows can be completed.
- [ ] Given text at 200%, then no content or function is lost.

### US-PLT-08

> As a learner, I want a home-screen widget with my streak and exam countdown, so that I'm reminded without opening the app

**Persona:** P6 Sana, exam candidate · **Priority:** P2 · **Release:** R2 · **Traces to:** PLT-FR-11

**Acceptance criteria**

- [ ] Given the widget is added, then it shows streak, days to exam and today's top task, and opens that task when tapped.

### US-PLT-09

> As a tablet user, I want layouts designed for larger screens, so that mocks and reading feel natural

**Persona:** P3 Kavya, professional · **Priority:** P2 · **Release:** R2 · **Traces to:** PLT-FR-12

**Acceptance criteria**

- [ ] Given a tablet, then lessons, mocks and reading use a two-pane layout.

---

## M16 — Sponsor (B2B) Cohort Portal

### US-B2B-01

> As a recruiter's training manager, I want to buy a batch of seats and receive licence codes, so that I can enrol my nurse candidates quickly

**Persona:** I6 Sponsor cohort manager · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** B2B-FR-01, B2B-FR-02

**Acceptance criteria**

- [ ] Given a sponsor account with seats, then the manager can generate single-use or multi-use codes with an expiry.
- [ ] Given a code is redeemed, then a seat is used and the learner gets the sponsored entitlement.

### US-B2B-02

> As a sponsored nurse, I want to redeem my code and decide whether to share my progress with my sponsor, so that I stay in control of my data

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** B2B-FR-03

**Acceptance criteria**

- [ ] Given a learner redeems a code, then they see exactly which data the sponsor would see and choose whether to share.
- [ ] Given they decline, then they keep the sponsored plan.

### US-B2B-03

> As a training manager, I want to see each consenting learner's activity, level progress and practice readiness, so that I can support those falling behind

**Persona:** I6 Sponsor cohort manager · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** B2B-FR-04, B2B-FR-07

**Acceptance criteria**

- [ ] Given consenting learners, then the dashboard shows last active, weekly study time, level per skill, readiness status (with estimate labels) and plan adherence.
- [ ] Given non-consenting learners, then only aggregate seat counts are shown.
- [ ] Negative: no recordings, texts or chats are reachable from the sponsor dashboard.

### US-B2B-04

> As a training manager, I want to export a cohort report, so that I can share it with my team and partners

**Persona:** I6 Sponsor cohort manager · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** B2B-FR-05

**Acceptance criteria**

- [ ] Given the roster, when the manager exports, then a CSV with only consented fields is downloaded and the export is logged.

### US-B2B-05

> As a sponsored learner, I want to stop sharing my progress at any time, so that I can change my mind

**Persona:** P4 Anju, nurse · **Priority:** P0 · **Release:** MVP (R1.0) · **Traces to:** B2B-FR-06

**Acceptance criteria**

- [ ] Given a learner turns off sponsor sharing, then their named data leaves the sponsor view within 15 minutes and the roster shows "sharing off".

### US-B2B-06

> As a training manager, I want to set a target exam and date for my whole cohort, so that every learner's plan matches the programme schedule

**Persona:** I6 Sponsor cohort manager · **Priority:** P1 · **Release:** R1.1 · **Traces to:** B2B-FR-08

**Acceptance criteria**

- [ ] Given a cohort target exam and date, then members' plans update, and each learner can still adjust their personal pace.

### US-B2B-07

> As a sponsor, I want invoices and seat usage in the portal, so that I can manage my budget

**Persona:** I6 Sponsor cohort manager · **Priority:** P1 · **Release:** R1.1 · **Traces to:** B2B-FR-09

**Acceptance criteria**

- [ ] Given the sponsor portal, then invoices, seat usage and renewal dates are shown and invoices can be downloaded.

### US-B2B-08

> As a partner-institute teacher, I want to assign practice tasks to my class and see completion, so that DeutschAI becomes my homework layer

**Persona:** I6 Sponsor cohort manager · **Priority:** P2 · **Release:** R2 · **Traces to:** B2B-FR-11

**Acceptance criteria**

- [ ] Given teacher mode, then a partner teacher can create a class, assign tasks and see completion per student.

### US-B2B-09

> As a large sponsor, I want single sign-on and an API for learner data (with consent), so that DeutschAI fits our systems

**Persona:** I6 Sponsor cohort manager · **Priority:** P3 · **Release:** R3+ · **Traces to:** B2B-FR-12

**Acceptance criteria**

- [ ] Given SSO is configured, then sponsor managers sign in with their corporate identity provider; given the API, then only consented fields are returned.

---
