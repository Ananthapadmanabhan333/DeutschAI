# Performance: load test, query review and web budgets

Phase 19 checks against PRD X-NFR-01 (non-AI screens usable in ≤ 2.0 s at p90 on a
mid-range Android phone over 4G), X-NFR-02 (AI response times) and X-NFR-20 (10× the launch
peak: 5,000 concurrent learners). **All numbers here come from one laptop running the API,
Postgres and Redis locally**; they show relative cost and catch regressions. Capacity for
X-NFR-20 must be measured on the staging stack before launch.

## Load test

`uv run --env-file .env python -m deutschai.loadtest --base-url <api> --users 10,50,100 --seconds 20`
(`backend/src/deutschai/loadtest.py`). Each virtual learner opens what the app loads on its
main screens: profile, app config, courses, today's goal, insights, recommendations, plan,
notifications, review queue and mistakes, pausing up to 0.5 s between pages. It mints HS256
tokens, so it runs only against a local API started with a throwaway signing secret (the
script refuses production settings). Learners are fixed IDs (`loadtest-<n>`), reused on
every run.

Set-up for the numbers below: a separate API process (`uvicorn`, 2 workers, no reload) on the
same machine as Docker Postgres and Redis; 20 seconds per step.

| Learners | Requests/s | p50 | p90 | p99 | Errors |
| --- | --- | --- | --- | --- | --- |
| 10 (before) | 36.6 | 13 ms | 31 ms | 67 ms | 0 |
| 50 (before) | 162 | 32 ms | 119 ms | 399 ms | 0 |
| 50 (after) | 170 | 15 ms | 68 ms | 352 ms | 0 |
| 100 (before) | 129 | 367 ms | 1,065 ms | 2,383 ms | 3 |
| 100 (after) | 153 | 245 ms | 892 ms | 2,009 ms | 4 |

At 100 learners the two local workers are saturated (throughput falls below the 50-learner
run and even the trivial app-config route queues); the errors were client connection errors,
with nothing logged by the server. Heaviest routes at 50 learners (after): insights p90
228 ms, motivation 148 ms, recommendations 118 ms; lightest: review queue and mistakes about
20 ms.

## What was changed

| Change | Effect |
| --- | --- |
| Signing in on each request read first, wrote only when needed: the user row is looked up, and only a new user or a `last_seen_at` older than 5 minutes is written. It used to run an INSERT … ON CONFLICT, an UPDATE and a commit on every request | Two statements and a commit fewer on every signed-in request |
| Plan meters in one go: credits and usage for every kind in two grouped queries | The plan page and support view went from 19 to 7 statements |
| The landing page no longer loads the sign-in client: shared providers imported the API error class through the module that also creates the Supabase client | Landing page JavaScript 354 → 285 KB gzip (−20%) |

Statements per request after the changes (warm): profile 4, courses 3, notifications 3,
review queue 3, mistakes 3, plan 7, recommendations 22, motivation 21, insights 28.

## Query review

Every statement in the profiled routes runs in about 1 ms on the local data; the cost of the
heavy routes is the number of statements and the Python work on their results, not slow
queries. Notes for growth:

- **Motivation and insights read a learner's whole history** to compute streaks, minutes and
  mastery. That grows with each learner's activity. Before the beta reaches months of data,
  either keep per-day totals (a daily rollup table) or cache the snapshot per learner for a
  short time.
- **Dashboard KPIs** scan activity tables by time across all learners; they run only when an
  analyst opens the page. At scale, run them on a read replica or precompute daily.
- Indexes added in phases 17 and 18 cover the hot paths (usage by learner, kind and time;
  credits by learner and kind; events by name and time).

## Web JavaScript budgets

Measured from the production build (`pnpm --filter @deutschai/web build`), gzip, everything a
page loads before it is interactive:

| Page | Size | Budget |
| --- | --- | --- |
| Landing | 286 KB | 300 KB |
| Sign in | 371 KB | 400 KB |
| Overview | 383 KB | 410 KB |
| Progress | 380 KB | 410 KB |
| Plans | 387 KB | 410 KB |

CI checks these after the build (`pnpm --filter @deutschai/web check:bundle`). The largest
shared pieces are React DOM (70 KB), the Supabase client with the typed API client (68 KB)
and form validation (zod, 30 KB). 380 KB on a mid-range 2022 phone over 4G is roughly 1 s to
download and 1 s to parse and run, which leaves little room in the 2.0 s budget; the next
steps are lazy-loading the Supabase client until it's needed for a request and splitting
rarely used dialogs.

## AI response times (X-NFR-02)

Not measured in this phase: it needs live provider keys and is dominated by the providers.
The AI gateway already records the latency of every call (shown on the admin AI usage page); check
those on staging against the targets (first token ≤ 2.5 s, speaking feedback ≤ 8 s, writing
feedback ≤ 15 s at p90).

## Before launch

1. Run the load test against staging with production-sized workers and database, stepping to
   the launch peak and 10× (X-NFR-20), and record the results here.
2. Measure real-device timings on a mid-range Android phone over throttled 4G for the main
   screens (X-NFR-01), web and app.
3. Check AI latencies on staging from the call ledger (X-NFR-02). The admin page shows averages; the targets are p90, so add percentiles to it or query the ledger.
4. Add the daily rollup or snapshot cache for motivation and insights if the staging run shows
   them growing with history.
