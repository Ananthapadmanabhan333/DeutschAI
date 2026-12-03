# DeutschAI — Beta Launch Plan

**Companion to:** [VALIDATION_STRATEGY.md](VALIDATION_STRATEGY.md), [CUSTOMER_INTERVIEW_GUIDE.md](CUSTOMER_INTERVIEW_GUIDE.md) and [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)
**Date:** 3 December 2026 · **Status:** Plan v1.0. **No beta or pilot has run yet; there are no beta results in this document.**

---

## 1. Purpose

A three-stage beta takes DeutschAI from "no software" to a public launch, spending more only as evidence comes in:

| Stage | What learners get | Built software? | When | Size | Main question |
|---|---|---|---|---|---|
| **Stage 0: concierge pilot** | A paid 4-week Exam Sprint delivered by teachers and examiners, with AI-drafted feedback that a teacher checks | None (forms, messaging, video calls, payment links) | Weeks 5–12 of the 90-day plan (4 Jan–28 Feb 2027) | 30–50 paying learners | Will people pay for exam readiness, and is AI-drafted feedback accurate enough to help teachers? |
| **Stage 1: prototype beta** | A minimal web prototype of the core loop, with teachers checking AI output behind the scenes ("Wizard-of-Oz") | Minimal: core loop only | After a "go" or "change" gate decision; about 8 weeks | 100–150 learners | Do learners come back week after week, and will they convert to paid? |
| **Stage 2: MVP closed beta** | The MVP from the PRD on Android and web | The MVP | Before public launch | ≥ 500 learners for ≥ 2 weeks | Is the MVP ready to launch against the PRD launch gates? |

**Stages 1 and 2 happen only if the previous stage passes its exit criteria.** If a stage fails, the plan says what changes or stops (section 9).

---

## 2. Stage 0: concierge pilot

### 2.1 The offer

**4-week Exam Sprint** for learners preparing for **Goethe or telc A1 or B1** (MVP exams in the PRD), with a nurse variant for B1 candidates on the nursing route.

| Included | Detail |
|---|---|
| Starting check | A 20-minute call with a teacher to confirm level, exam and date |
| Study plan | A written weekly plan to the learner's exam date |
| Weekly mock writing | One exam-format writing task per week (4 in total). Feedback is drafted with AI, **checked and corrected by a certified teacher**, and returned within 48 hours in English, Hindi or Malayalam (the learner chooses) |
| Weekly speaking recordings | Two short recorded answers to exam-style prompts per week; a teacher sends brief feedback |
| One mock oral | A video mock Sprechen exam with an examiner, with a written rubric report |
| Check-ins | Two short messages a week (progress, reminders) on WhatsApp or email |
| Readiness report | At the end of week 4: a per-module "practice estimate" and the top three things to work on |
| Add-on | Extra mock orals, sold separately (price arms below) |

**Pricing arms** (from VALIDATION_STRATEGY section 7.4): Sprint at **₹2,999 or ₹4,499** (different invite cohorts); extra mock oral at **₹999, ₹1,499 or ₹1,999**. Standalone mock orals are also offered to waitlist members who don't join the sprint.

**Refund promise:** full refund on request during week 1, no questions asked; pro-rata refund after that if a session we promised is not delivered.

**Honesty statements** (in every offer message and on the payment page):
- DeutschAI is in development; this pilot is delivered by people with AI assistance.
- Feedback is prepared with AI assistance and checked by a certified teacher.
- DeutschAI is not affiliated with Goethe, telc or ÖSD, and does not guarantee a pass.

### 2.2 Cohorts and capacity

| Cohort | Dates | Seats | Recruited from |
|---|---|---|---|
| Cohort 1 | 11 Jan – 7 Feb 2027 | Up to 25 | Interviewees who said yes to the commitment ask; landing-page depositors; one partner-institute class (if agreed) |
| Cohort 2 | 1 Feb – 28 Feb 2027 | Up to 25 | Waitlist (segment quotas); referrals from cohort 1 |

Capacity is set by staffing: 50 learners × 4 texts = 200 teacher-checked texts, and 50+ mock orals. This also meets the minimum samples for the AI-accuracy tests (200 texts, 150 recordings).

### 2.3 Staffing

