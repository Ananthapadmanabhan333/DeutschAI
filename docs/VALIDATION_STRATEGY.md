# DeutschAI — Validation Strategy

**Prepared for:** DeutschAI founding team
**Role:** Startup validation consultant
**Date:** 3 December 2026
**Status:** Plan, v1.0. **No validation activity has run yet, so this document contains no customer evidence.** Every threshold below is a pre-registered hypothesis to be tested, not a result.
**Companion documents:**
- [CUSTOMER_INTERVIEW_GUIDE.md](CUSTOMER_INTERVIEW_GUIDE.md): scripts, screeners and synthesis method for every interview.
- [BETA_LAUNCH_PLAN.md](BETA_LAUNCH_PLAN.md): the concierge pilot, the prototype beta and the MVP closed beta.
- [BUSINESS_MARKET_RESEARCH.md](BUSINESS_MARKET_RESEARCH.md) (desk research) and [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) (what would be built if validation passes).

---

## How to read this document

- **Section 1** says what we are trying to learn and why it must happen before development.
- **Sections 2–9** are the instruments: assumptions map, discovery, competitor testing, landing pages, waitlist, pricing, MVP validation criteria and beta recruitment.
- **Sections 10–11** state the product-market-fit hypotheses and the business risks.
- **Section 12** holds the decision rules for continuing, changing or stopping a feature, a segment or the venture.
- **Section 13** is the 90-day plan, week by week, ending in a go/change/stop gate on **5 March 2027**.
- **Sections 14–15** cover ethics and the templates the team fills in as evidence arrives.

## Evidence rules (apply to everything in this plan)

1. **No invented evidence.** Nothing counts as evidence unless it was observed in this validation programme and logged in the evidence log (section 15.2) with a date, a source and a link to raw material (recording, form response, payment record or analytics export). Desk research from the market report is "prior", not validation evidence.
2. **Pre-registration.** Thresholds in this document are fixed before data collection. Changing a threshold after seeing data is allowed only with a written reason in the decision log (section 15.3), and the original threshold stays visible.
3. **Behaviour over opinion.** Money paid, time committed and actions taken outrank stated intent. A "yes, I would pay" in an interview is recorded as **stated intent**, never as demand.
4. **Minimum samples.** No decision is taken on fewer observations than the minimum stated for that test. A test that has not reached its minimum is **inconclusive**, not passed or failed.
5. **No product-market-fit claim in this phase.** The 90 days can at most show *problem–solution fit* and *early willingness to pay*. Product-market fit can only be assessed after launch, against the criteria in section 10.3.
6. **Quotes are verbatim or not used.** Interview quotes in any deck or memo must be exact, consented and traceable to a recording or notes. Paraphrases are labelled as paraphrases.

---

## 1. What we are validating, and why now

The market research recommends a specialist: **an AI German exam coach for adults who must prove their German, starting in India**, with nurse recruiters as the first business (B2B) payer. The PRD describes a large MVP: 16 modules, 144 must-have requirements, content for three CEFR levels and four exam formats. Building it is a substantial investment. This plan tests, cheaply and in 90 days, whether the bets underneath it hold.

**The five bets** (each becomes hypotheses in section 10):

| # | Bet | Why it might be wrong (from the research) |
|---|---|---|
| B1 | Exam-bound Indian adults feel exam readiness (especially speaking and writing) as an urgent, costly problem | They may see classes or free content as good enough; Duolingo gives German to B2 away free and Airtel bundles Duolingo Super free |
| B2 | They will pay roughly ₹4,999 a year or a ₹7,999–11,999 Level Pass for exam readiness | Indian buyers are price-sensitive and distrust EdTech after Byju's; private institutes charge ₹11,000–25,000 per level |
| B3 | AI feedback on German writing and speaking can be accurate enough for Indian learners | One-shot LLM explanations were only about 60% correct on German learner errors; speech recognition degrades on accented speech; no benchmark exists for Indian-accented German |
| B4 | A non-learner payer exists: recruiters, programmes or institutes will pay per learner | Kerala's NORKA Triple Win route already trains nurses to B2 **free with a stipend**; recruiter budgets are unverified |
| B5 | Learners can be reached at an acquisition cost the prices can bear | No Indian CAC data for language apps was found; education apps keep about 2% of users at day 30 |

**What is already known (desk research, verified 3 December 2026):** nurses need **B2** for the recognition visa and the licence; spouse A1 is waived when the sponsor holds a Blue Card or skilled-worker permit; Goethe charges ₹28,500–35,000 per level; B1 exam ₹20,000 from January 2027. These facts shape the segments but are not evidence of demand.

---

## 2. Riskiest-assumption map

Assumptions are ranked by **impact if wrong × current uncertainty**. The top of the list is tested first and hardest.

| Rank | Assumption | Type | Impact if wrong | Current evidence | Primary test (section) |
|---|---|---|---|---|---|
| A1 | Exam candidates will pay for readiness at the hypothesised price points | Viability | Fatal | None (prices are anchored, not tested) | Concierge paid pilot (8), pricing experiments (7) |
| A2 | Speaking and writing feedback are the most valued part of exam prep | Desirability | High: changes the whole product | Desk research only | Interviews (3), landing-page message tests (5), concierge usage (8) |
| A3 | AI-drafted feedback, checked by a teacher, is accurate on real Indian learner German | Feasibility | High: cost model and quality promise | Literature only, not German-Indian | Teacher edit-rate measurement in the concierge pilot (8) |
| A4 | At least one B2B payer will commit budget | Viability | High: venture scale depends on it | Desk research only | Partner discovery and letters of intent (3.6) |
| A5 | Nurses who pay privately (or whose private recruiter pays) are a large enough group, given free state routes | Desirability / viability | High: nurses are a primary persona | Desk research shows free NORKA B2 route | Nurse interviews and recruiter interviews (3) |
| A6 | Paid acquisition can deliver waitlist sign-ups at a cost compatible with the prices | Viability | High | None | Landing-page experiment (5) |
| A7 | Learners trust an independent exam-prep product that is not Goethe or telc | Desirability | Medium–high | Desk research (fraud and trust concerns) | Interviews (3), landing-page trust message (5) |
| A8 | Exam formats can be replicated legally with original items | Legality | High | Not reviewed | Legal review (13, weeks 1–6) |
| A9 | First-language explanations (Hindi, Malayalam) matter enough to influence choice | Desirability | Medium | Desk research only | Interviews (3), concierge choice of language (8) |
| A10 | Learners report their real exam results when asked | Feasibility | Medium: calibration depends on it | None | Concierge follow-up (8); continues after day 90 |

