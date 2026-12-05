# Launch: closed beta, readiness and the go/no-go

Phase 20 prepares DeutschAI for the closed beta and the commercial launch (PRD section 19,
docs/BETA_LAUNCH_PLAN.md stage 2). It adds what the product itself needs to run a beta
(invite codes, in-app feedback, a job scheduler, crash and error reporting, draft legal pages)
and what is needed to deploy it (Terraform, images and a deploy pipeline:
[DEPLOYMENT.md](DEPLOYMENT.md)). **Most launch gates depend on people and evidence the
codebase can't supply; this page tracks them and does not claim them.**

## Launch gates (PRD section 19), 6 December 2026

| # | Gate | Status | What is missing |
| --- | --- | --- | --- |
| 1 | Phase 0 passed | **Not met** | The validation interviews and concierge pilot are planned (docs/VALIDATION_STRATEGY.md), not held |
| 2 | Content complete (A1–B1, two-person reviewed, three explanation languages) | **Not met** | A1–A2 only (24 lessons); no qualified-teacher review yet; B1 not written; lesson explanations in English only |
| 3 | AI quality (section 9.2 thresholds, fairness gap) | **Not met** | Evaluation suites run live on Gemini but await teacher review; no route approved; no fairness measurement across first languages |
| 4 | Exam fidelity (four blueprints signed off, ≥ 4 original mocks each) | **Not met** | Four formats built, none signed off; two A1 papers, unreviewed |
| 5 | Legal sign-off | **Not met** | Privacy policy, terms, refund terms and AI disclosure are drafts (`/privacy`, `/terms`, `/refunds`, `/ai`); questions for the lawyer in [LEGAL_REVIEW.md](LEGAL_REVIEW.md) |
| 6 | Platform quality (beta ≥ 500 learners ≥ 2 weeks, crash-free ≥ 99.5%, no open P0/P1, security test) | **Not met; tooling ready** | Invite codes, feedback queue and crash reporting are built; no staging, no beta, no penetration test yet |
| 7 | Operations ready (≥ 5 examiners, support playbooks, AI-quality queue staffed) | **Partly** | Staff tools exist (AI reports, feedback, mock orals, refunds, support console); no examiners contracted, no playbooks written, nobody staffed |
| 8 | Measurement ready (every section 18 metric computable in a dry run) | **Partly** | Computed from records and tested on seeded data (docs/ANALYTICS.md); the dry run on staging is pending |

Go/no-go: the launch goes ahead only when all eight are met, reviewed by the product owner with
the evidence linked here.

## Closed beta

**Invite codes.** Staff with `beta:manage` (support, administrators) create a code per cohort in
the admin app (Invites): who it is for, a cohort slug such as `kochi-nurses-1`, how many people
may use it, and an optional end date. The code (`ABCD-EFGH-JKMN`, without easily confused
characters) is shown once; only its SHA-256 hash and last four characters are stored. Codes can
be revoked; learners already in keep their access.

**The gate** is the runtime setting **Invite code required** (`beta_invite_required`, Settings in
the admin app; off by default). While it is on, a signed-in learner without a redeemed invite
gets `403 invite_required` from every learner route except `GET /v1/me` (which reports
`access: "invite_required"`) and `POST /v1/me/invite`. The web and Android apps show the
invite screen before onboarding. Staff are never gated. Turning it on later also gates existing
learners who joined without a code; turning it off opens sign-up (the launch). Entering codes is
rate-limited (10 an hour per learner) against guessing.