| Role | Number | Load |
|---|---|---|
| Certified German teachers (feedback checking, starting checks) | 2–3 | About 8–10 hours a week each in weeks 6–12 |
| Examiners (mock orals) | 1–2 | About 25–30 sessions per cohort |
| Pilot coordinator (founder or research assistant) | 1 | Scheduling, messages, payments, data logging |

Teachers and examiners sign a short agreement covering confidentiality, data protection, no use of confidential official exam materials, and fees per text and per session.

### 2.4 Workflow

1. **Payment** through a payment gateway's hosted link; confirmation sent; consent form completed (data use, AI-assisted feedback, optional result follow-up).
2. **Starting check** call; the plan is sent within 48 hours.
3. **Each week** the learner submits the writing task (typed in a form) and two speaking recordings.
4. **Writing feedback:** an AI draft is generated, then the teacher reviews it and **logs every change** (section 2.5) before sending.
5. **Speaking:** recordings are transcribed by a candidate speech recogniser, used only offline and only with vendors whose terms do not retain or train on the data. The teacher compares the output with their own transcript for the accuracy test and sends brief feedback.
6. **Mock oral** in week 3 or 4 by video; the examiner completes a rubric form.
7. **Readiness report** at the end of week 4; **exit interview** within 7 days ([CUSTOMER_INTERVIEW_GUIDE.md](CUSTOMER_INTERVIEW_GUIDE.md), section 9).
8. **Result follow-up** after the learner's real exam date, only if they consented.

### 2.5 Data captured (for the validation hypotheses)

| Data | Used for |
|---|---|
| Invites, purchases and price arm per person | H4 (paid uptake), pricing |
| Add-on mock-oral purchases per price arm | H5 |
| Weekly task completion | H12 (engagement) |
| Teacher edit log per AI draft: accepted unchanged / modified / rejected; edits removed as unnecessary; minutes spent | H9 (AI accuracy, teacher time), over-correction |
| Teacher minutes for a from-scratch feedback sample (every 5th text) | H9 (time saving) |
| Speech-recogniser output vs teacher transcript, by first language | Word error rate and fairness |
| Feedback language chosen | H10 |
| Gender-caused share of case and ending errors (teacher annotation) | Root-cause diagnosis decision |
| Exit-interview answers, including the Sean Ellis question | Perceived value (directional) |
| Real exam results (consented, verified by a photo of the result) | First calibration data; arrives mostly after day 90 |

### 2.6 Stage 0 exit criteria

From VALIDATION_STRATEGY section 8.1, all measured by 28 February 2027:

| Criterion | Pass | Minimum sample |
|---|---|---|
| Paying learners | ≥ 30 | 150 qualified invites |
| Invite-to-paid conversion at the best-performing price arm | ≥ 10% | 150 qualified invites |
| Learners completing ≥ 3 of 4 weekly writing tasks | ≥ 60% | 30 learners |
| AI drafts accepted unchanged by teachers | ≥ 80% | 200 texts |
| AI edits removed as unnecessary | ≤ 15% | 200 texts |
| Speech-recogniser word error rate | ≤ 20%, with no first-language group > 5 points worse than the best | 150 recordings, ≥ 3 first languages |
| Teacher checking time vs from-scratch time | ≤ 50% | 100 texts |
| Extra mock-oral uptake at ≥ ₹1,499 | ≥ 30% of pilot learners | 30 learners |
| "Very disappointed" (Sean Ellis) | ≥ 40%, **directional only** at this sample | 30 exit interviews |

These results feed the venture gate on 5 March 2027 (VALIDATION_STRATEGY section 12.2). Stage 1 starts only after a "go" or "change" decision.

---

## 3. Stage 1: prototype beta

### 3.1 What is built (minimum)

Only the core loop from the PRD, as a responsive web app that also works on mobile browsers:
1. Sign-up with consent (phone OTP or email) and an 18+ confirmation.
2. Route, exam and date; a short placement check.
3. A weekly plan.
4. Exam-format writing tasks with AI-drafted feedback. **Teachers review flagged and sampled feedback before release** (Wizard-of-Oz). Learners are told that feedback is AI-assisted and teacher-checked.
5. Speaking tasks with transcript confirmation and basic feedback (only if the Stage 0 speech results passed or reached "change").
6. A simple progress and practice-estimate view.