---

## 3. Customer discovery plan

### 3.1 Objectives

1. Find out whether the problem we think matters (being ready for a specific exam, especially speaking and writing) is the problem learners actually experience and spend money on.
2. Map current behaviour and spend: classes, apps, tutors, YouTube, Telegram groups, re-sits.
3. Identify which segment feels the strongest pain *and* has budget: self-paying exam candidates, nurses via private recruiters, professionals, students.
4. Find out who pays, and how decisions are made, on the B2B side.
5. Recruit the concierge pilot and waitlist from the people we talk to (with consent).

### 3.2 Who we talk to (quotas)

| Group | Minimum interviews | Inclusion criteria | Where they are |
|---|---|---|---|
| **Exam candidates (cross-cutting, P6)** | 15 | Adult; has booked, or plans to book within 6 months, a Goethe, telc or ÖSD exam at A1–B2 | Telegram and WhatsApp exam groups, Goethe/telc exam-centre forums, YouTube comment sections, institute alumni |
| **Nurses (P4)** | 15 (at least 5 privately paying or private-recruiter, at least 5 in state programmes) | Qualified nurse planning to work in Germany; any level | Nursing colleges, recruiter batches (with recruiter permission), Kerala WhatsApp groups |
| **Professionals / Opportunity Card (P3)** | 10 | Working professional with a concrete Germany plan in the next 12 months | LinkedIn, Opportunity Card communities, migration consultants |
| **Students (P2)** | 8 | Admitted to or applying to a German university | Study-abroad consultancies, DAAD fairs, Reddit and Telegram study-abroad groups |
| **Spouses (P6 subgroup)** | 6 | Spouse of someone moving to or living in Germany **whose permit does not exempt them** from A1 | Expat and family groups, Goethe A1 classes |
| **Lapsed learners** | 6 | Started German in the last 2 years and stopped, or failed an exam | Any of the above |
| **B2B partners** | 10 organisations | Recruiters (state and private), nursing programmes, private German institutes, study-abroad consultancies | Direct outreach; see 3.6 |
| **Teachers and examiners (supply side)** | 6 | Certified German teachers; licensed or experienced Goethe/telc examiners in India | Institute networks, LinkedIn |
| **Total** | **≥ 60 learners + ≥ 10 organisations + ≥ 6 teachers** | | |

**Geography:** Kerala, Tamil Nadu, Telangana, Karnataka and Delhi NCR, plus Pune and Mumbai if recruitment allows. **Languages:** English, Hindi and Malayalam (with a bilingual interviewer); Tamil and Telugu where possible.

**Diversity checks:** at least 30% women among learners (nursing will skew female, tech may skew male); at least 20% outside metros; at least 25% Android-only users with mid-range phones. Record device type, because iOS placement depends on it (PRD OQ-07).

### 3.3 Recruitment

- **Screener** (in the interview guide) qualifies each person before scheduling and records segment, level, exam plans, device and language.
- **Channels:** post in groups only where moderators allow it; never spam. Ask each interviewee for two referrals (snowball sampling), capped at two per referrer so one network doesn't dominate.
- **Incentive:** a ₹500 digital gift voucher for a 30–40-minute learner interview. No incentive for B2B or teacher interviews; offer a summary of findings instead.
- **No-show buffer:** book 25% more slots than the quota.

### 3.4 Interview format

- 30–40 minutes, video or phone, recorded only with explicit consent (script in the guide).
- Two people per interview where possible: one asks, one takes notes.
- **Past behaviour first, concept last.** The DeutschAI idea is shown only in the final 8 minutes (concept and price module), after the problem has been explored without priming.
- Interviews are written up within 24 hours using the note template, and coded with the tag set in the guide.

### 3.5 Synthesis and outputs

- **Weekly synthesis session** (60 minutes): update the tag counts, the pain ranking and the hypothesis tracker (section 10).
- **A pain counts only when the interviewee describes a specific past instance** ("last month I…"). General complaints are tagged separately.
- **Outputs by day 60:** a pain ranking per segment with counts; a spend map (what people paid for in the last 12 months); a list of switching triggers; a ranked segment recommendation; three to five verbatim, consented quotes per top pain.

### 3.6 B2B partner discovery

| Partner type | Target organisations (from the research) | What we need to learn | Commitment we ask for |
|---|---|---|---|
| State nurse-recruitment agencies | NORKA Roots, ODEPC (Kerala), TOMCOM (Telangana) | How German training is procured today, who decides, budget per candidate, pass-rate pain, procurement rules | A pilot conversation leading to a letter of intent (LOI) |
| Private recruiters | Border Plus / Onea Care, TERN / Rekruut and others | Cost per candidate to B2, drop-out and failure rates, what they would pay per pass | **LOI with a named budget owner and a seat count** |
| Government programme contacts | Triple Win (BA/GIZ) contacts | Whether a supplementary tool is allowed and fundable | Introduction to the procurement route |
| Private German institutes | 3–5 institutes across Kochi, Chennai, Bengaluru, Delhi | Teacher shortage, homework and speaking practice gaps, willingness to bundle | Pilot with one class (paid or revenue share) |
| Study-abroad consultancies | upGrad Study Abroad and 1–2 peers | German as an upsell, referral economics | Referral agreement in principle |

**Rule:** an LOI counts only if it names a budget owner, an approximate seat count and a price range or a pilot fee. A friendly email does not count.

---

## 4. Competitor testing checklist

**Purpose:** experience the alternatives exactly as a learner would, to find real gaps and to set the bar DeutschAI must beat. The team buys plans as ordinary customers, respects each service's terms of use, and records **its own** observations. These are product evaluations by the team, not customer feedback.

### 4.1 Products to test

| Group | Products |
|---|---|
| Mass apps | Duolingo (free and Super), Babbel, Busuu (Premium and Premium Plus) |
| Live classes | Lingoda (trial or one month), one Goethe-Institut India course demo or info session, two private institutes' trial classes (online) |
| AI-native | ChatGPT voice, Gemini Live, Praktika, Talkpal (whichever offer German at test time) |
| Tutors | One Preply and one italki German tutor lesson at median price |
| Free and institutional | DW Learn German (Nicos Weg), Goethe free practice materials (Übungssätze), vhs-Lernportal |
| Community | Two of the largest Indian Goethe/telc Telegram groups (as observers, with moderator consent) |

