# Analytics: launch KPIs, product events, the weekly summary and progress trends

PRD module M11 (ANL-FR-01 to 07, ANL-NFR-01 to 04, X-NFR-19), built in phase 18. Decisions by
the owner:

- **First-party**: events and dashboards live in DeutschAI's own database and admin app. No
  third-party analytics or advertising SDK.
- **Consent**: the launch KPIs come from records the service keeps anyway. Extra product events
  are stored only for learners who allow them.
- **Scope**: P0 only (no general A/B framework, shareable report or predicted ready date yet).
- **Access**: a new **Product analyst** role, plus finance and admin, see the dashboards.

Code: `backend/src/deutschai/modules/analytics` (taxonomy, metrics dictionary, KPIs, consent and
event intake), `modules/engagement/weekly.py` (weekly summary); each module's `public.py` gives
the aggregate facts (`active_user_days`, `learner_signups`, `billing_facts`, `ai_cost_by_user`,
`reports_between`, `latest_calibration`); admin `app/(admin)/analytics`; web and mobile
`lib/analytics.ts`, consent in Settings, the weekly summary card and progress trends.

## Where the numbers come from

| PRD event (ANL-FR-06) | Read from |
| --- | --- |
| Sign-up, onboarding finished | `identity.users`, `identity.learner_profiles` |
| Lesson start and finish | `learning.lesson_progress` |
| AI feature use | `ai.calls` (and each feature's own records) |
| Texts and speaking answers | `writing.submissions`, `speech.attempts` |
| Mock completion | `exams.attempts` |
| Checkout, purchase, cancellation, refund | `billing.checkouts`, `payments`, `subscriptions`, `refunds` |
| Report on an AI answer | `quality.reports` |

These need no extra tracking and no consent beyond using the service; the dashboards read
them through each module's public interface (ADR-001), as counts and per-learner facts, never
content.

**Product events** cover what records can't show. The apps send them only after the learner
allows it (`analytics.consents`; not asked means not allowed):

| Event | Properties |
| --- | --- |
| `onboarding_step_viewed`, `onboarding_step_completed` | `step`: route, level, exam, preferences |
| `feature_opened` | `feature`: courses, grammar, vocabulary, review, tutor, writing, speaking, listening, exams, progress, plan |
| `paywall_viewed` | `surface`: plans_page, plan_page, quota_message |
| `plan_chosen` | `plan_code` |
| `notification_opened` | `kind` (a notification kind code) |
| `quota_message_shown` | `kind` (a usage kind code) |
| `weekly_summary_opened` | none |

Each event also has `occurred_at`, `platform` (web, android, ios) and an optional
`app_version`. **No property can hold free text, audio or contact details**: every string is
an enumerated value or a short lowercase code, unknown properties are refused (`400`), and a
unit test walks the published schema to keep it that way. Events older than 7 days (an offline
phone sending late) are dropped. `POST /v1/analytics/events` takes up to 50 at a time.

### Pseudonymous storage (ANL-NFR-02)

Events carry a random analytics ID (`analytics.subjects`), not the user ID. Only the deletion
cascade and the data export join the two. Deleting an account deletes its subject and events;
**withdrawing consent deletes the events already collected**; the DPDP data export includes
the learner's consent and events.

## Dashboards (ANL-FR-07)

Admin app, Analytics (`analytics:read`: Product analyst, finance, admin). Each opening is
recorded in the audit log (`analytics.view`). Learners only: staff accounts are left out.
Days are India-time calendar days.

- **Launch KPIs** against the PRD section 18 targets (success and stretch), for 7 to 180 days.
- **Funnel**: signed up, finished onboarding, came back on a later day, spoke or wrote, paid.
- **Retention cohorts** by sign-up week: D1, D7, D30.
- **Feature use**: learners active in each area in the period.
- **Product events** (opted-in learners only) and how many learners allowed or declined them.
- **Small groups are hidden**: any figure resting on fewer learners than
  `DEUTSCHAI_ANALYTICS_MIN_GROUP` (default 10, at least 5 in staging and production) shows as
  hidden, so no one can be singled out.

## Metrics dictionary (ANL-NFR-03)

The single source of truth is `modules/analytics/metrics.py`, served at
`GET /v1/admin/analytics/metrics`; a test checks this table lists the same keys. Targets are the
PRD's hypotheses and must be re-based after Phase 0. "Active" means any lesson, exercise,
review, tutor message, text, recording, mock exam or practice answer that day.

| Key | Metric | Definition | Success | Stretch |
| --- | --- | --- | --- | --- |
| `onboarding_completion` | Onboarding completion | Sign-ups in the period who finished onboarding | ≥ 70% | ≥ 80% |
| `activation` | Activation | ≥ 3 lessons and ≥ 1 speaking task or text in the first 7 days, of learners whose first 7 days ended in the period | ≥ 35% | ≥ 45% |
| `d1_retention` | D1 retention | Active the day after sign-up, of learners whose day 1 fell in the period | – | – |
| `d7_retention` | D7 retention | Active on day 7 (sign-up day is day 0), of learners whose day 7 fell in the period | ≥ 20% | ≥ 28% |
| `production_practice` | Production practice | Weekly actives who answered a speaking task or wrote a text in the same 7 days | ≥ 70% | ≥ 80% |
| `ai_report_rate` | AI report rate | Reports closed as Fixed per 1,000 AI answers in the period | ≤ 5 | ≤ 2 |
| `ai_cost_ratio` | AI cost ratio | Estimated AI cost of learners who paid in the period, out of their net revenue (GST out, refunds subtracted); USD converted at `DEUTSCHAI_ANALYTICS_USD_INR` | ≤ 30% | ≤ 20% |
| `checkout_completion` | Checkout completion | Web checkouts paid, of those started in the period | ≥ 60% | ≥ 70% |
| `d30_retention` | D30 retention | Active on day 30, of learners whose day 30 fell in the period | ≥ 8% | ≥ 12% |
| `free_to_paid` | Free-to-paid conversion | Learners with a paid plan now (support grants don't count), of monthly actives | ≥ 4% | ≥ 6% |
| `refund_rate` | Refund rate | Refunds completed, of payments taken in the period (by count) | < 5% | < 3% |
| `mock_calibration` | Mock-to-real calibration | Spearman rho, final mock module score vs reported real score; lowest module of the latest run | ≥ 0.7 | ≥ 0.8 |
| `ready_pass_rate` | Ready-learner pass rate | Reported passes among learners rated ready. Needs the readiness rating kept at exam time (not stored yet) | ≥ 80% | ≥ 90% |
| `nps` | NPS | Paying learners, quarterly survey (outside the product) | ≥ 40 | ≥ 55 |
| `sponsors` | Paying sponsors | From the CRM and the sponsor portal (not built) | ≥ 2 | ≥ 5 |
| `sponsor_cost_per_b1` | Sponsor cost per B1-ready learner | Sponsor portal and finance (not built) | 40% below ₹85,500 | 60% below |
| `cac_payback` | CAC payback | Finance | ≤ 3 months | ≤ 2 months |
| `weekly_actives` | Weekly active learners | Active in the last 7 days | – | – |
| `monthly_actives` | Monthly active learners | Active in the last 30 days | – | – |
| `ai_cost_per_active` | AI cost per monthly active | Estimated AI cost in the last 30 days per monthly active (USD) | – | – |

Notes on the definitions:

- Retention is classic N-day retention: active on exactly day N.
- AI cost comes from the call ledger's price-table estimates, not provider invoices.
- Revenue is web and store payments as recorded; store fees are not subtracted.
- "Reports confirmed as real errors" are those a reviewer closed as Fixed.

## For learners

- **Progress** (ANL-FR-01 to 04): besides mastery, skills, words and the forecast, it now shows
  the most frequent mistake types with their trend (last 14 days against the 14 before) and a
  link to practise them; mock exam results over time, labelled as practice estimates, not
  official results (EXM-FR-11); and this week's plan: minutes against the daily goal and days
  the goal was met.
- **Weekly summary** (ANL-FR-05): every Monday from 09:00 the learner's time, outside quiet
  hours, learners active in the last two weeks get last week in one notification (minutes,
  active days, lessons, texts and spoken answers, days the goal was met) with next week's
  focus (their most frequent mistake type) and the days left to their exam. It opens the
  "Last week" card on Progress. On by default; off in reminder settings. It runs with the
  hourly reminders job. Email is not built (no email provider yet).
- **Settings**: "Help improve DeutschAI" allows or stops product events, with what is and isn't
  collected; a one-time question on the dashboard asks first.

## API

Learners: `GET` and `PUT /v1/me/analytics-consent`, `POST /v1/analytics/events`,
`GET /v1/me/weekly-summary?week=last|current`; `/v1/mistakes/summary` adds `last_14_days` and
`previous_14_days`; reminder settings add `weekly_summary`. Staff: `GET /v1/admin/analytics/dashboard?days=`,
`GET /v1/admin/analytics/metrics`.

## Not built

A/B experiments beyond the practice experiment (ANL-FR-08), predicted ready date with
back-testing (ANL-FR-09), shareable progress report (ANL-FR-10), cohort benchmarks
(ANL-FR-11), weekly summary by email, the ready-learner pass rate (needs readiness kept at
exam time), sponsor metrics (M16), AI evaluation scores on the dashboard (they live in
`AI_EVALUATION_REPORT.md`), and an export to a warehouse or PostHog.