No gamification, CMS or billing integration beyond a payment link. Prototype scope changes follow the Stage 0 feature decisions (VALIDATION_STRATEGY section 12.3); for example, if AI speaking failed, Stage 1 offers human mock orals only.

### 3.2 Size, duration and offer

- **100–150 learners** for **8 weeks**: weeks 1–4 free, then an offer to continue at the founding price.
- At least one **partner cohort** (a recruiter batch or an institute class) of 20–40 learners, if an LOI exists.

### 3.3 Stage 1 exit criteria (pre-registered hypotheses)

| Criterion | Continue to Stage 2 | Change (one more cycle) | Stop |
|---|---|---|---|
| Week-4 weekly active rate (share of activated learners active in week 4) | ≥ 35% | 20–35% | < 20% |
| Learners completing ≥ 1 exam task a week (weeks 1–4) | ≥ 60% | 40–60% | < 40% |
| Conversion to paid at the founding price (of week-4 actives) | ≥ 15% | 7–15% | < 7% |
| "Very disappointed" (n ≥ 40) | ≥ 40% | 25–40% | < 25% |
| AI feedback accepted unchanged by reviewers | ≥ 85% | 75–85% | < 75% |
| Confirmed AI errors reported by learners, per 1,000 feedback items | ≤ 5 | 5–15 | > 15 |
| Partner cohort: sponsor agrees to a paid Stage 2 or launch cohort | Yes | Interested, unpaid | No |

"Stop" here means **stop building the MVP as specified** and revisit the product model, not necessarily stopping the company.

---

## 4. Stage 2: MVP closed beta

**Entry:** Stage 1 passed; the MVP built to the PRD's P0 scope (as amended by validation decisions).
**Size and duration:** ≥ 500 learners for ≥ 2 weeks (PRD launch gate 6), including at least one sponsor cohort.
**Exit = the PRD MVP launch gates** (PRD section 19), notably:
- crash-free sessions ≥ 99.5% and no open P0/P1 defects;
- AI quality thresholds met on gold sets, including the fairness gap across first languages;
- every success metric measurable in a dry run;
- legal sign-offs complete;
- examiner panel of ≥ 5 and support playbooks ready.

**Leading indicators to watch** (PRD section 18): activation ≥ 35%, D7 retention ≥ 20%, ≥ 70% of weekly actives doing a speaking or writing task, AI cost ≤ 30% of revenue at plan level.

---

## 5. Recruitment plan

### 5.1 Sources by stage

| Source | Stage 0 | Stage 1 | Stage 2 |
|---|---|---|---|
| Interviewees who answered yes to the commitment ask | ✓ (first invites) | ✓ | ✓ |
| Landing-page depositors (₹499) | ✓ (priority) | ✓ (priority) | ✓ (priority) |
| Confirmed waitlist members (segment quotas) | ✓ | ✓ | ✓ |
| Partner cohorts (recruiter batch, institute class) | If an LOI exists | ✓ (target 1) | ✓ (target 2) |
| German-teacher creators (YouTube, Instagram) | — | ✓ (one creator) | ✓ |
| Referrals from earlier participants | Cohort 2 only | ✓ | ✓ |

### 5.2 Quotas (all stages)

| Dimension | Quota |
|---|---|
| Segment | ≥ 30% nurses (P4); ≥ 30% B1 exam candidates (P6); ≥ 20% A1 spouse or professional (P3/P6) |
| First language | At least three of Hindi, Malayalam, Tamil, Telugu, with ≥ 15% each for at least three of them |
| Device | ≥ 70% Android; record iPhone share for the iOS decision |
| Location | ≥ 20% outside metro cities |
| Gender | Report the split; aim for no group below 30% |
| Exam timing | ≥ 50% with an exam date within the beta window or within 8 weeks after it (needed for result follow-up) |
| Age | 18+ only |

### 5.3 Selection

Score each applicant 0–2 on: exam date within reach (date known = 2), segment under quota (2), first language under quota (2), deposit or prior commitment (2). Invite the highest scores first; break ties by sign-up date. Keep a 30% reserve list for drop-outs.

### 5.4 Invitation funnel targets (hypotheses)

| Step | Stage 0 target | Stage 1 target |
|---|---|---|
| Invitations sent | 150–250 | 300–400 |
| Accepted (paid in Stage 0; signed up in Stage 1) | 30–50 (≥ 10% at one or more price arms) | 100–150 (≥ 35%) |
| Activated (completed first task within 7 days) | ≥ 90% | ≥ 80% |