### 4.2 Standard test kit (prepared in week 1)

- **Writing set:** 20 short texts (A1 form/message, B1 email, B1 forum post) written by **real learners who consent** (recruited from interviews or a partner institute, with permission), each annotated by two teachers with the full list of errors. No texts are invented to look like learner writing.
- **Speaking set:** 30 recordings of B1-style answers from consenting Indian learners across Hindi, Malayalam, Tamil and Telugu first languages, with teacher transcripts.
- **Scenario scripts:** "I have a Goethe B1 exam in 6 weeks; I'm weak in Sprechen", "I'm a nurse and need B2", "I failed Schreiben once".

### 4.3 Checklist (score each item 0–3 per product: 0 absent, 1 weak, 2 adequate, 3 strong)

| Area | Check | How to test |
|---|---|---|
| **Exam fidelity** | Offers practice in the actual Goethe/telc/ÖSD task formats and timings | Look for exam modes; compare against official model tests |
| | Gives a readiness signal per exam module | Complete available practice; record what is reported |
| | Explains pass rules and exam-day conditions | Search help pages and in-app content |
| **Writing feedback** | Detects the teacher-annotated errors in the writing set (recall) | Submit the 20 texts; count detected vs annotated |
| | Avoids changing correct text (over-correction) | Count unnecessary edits |
| | Explains errors correctly; explanation available in Hindi or Malayalam | Two teachers rate explanations |
| **Speaking feedback** | Transcribes Indian-accented German accurately | Play the 30 recordings; compute word error rate vs teacher transcripts |
| | Gives feedback on task completion, not only pronunciation | Inspect output |
| **German-specific teaching** | Diagnoses gender → case → ending errors as a chain | Submit texts with known gender-caused case errors |
| **Price and terms** | Price in INR; free tier depth; renewal reminders; cancellation steps; refund ease | Buy, then cancel; count taps; request a refund where allowed |
| **India fit** | Indian languages; Indian payment methods (UPI); works on a mid-range Android phone on 4G | Use a reference device |
| **Trust** | Clear affiliation statements; no guarantee claims; visible teacher involvement | Read marketing pages and terms |
| **Engagement** | Daily habit mechanics; how they feel after 7 days of use | Two team members use each for 7 days and keep a diary |

### 4.4 Outputs and decision use

- A comparison table (scores and notes) and a short "bar to beat" per area by **day 45**.
- **Decision input:** if two or more competitors score 3 on exam fidelity *and* writing feedback for the MVP exams, the differentiation assumption fails, and the exam-prep positioning is re-examined (section 12.4).

---

## 5. Landing-page experiment

### 5.1 Design

Three honest landing pages, one per value proposition. Each states plainly that DeutschAI **is being built**, is **not affiliated** with Goethe, telc or ÖSD, and guarantees nothing.

| Page | Audience | Headline (draft, to be tested) | Primary call to action |
|---|---|---|---|
| **LP-A: Nurse track** | Nurses heading to Germany | "From A1 to the B2 your nursing visa needs, with speaking practice every day and mock exams checked by examiners" | Join the waitlist; reserve the founding price |
| **LP-B: B1 exam prep** | Anyone with a B1 exam ahead, including re-sits | "Pass your Goethe or telc B1 the first time: exam-format speaking and writing practice with feedback in Hindi, Malayalam or English" | Join; reserve |
| **LP-C: Spouse and professional A1–B1** | Spouses who need A1; Opportunity Card points-route applicants | "Get the German certificate your visa route needs, at your pace, for less than one classroom level" | Join; reserve |

**Each page has the same structure:** headline, three benefits, how it works (three steps), honest status ("in development; founding members get early access"), price block, FAQ (affiliation, refunds, data), and a sign-up form.

**Sign-up form fields (minimum necessary):** first name; WhatsApp number or email (the person chooses); route; target exam and approximate date; current level; preferred explanation language; city; device (Android or iPhone). Consent checkboxes for (1) being contacted about DeutschAI and (2) optional research interviews, each separate and unticked by default.

**Reservation ("pre-order") step:** a refundable **₹499 deposit** that reserves a founding-member discount. Copy states: fully refundable at any time before launch, refunded automatically if DeutschAI does not launch by a stated date, and no further charge without a new purchase. Payment goes through an Indian payment gateway's hosted page; DeutschAI never handles card or UPI details. Legal review of the deposit terms is required before the step goes live (section 14).

### 5.2 Traffic

| Source | Use | Notes |
|---|---|---|
| Google Search ads | High-intent keywords (for example "Goethe B1 exam preparation", "German for nurses Kerala", "A1 German for spouse visa") | Primary source for intent measurement |
| Meta ads (Instagram, Facebook) | Interest and lookalike audiences | Measures cheaper, colder traffic |
| YouTube German-teacher creators | 1–2 paid or affiliate mentions | Tests the creator channel |
| Communities | Telegram and WhatsApp groups, only with moderator permission | Organic; tracked with UTM links |

**Planned spend:** about ₹2.4 lakh in total (about ₹80,000 per page), split 60% search, 30% Meta, 10% creators. This is a planning estimate; actual click costs are unknown and are themselves a result.

### 5.3 Metrics and minimum samples

| Metric | Definition | Minimum sample before judging |
|---|---|---|
| Sign-up rate | Completed sign-ups / unique visitors from paid targeted traffic | **≥ 800 unique paid visitors per page** (gives about ±1.5 percentage points precision around 5%) |
| Reservation rate | ₹499 deposits / unique visitors | Same as above |
| Cost per sign-up | Ad spend / sign-ups, per channel | ≥ 50 sign-ups per channel before comparing channels |
| Message preference | Sign-up rate by page | All three pages at minimum sample |
| Refund-request rate | Deposit refunds requested / deposits | ≥ 20 deposits |

### 5.4 Thresholds (pre-registered)

| Result per page | Decision |
|---|---|
| Sign-up rate ≥ 5% **and** reservation rate ≥ 1% | **Continue:** the proposition and audience show demand |
| Sign-up rate 2–5% or reservation rate 0.5–1% | **Change:** rewrite the headline and offer once, rerun at the same minimum sample |
| Sign-up rate < 2% **and** reservation rate < 0.5% after one rewrite | **Stop** this proposition as a lead offer |
| Cost per sign-up > ₹400 on every channel | Flag acquisition-cost risk (section 11, R5) regardless of conversion |

### 5.5 What this test cannot tell us