**Feedback.** Every signed-in screen has **Send feedback** (web: sidebar and menu; Android: Me
tab): what it is about (something doesn't work, a content mistake, an idea, other), a message,
and automatically the page path (never its query string), the app and its version. Support and
AI-quality reviewers (`feedback:triage`) work the queue in the admin app (Feedback): new, in
review, resolved, not actionable, with a team note. Feedback is personal data: it is deleted
with the account and included in data exports.

**Cohorts.** The admin Analytics page shows each invite cohort: learners joined, onboarded,
active and speaking or writing in the last 7 days, hidden below the minimum group size.

## Scheduler

`python -m deutschai.scheduler` (one task in each environment) runs the periodic jobs in UTC:

| Job | When | What |
| --- | --- | --- |
| `reminders` | hourly at :05 | learning reminders and Monday weekly summaries |
| `billing` | hourly at :15 | renewals, expiry, renewal reminders, stale checkouts, reconciliation |
| `recordings` | hourly at :25 | deletes speaking recordings past their 30 days |
| `calibration` | 1st of the month, 02:30 | mock-to-real exam calibration |

Before each run it takes a Redis lock for that job and time slot, so two copies (overlapping
during a deploy) don't both run it; every job is also safe to repeat. Failures are logged
(`job.failed`) and reported to error tracking, and the job runs again at its next slot. A
heartbeat key (`scheduler:heartbeat`) is refreshed every minute for monitoring. Run one job by
hand with `--once <job>`; `--list` prints the schedule. This replaces Celery beat until the
worker setup exists.

## Crash and error reporting

Sentry, **off until a DSN is set**: `DEUTSCHAI_SENTRY_DSN` (API and scheduler),
`NEXT_PUBLIC_SENTRY_DSN` (web and admin, a build argument), `EXPO_PUBLIC_SENTRY_DSN` (Android).
No account exists yet. What is sent is the error, its stack, the route and the app version;
what is never sent is what learners wrote or said:

- the SDKs are configured to collect no user identity, cookies, headers, bodies, query strings
  or local variables;
- a scrubber on every report then removes request bodies, cookies, query strings, auth headers
  and the user, and drops console and input breadcrumbs (tested in each app).

The browser SDK loads only when a DSN is set, in its own chunk (the landing page grew by 1 KB).
The Content-Security-Policy allows the DSN's host only when one is set. On Android, release
sessions give the **crash-free rate for launch gate 6**.

**Source maps (web and admin).** The image build uploads the browser source maps to Sentry and
then deletes them, so reports show readable stack traces and the maps are never served
(`scripts/upload-sourcemaps.sh`). It runs only when the build has the BuildKit secret
`sentry_auth_token` and the `SENTRY_ORG` and `SENTRY_PROJECT` build arguments (the deploy
workflow passes `secrets.SENTRY_AUTH_TOKEN`, `vars.SENTRY_ORG` and `vars.SENTRY_PROJECT_WEB`);
otherwise no maps are made. Reports are matched to maps by debug IDs that `sentry-cli
sourcemaps inject` writes into the code, and the release is the app version. It uses
`@sentry/cli` 3.8.3 through `npx` inside the image build, outside the workspace, where its
install script stays disallowed; version 4 is a rewrite with a different command.

**Android source maps are not uploaded yet.** The Hermes bundle's maps are made inside the
Gradle release build, which needs `@sentry/react-native`'s Expo plugin and the Sentry CLI there;
set that up with EAS Build once the Sentry project exists. Until then Android stack traces are
minified.

## Legal pages (drafts)

`/privacy`, `/terms`, `/refunds` and `/ai`, linked from the landing page, sign-up, the payment
dialog and the Android Me tab. They describe what the product does today (data kept and why,
AI providers and what reaches them, processors, retention, rights, plans and refunds), each with
a "Draft, pending legal review" banner; details only the company can supply (legal name,
address, contacts, grievance officer, minimum age, liability and law) are highlighted
placeholders. Questions for the lawyer: [LEGAL_REVIEW.md](LEGAL_REVIEW.md).

**Account deletion** (found missing while writing them, a DPDP launch blocker) is now built:
learners delete their account in Settings on the web or under Me on Android, and support can
delete one on request from the support console. It deletes the Supabase sign-in user too, stops
a web renewal, keeps GST invoices without the link to the person, and is described in the
privacy draft ([SECURITY.md](SECURITY.md#account-deletion)).

## Before the beta

1. Staging: apply the Terraform, fill the secrets, deploy (docs/DEPLOYMENT.md); MFA and Auth
   settings on the hosted Supabase project (docs/SECURITY.md F-02, F-07).
2. Sentry projects for API, web and Android; DSNs in the environment; `SENTRY_AUTH_TOKEN`,
   `SENTRY_ORG` and `SENTRY_PROJECT_WEB` in the deploy workflow; Android source maps with EAS.
3. Legal review of the four pages and the consent wording; fill the placeholders.
4. Penetration test (docs/SECURITY.md F-01); staging load test and device timings
   (docs/PERFORMANCE.md).
5. The release-candidate journeys of docs/QA_TEST_PLAN.md on the device matrix.
6. Turn on **Invite code required**, create the first cohort's codes, and send the invitations
   (docs/BETA_LAUNCH_PLAN.md).