### 5.5 Invitation message (draft; adapt per segment and language)

> "Hi [first name], thanks for joining the DeutschAI early list. We're running a small paid pilot for people preparing for the [Goethe/telc] [A1/B1] exam: a 4-week Exam Sprint with weekly mock writing checked by a certified teacher, speaking practice and a mock oral exam with an examiner. It costs ₹[price]. If it isn't for you after week 1, we refund you in full.
>
> Please note: DeutschAI is still being built, the feedback is prepared with AI help and checked by a teacher, and we're not connected to Goethe or telc and can't guarantee a pass.
>
> Interested? Reply YES and we'll send the details and the payment link. Reply STOP to stop messages from us."

---

## 6. Onboarding and communication

| Item | Stage 0 | Stage 1 | Stage 2 |
|---|---|---|---|
| Welcome message with what to expect, dates and support contact | ✓ | ✓ | ✓ |
| Plain-language beta terms (what is collected, AI assistance, refunds, how to leave) | ✓ | ✓ | ✓ |
| Support channel (WhatsApp Business or email), with replies within 24 hours on working days | ✓ | ✓ | ✓ (plus in-app) |
| Weekly update: what changed, what we learned (no participant data) | — | ✓ | ✓ |
| Office hours (optional group call, 30 minutes, fortnightly) | — | ✓ | — |
| Thank-you and next steps at the end | ✓ | ✓ | ✓ |

**Participants never become marketing material without separate consent.** Testimonials, if any, are requested in writing after the beta, quoted exactly and shown with the participant's chosen display name only.

---

## 7. Feedback collection

| Method | When | Questions or content |
|---|---|---|
| "This looks wrong" reports | Any time (Stage 1–2 in-product; Stage 0 by message) | Context captured automatically; triaged within 3 working days |
| Weekly pulse (3 questions) | End of each week | (1) "How useful was this week's practice? (1–5)" (2) "What got in the way of studying this week?" (3) "What one thing should we change?" |
| Exit interview | Within 7 days of the end | Guide section 9, including the Sean Ellis question |
| Usability sessions | Stage 1, weeks 1 and 5 (8 sessions each) | Task-based: placement → plan → exam task → read feedback |
| Result follow-up | After the learner's exam date (consented) | Module results and a photo of the result for verification |
| Teacher and examiner debriefs | Weekly | Quality issues, workload, errors in AI drafts |

**Triage:** each item is tagged (bug, content error, AI error, usability, request), given a severity and an owner. AI errors also go to the evaluation gold set.

---

## 8. Metrics dashboard by stage

| Metric | Stage 0 | Stage 1 | Stage 2 |
|---|---|---|---|
| Invites → paid/joined → activated | ✓ | ✓ | ✓ |
| Weekly task completion | ✓ | ✓ | ✓ |
| Weekly active rate by week | — | ✓ | ✓ |
| AI drafts accepted unchanged / over-correction | ✓ | ✓ | ✓ (gold sets) |
| Speech word error rate by first language | ✓ | ✓ | ✓ |
| Teacher minutes per text | ✓ | ✓ | — |
| Paid conversion at the founding price | ✓ (purchase) | ✓ | ✓ |
| Refund requests | ✓ | ✓ | ✓ |
| Sean Ellis "very disappointed" | ✓ (directional) | ✓ | ✓ |
| Confirmed AI errors per 1,000 outputs | ✓ | ✓ | ✓ |
| Crash-free sessions | — | ✓ | ✓ |
| Real exam results reported and verified | ✓ | ✓ | ✓ |

All metric definitions follow VALIDATION_STRATEGY section 10 and the PRD's metrics dictionary.

---

## 9. Continue, change or stop at each stage

| Stage | Continue | Change | Stop |
|---|---|---|---|
| Stage 0 | Venture gate is "go" (VALIDATION_STRATEGY 12.2) | Gate is "change": one focused 30–45-day follow-up (for example a B2C-only or teacher-led hybrid pilot) | Gate is "stop": no Stage 1; write up the learning |
| Stage 1 | All Stage 1 criteria in the "continue" band, or at most one in "change" | Two or more criteria in "change": fix and run one more 6-week cycle | Any of these in "stop": week-4 active rate, paid conversion or AI acceptance. Revisit the product model before building the MVP |
| Stage 2 | All PRD launch gates met | Gates missed on fixable quality issues: extend the beta by ≤ 4 weeks | Fundamental quality or safety failure (for example the AI fairness gate failing for a first-language group with no fix in sight): do not launch to that group; re-scope |