Sign-ups and deposits show interest at a moment, not retention or learning value. Landing-page traffic bought with ads is also not the same as the organic and partner channels the business would rely on. Results feed the go/no-go gate only together with the concierge and interview evidence.

---

## 6. Waitlist strategy

### 6.1 Goals

Build a **segmented, engaged** list of real candidates: the recruitment pool for the concierge pilot and betas, a channel for repeat measurement, and an early community. List size is a vanity metric; **engagement and conversion** are what count.

### 6.2 Mechanics

| Element | Design |
|---|---|
| **Opt-in** | Double opt-in: a confirmation message on the chosen channel (WhatsApp Business or email). Only confirmed sign-ups count. WhatsApp messages only to people who opted in, using approved templates |
| **Segmentation** | Tag by route, exam, date, level, language, city and device (from the form). Every message and offer is segment-specific |
| **Founding-member offer** | Depositors get a founding price and first access to betas. The offer is honest: no fake scarcity counters, no invented "spots left" |
| **Referral** | Each confirmed member gets a personal link. Referrals that confirm move the referrer up the beta queue. Capped at 10 counted referrals per person to discourage gaming |
| **Value while waiting** | A weekly message with one genuinely useful exam tip (for example "the three B1 Sprechen tasks and how they are timed"), written by a certified teacher. Measures engagement and builds trust |
| **Micro-surveys** | Two short surveys (weeks 5 and 9): the pricing survey (section 7.2) and a feature-ranking survey |
| **Hygiene** | Easy unsubscribe in every message; members inactive for 6 weeks are asked once whether to stay; no re-adding |

### 6.3 Waitlist health metrics

| Metric | Healthy (continue) | Warning (change) | Unhealthy (stop investing in the list) |
|---|---|---|---|
| Confirmation rate (double opt-in) | ≥ 60% | 40–60% | < 40% |
| Weekly message open or read rate | ≥ 40% | 20–40% | < 20% for 3 consecutive weeks |
| Survey completion (of confirmed members) | ≥ 25% | 10–25% | < 10% |
| Members who refer at least one confirmed person | ≥ 10% | 3–10% | < 3% |
| Unsubscribe rate per message | < 2% | 2–5% | > 5% |
| Beta invite acceptance (when invited) | ≥ 40% | 20–40% | < 20% |

**Target size by day 90 (hypothesis, not a success criterion by itself):** about 1,500 confirmed members across segments, with at least 300 nurses, 400 B1 candidates and 200 A1 spouse/professional candidates.

---

## 7. Pricing validation experiment

Pricing is tested with four methods, from weakest to strongest evidence. **Decisions rely mostly on the two behavioural methods (7.3 and 7.4).**

### 7.1 Price points under test (from the research)

| Offer | Price hypothesis | Benchmark |
|---|---|---|
| Exam Prep monthly | ₹699 | Babbel ₹1,249/month; Busuu ₹305–719 |
| Exam Prep annual | ₹4,999 | Babbel ₹7,200/year; Busuu ₹909–4,699 |
| Level Pass (one level + exam track, no auto-renewal) | ₹7,999–11,999 | Goethe ₹28,500–35,000 per level; private institutes ₹11,000–25,000 per level |
| Human mock oral (add-on) | ₹1,499–2,499 | Preply median about ₹2,550 per lesson |
| B2B per learner (A1→B1, blended) | ₹12,000–20,000 | Goethe classroom route ₹85,500–96,000 to B1 |

### 7.2 Survey (stated preference): Van Westendorp + Gabor-Granger

