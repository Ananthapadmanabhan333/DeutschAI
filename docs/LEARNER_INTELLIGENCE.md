# Learner intelligence

What DeutschAI knows about each learner, how it decides what to suggest, and how it will test
whether personalised practice actually helps. Built in phase 8; code in
`backend/src/deutschai/modules/insights/`.

## Contents

- [The rule: checked evidence only](#the-rule-checked-evidence-only)
- [What is tracked](#what-is-tracked)
- [The learner model](#the-learner-model)
- [Recommendations](#recommendations)
- [Adaptive practice](#adaptive-practice)
- [The practice experiment](#the-practice-experiment)
- [Simulation study](#simulation-study)
- [API and web app](#api-and-web-app)
- [Tests](#tests)
- [Limits and what is not built](#limits-and-what-is-not-built)

## The rule: checked evidence only

The learner model is built only from results DeutschAI checked:

- answers to exercises that the server scored;
- answers to practice questions, scored the same way;
- word reviews;
- completed lessons.

Some things are never used as evidence:

- free-text answers that await a person;
- unanswered questions;
- anything an AI model said.

The AI tutor's corrections and the writing feedback (phase 9) are AI observations: the model can be wrong and nobody checked
them. They are read separately (`tutor.public.ai_observed_error_categories`) and shown in
their own box: "Noticed by the AI tutor". They never change an estimate or a score. A
recommendation based on them says so in its `basis` (`ai_observation`).

No AI conclusion is stored as a learner fact. The model is computed when asked, from the
source records, so it is always consistent with them and disappears with them.

## What is tracked

| Brief asks for | Where it comes from | Shown as |
| --- | --- | --- |
| Common grammatical mistakes | scored answers by error category; open entries in the mistakes list | "Kinds of mistakes", with estimate and open count |
| Vocabulary weaknesses | review cards (lapses, ease, last ratings) | words "keep slipping", with the reason |
| Exercise accuracy | scored answers, last 30 days against the 30 before | accuracy tiles |
| Learning history | answers, reviews, lessons over time | streak, trends per topic |
| Lesson completion | lesson progress | lessons done, forecast |
| Revision performance | review cards and logs | due words, word strength |
| CEFR level | learner profile | the forecast's range of levels |
| Individual learning goals | target level, exam, exam date, daily goal | forecast and exam check |

## The learner model

`insights/model.py` holds pure functions, so every number can be tested and explained.

### Mastery

Mastery is estimated per grammar topic and per error category. Each scored answer counts with
the weight 0.5^(age / 30 days), so recent answers count more. The estimate is:

```text
estimate = (1 + weighted correct answers) / (2 + weighted answers)
```

This is a Beta estimate that starts at 50% and moves towards the learner's recent accuracy as
evidence grows.

| Status | When |
| --- | --- |
| Not enough evidence | fewer than 3 answers: no percentage is shown |
| Needs work | estimate below 60% |
| Developing | 60% or more, but not yet secure |
| Secure | 85% or more, from at least 5 answers |

Every estimate comes with:

- its confidence (from the weighted number of answers);
- the latest five answers;
- its change over the last 14 days;
- a sentence such as "2 of 7 answers right; recent answers count more, so the estimate is
  33%."

A question's topic is its own grammar topic, or else its exercise's. Questions without one
count towards error categories only.

### Words

A word is weak when any of these hold:

- it was forgotten twice after being learned;
- it was forgotten at the last review;
- it is rated hard so often that its ease has dropped.

It is strong when every card is remembered for three weeks or more. The weakest of a word's
cards (meaning, article) decides.

### Forecast

The forecast counts the published lessons not yet done between the learner's level and their
target level. It divides them by the pace of the last four weeks:

- **Expected date:** from the average pace.
- **Earliest date:** from the best week.
- **Latest date:** from the slower of the worst active week and half the average.

It needs at least two lessons in those four weeks; otherwise it says so and gives no date.
With an exam date, it says whether the learner is on track and how many lessons a week the
exam needs. Levels that have no published lessons yet are named and not counted (today
B1–C2).

## Recommendations

`GET /v1/insights/recommendations` returns at most five suggestions, highest priority first.
Each has:

- a title;
- a reason in one sentence;
- the evidence behind it;
- where it leads;
- its basis: `checked_results`, `your_goals` or `ai_observation`.

| Suggestion | When | Priority |
| --- | --- | --- |
| Set your level | no level in the profile | 95 |
| Review due words | words are due | 90 + due/5 (at most 100) |
| Continue the next lesson, at a pace that fits the exam | behind for the exam date | 86 |
| Practise a weak grammar topic (at most two) | topic needs work, and practice is personalised | 80 + (60% − estimate) × 50 |
| Continue the next lesson | always, if one is left | 60 |
| Do a short practice session | enough questions to practise | 55 |
| Ask the tutor for exercises | the tutor noticed 3+ errors of one kind this month | 40, labelled as an AI observation |

The rules are deliberately simple and visible. Phase 10's evaluation and the experiment below
decide what to change.

## Adaptive practice

A practice session has eight ungraded questions. Both arms of the experiment use the same pool
of questions, chosen in one of two ways.

**The pool.**

- Questions come only from exercises the learner has already submitted, so practice never
  shows a graded exercise's answers before the learner has taken it. Learners with fewer
  than three such questions are told to do a lesson's exercises first.
- Only automatically scored questions are used; free text is left out.

**Personalised practice:**

1. Up to six questions on the learner's **two weakest grammar topics**: needs work first, then
   developing, lowest estimate first, taken in turn.
2. Up to two questions the learner got wrong before, most recent first.
3. The rest at random from the pool.

The simulation found why it must be two topics. With little evidence, almost every topic is
"developing", and practice spread over all of them is nearly as even as random practice.

**General practice:** eight questions at random from the same pool.

**Answers.**

- Every question carries the reason it was chosen, for example "Your estimated mastery of
  Dative after prepositions is 40% (1 of 3 right)" or "You got this wrong on 03 December".
- Answers are scored like exercise answers and show the correct answer and explanation.
  They count as checked evidence for mastery.
- They are not written to the mistakes list or to lesson progress.
- A learner can also practise one topic (`topic_id`) when their practice is personalised.

## The practice experiment

The brief asks whether personalised practice helps more than non-personalised practice.
`insights/experiment.py` holds the design.

- **Arms:** personalised or general practice, 50/50. The arm comes from a hash of the learner
  ID and the experiment name (`practice_personalisation_v1`).
- **Assignment:** the arm is fixed and stored on first exposure, that is, the first time the
  learner opens Progress, the suggestions or practice.
- **Baseline:** stored with the arm. It holds the two weakest topics at that moment, the number
  of answers and the accuracy, so outcomes are never measured against hindsight.
- **What the general arm doesn't get:** topic-targeted practice and "practise this topic"
  suggestions. Everything else is the same for both arms.
- **Primary outcome:** accuracy on graded exercise answers (not practice) on the two baseline
  topics, in the 14 days after assignment. Learners with fewer than three such answers have
  no outcome yet. The report counts how many learners were assigned and how many have an
  outcome.
- **Analysis:**
  - the difference in mean outcome between the arms;
  - a 95% interval and a two-sided p-value (Welch's test, normal approximation).
  - **No conclusion is drawn below 20 learners with an outcome in each arm.**
- **Report:** `GET /v1/admin/insights/experiments/practice`, for staff with
  `insights:read_experiments` (admins). It returns aggregates only, never learner IDs.
- **Switch:** `DEUTSCHAI_PRACTICE_EXPERIMENT_ENABLED`, **off by default**. While it is off,
  every learner gets personalised practice and nobody is assigned. Turn it on only after:
  - the privacy notice tells learners about product experiments (legal review, phase 20);
  - there is enough traffic to reach the sample size below.

**Results: none yet.** There are no real learners. Nothing here shows that personalised
practice helps.

## Simulation study

`python -m deutschai.evals.practice_simulation` runs the real selection, outcome and analysis
code on synthetic learners.

The simulated learners:

- have six topics, each with a true skill between 25% and 90%;
- give four graded answers per topic before the experiment;
- do three practice sessions;
- give three graded answers per topic afterwards.

Each practice question closes an assumed share of the gap to full skill (the learning rate).
**This only tests the experiment's machinery and sample size, under an assumed learning
model. It says nothing about real learners.**

Results, 4 December 2026, 200 runs each:

| Assumed learning per practice question | Learners per arm | Mean difference | Runs with p < 0.05 |
| --- | --- | --- | --- |
| none (A/A check) | 20 / 50 / 100 / 200 | −0.5 to +0.3 points | 6% / 4% / 6% / 4% |
| 4% of the gap | 20 / 50 / 100 / 200 | +7.5 to +8.0 points | 22% / 50% / 70% / 97% |
| 20% of the gap | 20 / 50 / 100 / 200 | +13.3 to +13.9 points | 76% / 100% / 100% / 100% |

What it shows:

- **The analysis is calibrated.** With no real difference it reports one about 5% of the
  time, as it should.
- **Sample size depends on the effect.** If personalised practice helps as much as the
  cautious assumption, about 200 learners per arm with an outcome are needed to detect it
  reliably. With the stronger assumption, about 50.
- **The simulation found a design flaw, now fixed.** The first version spread "personalised"
  practice over every topic that was not yet secure. The simulated difference was then under
  1 point, undetectable at any size. Concentrating on the two weakest topics raised it to
  about 8 points.

## API and web app

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/insights` | the learner model (see below) |
| GET | `/v1/insights/recommendations` | up to five suggestions with reasons and evidence |
| POST | `/v1/practice-sessions` | 201; `{"topic_id"?}`. Errors: `practice_not_available`, `practice_focus_unavailable`, `practice_topic_unavailable` (409) |
| GET | `/v1/practice-sessions` | the ten most recent |
| GET | `/v1/practice-sessions/{id}` | items with reasons; answers shown once answered |
| POST | `/v1/practice-sessions/{id}/items/{item_id}/answer` | `{"response"}`, the same shape as exercise answers |
| GET | `/v1/admin/insights/experiments/practice` | staff: the experiment report |

`GET /v1/insights` returns:

- goals and activity;
- accuracy (last 30 days and the 30 before);
- mastery by topic and by error category;
- open mistakes;
- words;
- the forecast;
- the AI observations (separate);
- whether practice is personalised;
- a note on the evidence used.

Web pages:

- **`/progress`:**
  - "Next for you", with "Why?" showing the evidence and its basis;
  - the goal and forecast;
  - accuracy;
  - grammar topics with estimate, status, trend, latest answers and Practise;
  - kinds of mistakes;
  - words that keep slipping;
  - a separate, dashed "Noticed by the AI tutor" box.
- **`/practice`:** starts a session, optionally for one topic. Each question shows why it was
  chosen.
- **Dashboard:** shows the top three suggestions. Progress is in the navigation.

## Tests

| Suite | What it covers |
| --- | --- |
| `tests/unit/test_insights.py` (24) | <ul><li>mastery: evidence threshold, order, statuses, recency weighting, trend, future answers</li><li>word strength</li><li>forecast: pace, range, exam check, too little activity, done, levels without lessons</li><li>levels and recommendation ranking</li><li>practice selection: weak topics first, earlier mistakes, focus, general, the two weakest topics</li><li>arm balance and stability</li><li>the outcome window</li><li>the comparison: too little data, a real effect, no effect</li><li>the simulation running the real code</li></ul> |
| `tests/integration/test_insights_api.py` (4) | <ul><li>with Postgres: the model from scored answers, with AI observations kept apart and not counted</li><li>practice from done exercises only: shuffled tokens, answers hidden until answered, feeding the model, focus, ownership</li><li>recommendations with their evidence</li><li>the experiment: stored arm and baseline, the general arm without targeting, the staff-only report with aggregates only</li></ul> |
| `apps/web/.../insights.test.tsx` (2) | the practice player (reasons, checking, the score) and recommendations (links, "Why?", basis), with axe checks |

## Limits and what is not built

- **Content tagging limits the model.** Only 25 of the 50 published exercises are linked to a
  grammar topic. Answers to the others count towards error categories and accuracy, but not
  towards any topic. Tagging every exercise is content work for the teacher review.
- **No real experiment data.** The experiment is off by default and needs real learners. Its
  results are the only valid evidence that personalisation helps.
- **No B1–C2 lessons.** Forecasts beyond A2 count only the lessons that exist, and say so.
- **Not in the mistakes list.** Practice answers don't create mistakes-list entries. Tutor
  corrections never do.
- **Fixed rules.** Recommendation priorities are fixed rules, not learned. The mastery model
  is deliberately simple (no item difficulty, no forgetting curve per topic). Both can change
  once real data shows where they are wrong.
- **One query per assigned learner.** The experiment report runs one query per learner. That
  is fine at today's size, but it needs one aggregate query before thousands of learners are
  assigned.
- **No mobile screens.** The mobile Progress and practice screens come in phase 14.