---

## 10. Risk management

| Risk | Mitigation |
|---|---|
| AI-drafted feedback is wrong and harms a learner's preparation | Every Stage 0 draft is teacher-checked; Stage 1 reviews flagged and sampled items; learners can report errors; corrections are sent to affected learners |
| Speech recognition penalises accents | Transcript confirmation before feedback; low-confidence words never counted as errors; results reported by first language |
| Examiner or teacher no-shows | Reserve examiner; free reschedule or refund within 48 hours |
| Over-promising | Fixed honesty statements in every message; no pass or visa claims; non-affiliation stated |
| Privacy breach | Minimal data; access-controlled storage; consent log; recordings deleted per policy; vendors chosen with no-retention terms |
| Payment disputes | Gateway-hosted payments; written refund promise honoured within 7 days |
| Drop-off | Exam date as an anchor; two check-ins a week; reserve list to keep cohort sizes |
| Confidential exam material appearing in content | Teachers and examiners agree not to use confidential materials; original items only |
| Beta participants' learning disrupted by product changes | Weekly change notes; no breaking changes in a learner's final two weeks before their exam |

---

## 11. Roles

| Activity | Responsible | Accountable | Consulted | Informed |
|---|---|---|---|---|
| Recruitment and invitations | Research assistant | Founder B | Founder A | Teachers |
| Pilot delivery (feedback, mock orals) | Teachers and examiners | Founder A | Curriculum lead (when hired) | Learners |
| Data logging and metrics | Pilot coordinator | Founder A | — | Founders |
| Payments and refunds | Pilot coordinator | Founder B | Legal | Learners |
| Partner cohorts | Founder B | Founder B | Founder A | Partners |
| Gate and stage decisions | Founders | Founders | Validation lead, teachers | Team |

---

## 12. Timeline

| Date (2027) | Event |
|---|---|
| 4 Jan | Stage 0 offers open (invites to interviewees and depositors) |
| 11 Jan | Cohort 1 starts |
| 1 Feb | Cohort 2 starts |
| 7 Feb | Cohort 1 ends; exit interviews by 14 Feb |
| 28 Feb | Cohort 2 ends; all Stage 0 metrics frozen |
| 5 Mar | Venture gate (go / change / stop) |
| From about mid-March | Stage 1 build (only on "go" or "change"); about 4–6 weeks |
| About April–June | Stage 1 beta (8 weeks) |
| After Stage 1 passes | MVP build to PRD scope, then Stage 2 closed beta |

Stage 1 and 2 dates depend on the gate decision and team capacity and are not commitments.

---

## 13. Pre-launch checklists

### Stage 0 (complete by 10 January 2027)

- [ ] Offer page and payment links live; refund terms visible before payment
- [ ] Consent form covers data use, AI-assisted feedback, recordings and optional result follow-up
- [ ] Teachers and examiners contracted; confidentiality and no-official-materials agreement signed
- [ ] AI drafting set up with a vendor whose terms exclude data retention and training; prompts versioned
- [ ] Teacher edit-log form ready (accepted / modified / rejected / unnecessary edits / minutes)
- [ ] Rubric forms for writing and mock orals per exam (Goethe A1/B1, telc A1/B1)
- [ ] Message templates approved, in English, Hindi and Malayalam (back-translated)
- [ ] Data storage and access controls in place; retention dates set
- [ ] Legal review of the offer, honesty statements and refund terms completed

### Stage 1 (complete before invites)

- [ ] Stage 0 decisions logged; prototype scope updated accordingly
- [ ] Usability tested with ≥ 5 people before the beta starts
- [ ] Review queue for flagged AI feedback staffed with a 24-hour turnaround
- [ ] Weekly pulse and in-product error reporting live
- [ ] Partner cohort agreement (if any) signed, including consented progress sharing

### Stage 2

- [ ] PRD launch gates checklist (PRD section 19) tracked weekly
- [ ] Support playbooks and escalation paths ready
- [ ] Beta terms updated for the MVP