- **Who:** confirmed waitlist members, **minimum 300 completed responses**, with at least 80 in each of the three main segments.
- **Van Westendorp questions** for the Level Pass and the annual plan (too cheap to trust, a bargain, getting expensive, too expensive). Output: the acceptable price range per segment.
- **Gabor-Granger ladder** for the Level Pass: ₹5,999 / ₹7,999 / ₹9,999 / ₹11,999 / ₹13,999, shown in random starting order. Output: a stated demand curve.
- **Threshold:** the hypothesis passes if the acceptable range includes **₹4,000–6,000 for the annual plan** and **₹8,000–12,000 for the Level Pass** (the research's Phase 0 KPI).
- **Caution:** stated willingness to pay overstates real payment. These results set the arms of the behavioural tests; they do not decide prices on their own.

### 7.3 Landing-page price display (behavioural, directional)

- Visitors are randomly shown one of three Level Pass founding prices: **₹6,999, ₹9,999 or ₹12,999** (the deposit is ₹499 in every arm).
- **Measure:** deposit rate per arm among visitors who reach the price block.
- **Honesty rule:** everyone who reserves is later offered the **lowest** price shown in any arm. This is stated in the FAQ before anyone pays.
- **Power limitation:** with the planned traffic, each arm gets only a few hundred price-block viewers, which can detect large differences only (for example 1% vs 3%). The result is directional and is never used alone.

### 7.4 Concierge paid offers (behavioural, strongest)

Real services for real money (details in [BETA_LAUNCH_PLAN.md](BETA_LAUNCH_PLAN.md), Stage 0):

| Concierge offer | Price arms | What it measures |
|---|---|---|
| **Mock Sprechen session** (examiner-run mock oral with a written rubric report) | ₹999 vs ₹1,499 vs ₹1,999, offered to different waitlist cohorts | Willingness to pay for the human checkpoint |
| **4-week Exam Sprint** (study plan, weekly mock writing with teacher-checked feedback, two mock orals, WhatsApp check-ins) | ₹2,999 vs ₹4,499 | Willingness to pay for a readiness package; a proxy for the Level Pass |

**Thresholds (pre-registered):**
- Conversion from invited, qualified waitlist members to paid ≥ 10% at one or more arms → **continue**; the highest arm that reaches 10% sets the price band.
- Best arm at 5–10% → **change**: test a lower price and a different package framing.
- < 5% at every arm, after ≥ 150 qualified invites → **stop**: the consumer price hypothesis fails; re-examine pricing and the B2B-first option.

### 7.5 B2B pricing

In every partner conversation, test three structures: per seat (₹12,000–20,000 per learner), per pass (a fee only when a learner passes the target module), and a pilot fee (fixed price for a 50-seat pilot). Record each partner's reaction and any number they volunteer. A price counts as validated only when it appears in an LOI.

---

## 8. MVP validation criteria

The MVP is validated in two stages: **before building** (with the concierge pilot and a clickable prototype) and **after building** (closed beta and launch). This plan covers stage 1 in full and sets the criteria for stage 2.

### 8.1 Stage 1: pre-build validation (within the 90 days)

The concierge pilot delivers the product's core promise **by hand**: a study plan, exam-format mock writing and speaking, and feedback. AI drafts the writing feedback, and a teacher checks and corrects every draft before it is sent. Learners are told this in plain words ("feedback prepared with AI assistance and checked by a certified teacher"). This shows whether learners value the outcome **and** how often the AI is wrong, without building the product.

| Criterion | Measure | Pass threshold | Minimum sample |
|---|---|---|---|
| **Paid pilot uptake** | Paying pilot learners | ≥ 30 paying learners (research KPI) | 150 qualified invites |
| **Engagement** | Pilot learners who complete ≥ 3 of 4 weekly writing tasks | ≥ 60% | 30 learners |
| **Perceived value** | Learners answering "very disappointed" to "How would you feel if you could no longer use this service?" | ≥ 40% (directional only at this sample size) | 30 learners |
| **AI-draft accuracy** | Share of AI-drafted corrections and explanations that the teacher accepts unchanged | ≥ 80% accepted unchanged (guides PRD thresholds of ≥ 90%) | 200 texts |
| **Over-correction** | AI edits the teacher removes as unnecessary | ≤ 15% of AI edits | 200 texts |
| **Speech recognition** | Word error rate of the candidate speech recogniser on consenting pilot learners' B1-style answers | ≤ 20% (stage 1), with ≤ 15% the PRD launch target | 150 recordings across ≥ 3 first languages |
| **Teacher time per text** | Median minutes to check an AI draft vs writing feedback from scratch | Checking ≤ 50% of from-scratch time | 100 texts |
| **Result reporting** | Pilot learners with a past exam date who report their real result | ≥ 50% | All pilot learners whose exam falls in the window |
| **Prototype usability** | Testers who complete placement → plan → first exam task in a clickable prototype without help | ≥ 80% task success | 15 usability sessions |

### 8.2 Stage 2: post-build validation (after the gate; for the record)

These come from the PRD and apply once the MVP exists:
- closed beta of ≥ 500 learners for ≥ 2 weeks with ≥ 99.5% crash-free sessions;
- AI quality gates met on gold sets, including fairness across first languages;
- leading indicators at day 30 (activation ≥ 35%, D7 retention ≥ 20%) and lagging indicators by month 3–6 (D30 retention ≥ 8%, free-to-paid ≥ 4%, refunds < 5%, NPS ≥ 40);
- mock-to-real calibration (ρ ≥ 0.7) once ≥ 200 verified results exist per exam module.

---

## 9. Beta user recruitment plan (summary)

Full plan: [BETA_LAUNCH_PLAN.md](BETA_LAUNCH_PLAN.md).

| Stage | When | Size | Recruited from | Purpose |
|---|---|---|---|---|
| **Stage 0: concierge pilot** | Weeks 5–12 of this plan | 30–50 paying learners | Interviewees (with consent), waitlist depositors, partner-institute classes | Willingness to pay, value of feedback, AI-draft accuracy, first calibration data |
| **Stage 1: prototype and Wizard-of-Oz beta** | After a "go" or "change" decision; about weeks 14–22 | 100–150 learners | Waitlist (segment quotas), a recruiter cohort, one partner institute | Core-loop usability, weekly retention, feature value ranking |
| **Stage 2: MVP closed beta** | Before public launch | ≥ 500 learners for ≥ 2 weeks | Waitlist, sponsor cohorts, creators | PRD launch gates |

**Recruitment quotas for every stage:** at least 30% nurses, 30% B1 candidates and 20% A1 candidates; at least three first languages; at least 70% Android; at least 20% outside metros; adults only.

---

## 10. Product-market-fit hypotheses

### 10.1 Hypotheses with tests

Each hypothesis has a metric, a pre-registered threshold, a test and a decision date. **Status at 3 December 2026: all untested.**

| ID | Hypothesis | Metric and threshold | Test | Decide by |
|---|---|---|---|---|
| H1 | Exam-bound Indian adults rank exam readiness (speaking or writing) among their top two German-learning pains | ≥ 60% of learner interviewees (n ≥ 60), counted only with a specific past instance | Interviews | Day 60 |
| H2 | They already spend money on German preparation | ≥ 50% of interviewees spent ≥ ₹5,000 on German classes, tutors, apps or exam re-sits in the last 12 months | Interviews (spend map) | Day 60 |
| H3 | An exam-readiness offer converts targeted traffic | Sign-up ≥ 5% and deposit ≥ 1% on at least one landing page (≥ 800 visitors) | Landing pages | Day 75 |
| H4 | Learners pay for exam-format feedback before any software exists | ≥ 30 paying concierge learners; ≥ 10% conversion of qualified invites at one or more price arms | Concierge pilot | Day 84 |
| H5 | Human mock orals are worth ₹1,499 or more | ≥ 30% of pilot learners buy at least one mock oral at ≥ ₹1,499 | Concierge pilot | Day 84 |
| H6 | Price band: annual ₹4,000–6,000 and Level Pass ₹8,000–12,000 are acceptable | Van Westendorp range includes both (n ≥ 300) | Survey | Day 70 |
| H7 | A non-learner payer exists | ≥ 1 LOI with budget owner, seat count and price (target 2–3) from ≥ 10 organisations | Partner discovery | Day 89 |
| H8 | Nurses outside free state programmes are a reachable paying group | ≥ 5 of 15 nurse interviewees pay privately or via a private recruiter who charges them, **and** LP-A deposit rate ≥ 1% | Interviews + LP-A | Day 75 |
| H9 | AI-drafted feedback is accurate enough to cut teacher time | ≥ 80% of AI drafts accepted unchanged; checking time ≤ 50% of from-scratch time | Concierge pilot | Day 84 |
| H10 | First-language explanations influence choice | ≥ 40% of pilot learners choose Hindi, Malayalam, Tamil or Telugu feedback when offered; ≥ 30% of interviewees name it unprompted or rank it top 3 | Concierge + interviews | Day 84 |
| H11 | Acquisition can be affordable | Cost per confirmed sign-up ≤ ₹250 on at least one scalable channel | Landing pages | Day 75 |
| H12 | Learners stay engaged with a deadline-driven plan | ≥ 60% of pilot learners complete ≥ 3 of 4 weekly tasks | Concierge pilot | Day 84 |

### 10.2 What would count as problem–solution fit by day 90

At least **H1, H3 or H4, H6, and H7** pass, and H9 does not fail. Even then, the correct statement is "**early evidence of problem–solution fit in [segment]**", not product-market fit.

### 10.3 What would count as product-market fit later (after launch, not in this plan)

All of these, sustained for two consecutive months, in at least one segment:
1. **Sean Ellis test:** ≥ 40% of active paying users (n ≥ 40) "very disappointed" without DeutschAI.
2. **Retention:** the D30 retention curve flattens at ≥ 8–10%, and month-2 paid retention ≥ 60%.
3. **Outcome:** ≥ 80% of learners rated "ready" pass the target module (n ≥ 200 verified results per module).
4. **Pull:** ≥ 30% of new paying users come from referral, organic search or partners rather than paid ads.
5. **Economics:** CAC payback ≤ 3 months for B2C, or a repeat order from at least one B2B sponsor.

---

## 11. Key business risks

| ID | Risk | Likelihood | Impact | Early warning signal | Test in the 90 days | Stop or change trigger |
|---|---|---|---|---|---|---|
| R1 | **Free routes absorb the best-funded nurses.** NORKA Triple Win trains nurses to B2 free with a stipend | High | High | Most nurse interviewees are in free programmes and see no need for extra tools | Nurse quotas by programme type; recruiter interviews | H8 fails → nurses become a B2B-only segment, or are deprioritised for B1 exam candidates |
| R2 | **Price sensitivity** makes B2C revenue too small | High | High | Van Westendorp ranges below ₹4,000/year; concierge conversion < 5% | Sections 7.2–7.4 | All consumer price tests fail → B2B-first model or stop |
| R3 | **Free incumbents are "good enough"** (Duolingo free to B2, Airtel-bundled Super, ChatGPT voice) | Medium | High | Interviewees say free apps plus YouTube cover their needs; competitor testing finds strong exam modes | Interviews; competitor checklist | ≥ 2 competitors score 3 on exam fidelity and writing feedback → re-examine positioning |
| R4 | **AI feedback is not accurate enough** for German and Indian accents | Medium | High | Teacher acceptance of AI drafts < 70%; speech-recognition WER > 25% | Concierge measurements (H9, 8.1) | Below the stop line → teacher-led hybrid model with AI as a tool; rework the cost model |
| R5 | **Acquisition is too expensive** | Medium | High | Cost per sign-up > ₹400 on every channel | Landing pages | H11 fails → partner-led and creator-led acquisition only; revise the B2C plan |
| R6 | **Certifier or legal objection** to exam-format replication or naming | Low–medium | High | Legal advice flags trademark or copyright exposure | Legal review, weeks 1–6 | Material risk → change naming and positioning, or seek licensing before build |
| R7 | **B2B sales cycles are too slow** (government procurement) | High | Medium | Partners interested but no budget owner or procurement path | Partner discovery | No LOI by day 89 → B2C-first with B2B as upside, or extend the gate once by ≤ 30 days |
| R8 | **Migration policy changes** reduce demand | Medium | High | Visa or quota announcements; falling vacancies | Desk monitoring weekly | Material policy change → re-weight segments |
| R9 | **Trust deficit** (post-Byju's, recruitment fraud) blocks deposits | Medium | Medium | Low deposit rate despite good sign-up rate; refund requests; trust objections in interviews | Landing pages; interviews | Deposit rate < 0.5% with sign-up rate ≥ 5% → test trust signals (teacher faces, refund-first copy, no deposit) |
| R10 | **Voice costs** break the price model | Medium | Medium | Vendor quotes imply > 30% AI cost at the target voice allowance | Vendor pricing review | Above 30% → text-first product with small voice allowances |
| R11 | **Content production capacity** (teachers, reviewers, examiners) cannot meet the MVP scope | Medium | High | Fewer than 6 qualified teachers/examiners willing to work at planned rates | Teacher interviews; concierge staffing | Cannot staff the concierge pilot → reduce MVP content scope before any build |
| R12 | **Founder bandwidth:** discovery, pilot, partner sales and legal at once | High | Medium | Weekly plan slips two weeks running | Weekly review | Two consecutive slipped weeks → cut lower-priority experiments (section 13.4) |

---

## 12. Decision rules: continue, change or stop

### 12.1 General rules

1. **Three outcomes only:** *Continue* (invest as planned), *Change* (modify and retest once, with a new pre-registered threshold), *Stop* (remove from scope; record why).
2. **One change per item.** A feature, segment or offer that lands in "change" twice in a row is **stopped** unless new evidence justifies a third test in writing.
3. **Minimum samples first.** Below the minimum sample the outcome is "inconclusive". Each item may be extended once, for at most 30 days.
4. **Behaviour beats opinion.** Where stated and behavioural evidence disagree, the behavioural result decides.
5. **Decision owners:** the founders decide, after a written recommendation from the validation lead. Every decision is logged (section 15.3).

### 12.2 Venture-level gate (5 March 2027)

These are the research report's Phase 0 KPIs, kept as pre-registered:

| KPI | Threshold |
|---|---|
| K1: learner interviewees ranking exam readiness or speaking among their top two pains (H1) | ≥ 60% |
| K2: landing-page sign-up / deposit rate on targeted traffic (H3) | ≥ 5% / ≥ 1% |
| K3: acceptable price range includes ₹4,000–6,000/year and ₹8,000–12,000 Level Pass (H6) | Yes |
| K4: paying concierge learners (H4) | ≥ 30 |
| K5: B2B letters of intent (H7) | ≥ 1 |

| Gate outcome | Rule | Next step |
|---|---|---|
| **Go** | ≥ 3 of 5 KPIs met, **including K5**, and no "stop" result on AI-draft accuracy (H9) | Start the Stage 1 beta and MVP planning, scoped by the segment and feature decisions below |
| **Change** | 3 of 5 met **without** K5; or ≥ 3 met but H9 is in its "change" band | Adjust the segment or model (for example B2C-only, or a teacher-led hybrid) and run a focused 30–45-day follow-up before any build |
| **Stop or pivot** | ≤ 2 of 5 KPIs met, or K4 and K3 both fail | Do not build the MVP. Write up what was learned; consider a pivot (for example a teacher-tools product for institutes) or stop |

### 12.3 Feature-level rules

The features below are the PRD's highest-value or highest-risk bets. Each can be tested before any build.

| Feature (PRD ref) | Pre-build test | Continue if | Change if | Stop if | Min. sample |
|---|---|---|---|---|---|
| **Exam-format mocks** (F-EXM-2) | Concierge mock writing and speaking usage; interview ranking | ≥ 60% of pilot learners complete ≥ 3 of 4 weekly mocks, and ≥ 50% of interviewees rank exam-format practice top 2 | 40–60% completion | < 40% completion **and** low interview ranking | 30 pilot learners; 60 interviews |
| **AI writing correction** (F-WRT-2) | Teacher acceptance of AI drafts in the pilot | ≥ 80% accepted unchanged; over-correction ≤ 15% | 65–80% accepted: add human review in the MVP for B1 tasks | < 65% accepted: no AI-only correction at MVP; teacher-reviewed feedback only | 200 texts |
| **AI speaking feedback** (F-SPK-1/3) | WER on pilot recordings; learner use of speaking feedback | WER ≤ 20% across all tested first languages | WER 20–30%, or a gap > 5 points between groups: text-first speaking, transcript confirmation, no scores for affected groups | WER > 30% overall: remove scored AI speaking feedback from the MVP; human mock orals only | 150 recordings, ≥ 3 first languages |
| **Human mock-oral checkpoint** (F-EXM-6) | Paid uptake in the pilot | ≥ 30% buy ≥ 1 at ≥ ₹1,499 and examiner cost ≤ 60% of price | 15–30%: bundle into the Level Pass instead of selling separately | < 15% at every price arm | 30 pilot learners; 3 price arms |
| **AI tutor (open conversation)** (F-TUT-1/2) | Interview ranking vs other features; competitor testing | Ranked top 3 by ≥ 40% of interviewees **and** competitors' tutors fail the exam-fidelity check | Ranked top 3 by 20–40%: keep as a supporting feature, cut voice to the minimum | Ranked top 3 by < 20%: defer to R1.1 | 60 interviews |
| **First-language explanations** (F-CRS-2) | Choice of feedback language in the pilot; interviews | ≥ 40% choose an Indian language | 20–40%: keep English plus one Indian language at MVP | < 20%: English-only MVP; revisit later | 30 pilot learners |
| **Gender–case root-cause diagnosis** (F-GRM-3) | Teacher annotation of pilot texts: share of case and ending errors caused by wrong gender | ≥ 30% of case and ending errors trace to gender, and teachers rate the explanation useful | 15–30%: ship as part of general grammar feedback, not as a headline feature | < 15%: drop as a differentiator | 200 texts |
| **Readiness score** (F-EXM-4) | Interview reaction to a sample readiness report; pilot learners' use of it | ≥ 60% of pilot learners say the report changed their study or booking decision | 30–60%: simplify the report | < 30%: replace with a plain progress report | 30 pilot learners |
| **Level Pass pricing** (F-SUB-2) | Choice between pass and subscription in the survey and deposits | ≥ 35% of depositors and survey respondents prefer the one-time pass | 15–35%: keep as a secondary offer | < 15%: subscription-only | 300 survey responses; ≥ 50 deposits |
| **Sponsor portal** (F-B2B) | Partner discovery | ≥ 1 LOI that requires progress reporting | Interest without an LOI: replace the portal with manual monthly reports at MVP | No partner interest from ≥ 10 organisations: remove from the MVP | 10 organisations |
| **Nurse B2 Pflege track** (F-CRS-7) | Nurse interviews; LP-A results; recruiter interviews | H8 passes and ≥ 1 nurse-recruiter LOI | H8 passes without an LOI: keep B2 Pflege in R1.1 for self-paying nurses only | H8 fails: move B2 Pflege to R2 | 15 nurse interviews; LP-A at 800 visitors |
| **Streaks and gamification** (F-GAM-1/3) | Not testable meaningfully before build | — | — | — | Decide in the Stage 1 beta |
| **iOS at launch** (F-PLT-5) | Device share among paying pilot learners and depositors | ≥ 30% of payers use iPhones: move iOS into the MVP | 15–30%: keep iOS in R1.1 | < 15%: iOS after R1.1 | 50 payers or depositors |

### 12.4 Segment-level rules

| Segment | Continue as a launch segment if | Change if | Stop for launch if |
|---|---|---|---|
| B1 exam candidates (P6) | H1 holds for this segment and LP-B passes | One of the two passes | Both fail |
| Nurses (P4) | H8 passes | Only recruiter interest (B2B-only path) | No self-pay and no recruiter budget |
| A1 spouse / professional (P3, P6) | LP-C passes and ≥ 50% of segment interviewees name a date-driven need | LP-C is in the change band | LP-C fails after one rewrite |
| Students (P2) | Not a launch segment; collect interview data only | — | — |

### 12.5 Channel-level rules

A channel is **continued** if its cost per confirmed sign-up is ≤ ₹250 and its sign-ups confirm at ≥ 60%. It is **changed** (new creative or targeting, once) at ₹250–400. It is **stopped** above ₹400, or if confirmation falls below 40%.

---

## 13. 90-day validation plan

**Window:** Monday 7 December 2026 (day 1) to Saturday 6 March 2027 (day 90). **Gate review:** Friday 5 March 2027.
**Calendar notes:** response rates will be lower in weeks 3–4 (Christmas and New Year) and around Pongal/Sankranti (14–15 January) and Republic Day (26 January). Goethe India exam fees rise from January 2027; this is useful context for pricing interviews.

### 13.1 Team and budget (planning estimates)

| Role | Time | Responsibility |
|---|---|---|
| Founder A (validation lead) | Full-time | Interviews, synthesis, decision memos |
| Founder B (partnerships and growth) | Full-time | B2B discovery, landing pages, ads |
| Research assistant (bilingual, Malayalam/Hindi) | Part-time, 12 weeks | Recruiting, note-taking, interpreting |
| Certified German teachers (2–3) | Part-time from week 4 | Writing-set annotation, concierge feedback checking |
| Examiner(s) (1–2) | Part-time from week 6 | Mock orals |
| Designer (contract) | About 3 weeks in total | Landing pages, prototype |
| Legal counsel | About 10 hours | Deposit terms, DPDP notices, exam-name use |

| Budget line | Estimate (INR) |
|---|---|
| Paid traffic (section 5.2) | 2,40,000 |
| Interview incentives (about 70 × ₹500) | 35,000 |
| Teacher and examiner fees for the concierge pilot and test kits | 2,00,000 |
| Competitor subscriptions and trial lessons | 25,000 |
| Legal review | 1,00,000–1,50,000 |
| Tools (forms, scheduling, landing-page builder, WhatsApp Business, analytics) | 25,000 |
| Contingency (10%) | 65,000 |
| **Total** | **about ₹6.9–7.4 lakh** (excluding founder time) |

Concierge revenue (for example 30–50 learners × ₹2,999–4,499) offsets part of the pilot cost, but is not counted in the budget.

### 13.2 Week-by-week plan

| Week | Dates | Discovery | Experiments | Pilot and partners | Outputs |
|---|---|---|---|---|---|
| **1** | 7–13 Dec | Finalise screener and guide; recruit the first 15 interviewees | Draft three landing pages; set up analytics and consent | List 25 B2B targets; send first 10 outreach messages; brief legal counsel | Experiment cards for all tests (section 15.1) |
| **2** | 14–20 Dec | 10 learner interviews | Landing pages live with organic traffic only; fix tracking | 3 partner calls; start teacher recruitment | First synthesis; competitor test kit started |
| **3** | 21–27 Dec | 6 interviews (holiday week) | Paid traffic starts at low budget to calibrate click costs | Competitor testing begins (two testers) | Click-cost baseline |
| **4** | 28 Dec–3 Jan | 4 interviews | Deposit step live after legal sign-off | Concierge offer designed; teacher contracts | Legal memo on deposit terms and exam naming |
| **5** | 4–10 Jan | 10 interviews | Full ad budget; pricing survey sent to the waitlist | First concierge invites (price arms) | Waitlist health check |
| **6** | 11–17 Jan | 8 interviews | Message rewrites for pages in the "change" band | First paying pilot learners start; AI-draft checking begins | Mid-point synthesis memo (day 40) |
| **7** | 18–24 Jan | 8 interviews; 3 teacher/examiner interviews | Landing pages continue to minimum samples | 4 partner calls; pilot week 2 | Competitor comparison table |
| **8** | 25–31 Jan | 6 interviews (lapsed learners) | Second waitlist survey (feature ranking) | Pilot week 3; mock orals start | AI-draft accuracy interim report |
| **9** | 1–7 Feb | Remaining interviews to reach quotas | Clickable prototype built from the PRD core loop | Second concierge cohort; LOI drafts sent | Pain ranking by segment (day 60) |
| **10** | 8–14 Feb | Prototype usability sessions (15) | Landing pages reach minimum samples; stop paid traffic | Pilot cohort 1 completes | Landing-page results memo |
| **11** | 15–21 Feb | Follow-up calls with pilot learners | Pricing analysis (survey + deposits + pilot) | LOI negotiations; result-reporting follow-up | Pricing memo |
| **12** | 22–28 Feb | Final synthesis | All experiment results frozen 28 Feb | Pilot cohort 2 completes; final partner asks | Draft gate memo |
| **13** | 1–6 Mar | — | — | — | **Gate review 5 March**; decision log entries; next-phase plan |

### 13.3 Milestones

| Day | Date | Milestone |
|---|---|---|
| 14 | 20 Dec | Landing pages live; ≥ 20 interviews done; legal brief sent |
| 30 | 5 Jan | Deposit step live; ≥ 30 interviews; competitor testing under way |
| 45 | 20 Jan | First paying pilot learners active; competitor table done; mid-point memo |
| 60 | 4 Feb | Interview quotas met; pain ranking and segment recommendation |
| 75 | 19 Feb | Landing-page, pricing-survey and acquisition-cost decisions taken |
| 84 | 28 Feb | Pilot metrics frozen; H4, H5, H9, H10, H12 decided |
| 89 | 5 Mar | Gate review: go, change or stop |

### 13.4 What gets cut first if the plan slips

1. The third landing page (merge LP-C into LP-B).
2. The prototype usability sessions (move to Stage 1).
3. The Meta channel (keep search and communities).
4. The second concierge cohort (keep one cohort of ≥ 30).

**Never cut:** learner interviews to quota, the paid concierge pilot, partner discovery and the legal review. Without them the gate cannot be decided.

---

## 14. Ethics, consent and compliance for validation activities

- **Adults only:** every screener and form confirms the person is 18 or older.
- **Consent:** interview recording, use of quotes, use of learner texts and recordings in test kits, and research follow-up each need separate, explicit consent, recorded with a date. People can withdraw at any time and have their data deleted.
- **Data minimisation (India DPDP Act 2023 and Rules 2025):** collect only the fields in this plan; store them in access-controlled tools; delete raw recordings 90 days after the gate unless the person agreed to longer use.
- **Honest experiments:** pages say the product is in development; no fake scarcity, no fake testimonials, no invented user counts. Any page element that leads to a feature that does not exist says so immediately ("coming soon; join the waitlist").
- **Money:** deposits and pilot payments go through a regulated payment gateway; DeutschAI never handles card or UPI details; refund terms are shown before payment and honoured within 7 days of a request.
- **Non-affiliation and claims:** every page, message and pilot material states that DeutschAI is not affiliated with Goethe, telc, ÖSD or TestDaF, and makes no pass or visa guarantees.
- **AI disclosure:** pilot learners are told that feedback is AI-assisted and teacher-checked.
- **Partner confidentiality:** information shared by B2B partners is kept confidential and used only for this validation.

---

## 15. Templates

### 15.1 Experiment card (complete before each test starts)

| Field | Entry |
|---|---|
| Experiment ID and name | |
| Hypothesis IDs tested | |
| Method | |
| Audience and sample size (minimum) | |
| Metric and exact definition | |
| Continue / change / stop thresholds | |
| Start and end dates | |
| Owner | |
| Cost | |
| Risks and ethics checks | |

### 15.2 Evidence log (empty until validation starts)

| Date | Evidence ID | Source (interview, landing page, survey, pilot, partner) | Hypothesis | Observation (verbatim or measured) | Link to raw data | Strength (behavioural or stated) | Logged by |
|---|---|---|---|---|---|---|---|
| — | — | — | — | *No entries yet. Validation has not started.* | — | — | — |

### 15.3 Decision log

| Date | Item (feature, segment, offer, channel) | Evidence IDs | Outcome (continue / change / stop / inconclusive) | Threshold used | Changed after seeing data? (with reason) | Decided by |
|---|---|---|---|---|---|---|
| — | — | — | *No decisions yet.* | — | — | — |

### 15.4 Hypothesis tracker (update weekly)

| ID | Status (untested / in test / passed / failed / inconclusive) | Current value | Sample so far / minimum | Next action |
|---|---|---|---|---|
| H1–H12 | Untested | — | 0 / see section 10.1 | Start per plan |
