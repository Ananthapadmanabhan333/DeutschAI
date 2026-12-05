# Operations: audit log, staff access, support, AI reports and runtime settings

PRD module M14 (CMS-FR-10 to 14, CMS-NFR-02 and 04), built in phase 16. The content workflow
(two-person review, recordings, exam papers, mock orals) came earlier; plans, prices, grants and
refunds came with monetisation in phase 17 ([BILLING.md](BILLING.md)).

Code: `backend/src/deutschai/modules/ops` (audit, configuration, support console, data export),
`modules/quality` (reports on AI answers), `platform/runtime.py` (runtime settings),
`modules/identity` (roles, permissions, MFA check); admin app `apps/admin/src/app/(admin)/users`,
`reports`, `settings`, `audit`, `ai-usage` and `components/mfa-gate.tsx`; learner apps:
`ReportButton` and `FeaturePaused` on web and mobile.

## Staff roles and permissions

| Role | Permissions |
| --- | --- |
| Content editor | `content:read_all`, `content:write` |
| Content reviewer | `content:read_all`, `content:publish` |
| Support | `users:read`, `users:export`, `billing:read`, `billing:manage`, `exams:results`, `beta:manage`, `feedback:triage` (phase 20) |
| Examiner | `exams:checkpoints` |
| AI-quality reviewer | `quality:review`, `ai:read_usage`, `feedback:triage` (phase 20) |
| Product analyst (phase 18) | `analytics:read`, `ai:read_usage` |
| Finance | `billing:read`, `billing:manage`, `plans:manage`, `ai:read_usage`, `analytics:read` |
| Administrator | every permission, including `roles:manage`, `users:manage`, `config:manage`, `audit:read` |

`backend/tests/unit/test_operations.py` checks that the code matches this table, that only
administrators manage roles and settings or read the audit log, and that every route under
`/v1/admin` requires a permission. Not yet built from the PRD's list: exam reviewer and
localisation editor (they wait for the content tooling that needs them).

## MFA for staff (CMS-NFR-02)

Every staff permission check also needs an MFA-verified session: the Supabase token's `aal`
claim must be `aal2`, otherwise the API answers `403 mfa_required`. Learner routes are unaffected.

- The admin app asks for the second step before any staff tool. The first time, staff scan a QR
  code with an authenticator app (TOTP) and confirm a code; later they enter a code after
  signing in.
- `DEUTSCHAI_STAFF_MFA_REQUIRED` is on by default and cannot be off in staging or production. It
  is off only in local development (`backend/.env`). Tests keep it on, with MFA-verified test
  tokens by default and explicit tests without MFA.
- The Supabase project must allow TOTP enrolment and verification (on in
  `infrastructure/supabase/config.jsonc`; the local stack applies it after a restart).
- `GET /v1/app-config` reports `staff_mfa_required` so the admin app knows to ask.

## Audit log (CMS-FR-14)

`ops.audit_events` records every staff request that changed data, and every time someone opened
a learner's support view. Each entry has the time, who (ID and roles at the time), the action
(method and route, for example `PATCH /v1/admin/users/{user_id}/status`), the path and its
parameters, the target ID, the reason, the request body (JSON with passwords, tokens, secrets and
keys redacted, capped at 16,000 characters; uploads only as type and size) and the request ID.

- **Same transaction.** A hook on the request's database session adds the entry just before the
  first commit made after the permission check. A change and its record commit together; a
  change that fails leaves no record.
- **Append-only.** Database triggers refuse UPDATE, DELETE and TRUNCATE on the table, for every
  database role. Run the API in production as a role that does not own the table, so the
  application cannot drop the triggers either. Actor and target are plain IDs (no foreign keys),
  so the record outlives the accounts it mentions.
- **Reasons.** Role changes, suspensions, data exports and setting changes require a reason
  (at least three characters), stored on the entry.
- Admin app: Audit log (filter by who, about whom, or action). API: `GET /v1/admin/audit`
  (`audit:read`).

## Users and the support console (CMS-FR-11)

- `GET /v1/admin/users?q=&role=`: find people by user ID or part of a display name, or everyone
  with a role.
- `GET /v1/admin/support/users/{id}` (`users:read`, recorded as `support.view`): account and
  roles; learning totals; practice, streak, reminders and devices; exam plan and readiness;
  voice-processing consent; reports on AI answers. Each module supplies its part through its
  public interface. The admin page loads it once and does not refresh it by itself, so every
  view is a deliberate, recorded one.
- Email: shown, and searchable later, only when the server has
  `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY` (used server-side only, never sent to browsers).
  Without it, support finds people by ID or name.
- Roles (`roles:manage`) and suspension (`users:manage`) need a reason. Admins can't remove their
  own admin role or suspend themselves.
- Plan and billing: the learner's plan, usage and payments; with `billing:manage`, give or end a
  plan and refund a web payment, each with a reason ([BILLING.md](BILLING.md)).

### Data export (DPDP access requests)

`POST /v1/admin/support/users/{id}/export` with a reason (`users:export`) returns a JSON file of
every row in every table that has the person's `user_id`, plus their user row. It reads the
shared table metadata directly: a deliberate exception to ADR-001, like the cascade that deletes
a user, so that a new module's tables are included without anyone remembering to add them.
Sign-in details stay with Supabase Auth and are not included; recordings in object storage appear
as their keys; the audit log is staff data and is left out.

### Account deletion (DPDP erasure requests)

Learners delete their own account in the apps. For an emailed request, support opens the person
in **Users and support** and uses **Delete account** (`users:delete`): a reason and the user ID
pasted again, recorded in the audit log. Export their data first if they asked for a copy.
Staff accounts can't be deleted until an admin removes their roles; a Google Play plan must be
cancelled in the store first. What is deleted and kept: [SECURITY.md](SECURITY.md#account-deletion).

## Reports on AI answers (CMS-FR-12)

Learners tap **Report a problem** on a tutor answer, writing feedback or spoken-answer feedback
(web and Android) and choose a reason: wrong German, wrong explanation, unfair score or
correction, speech misheard (speaking only), unclear, inappropriate or other, with an optional
comment. One report per answer.

- The report stores a snapshot of the answer and how it was made: provider, model and prompt
  version, the learner's input (or the speaking task), the output, and for speaking the
  recogniser and its transcript. Reviewers see exactly what the learner saw even after prompts or
  models change.
- Queue (`quality:review`): New, In review, Fixed, Not a problem, Duplicate. Closing a report
  needs a note on what was done; a link to the fix (ticket, prompt change, evaluation-set
  addition) is optional.
- One reply per report reaches the learner as a notification ("About the speaking feedback you
  reported").
- API: `POST /v1/reports`, `GET /v1/reports` (the learner's own); staff
  `GET /v1/admin/quality/reports`, `/counts`, `/{id}`, `PATCH /{id}`, `POST /{id}/reply`.
- Not built: low-confidence AI outputs added to the queue automatically (the PRD asks for them;
  the services do not score their own confidence yet).

## Runtime settings (CMS-FR-10, US-CMS-11)

Settings staff can change without a release (`config:manage`), each validated by the deployment
setting's own rules and recorded with a reason:

| Setting | Default |
| --- | --- |
| AI tutor, writing feedback, speaking (feature switches) | on |
| AI spend per learner per day (USD) | 0.50 |
| AI spend per day, all learners (USD) | 50 |
| Speech recognised per learner per day (seconds) | 1800 |
| Free streak freezes per month | 2 |
| Oldest supported mobile app version | 0.1.0 |
| Enforce plan limits (billing) | off until prices and paywall copy are approved |

- Values live in `ops.config_values`; every API process reads them through
  `RuntimeConfig.settings()`, cached for 30 seconds, so a change applies everywhere within 30
  seconds. Reset goes back to the deployment's value.
- A paused feature refuses new work (POST requests, which call AI) with
  `503 feature_paused`: "AI tutor is paused for now and will be back soon…". Reading past
  conversations and feedback still works. `GET /v1/app-config` lists the switches, and the
  tutor, writing and speaking pages on web and Android say so before the learner starts.
- Plans and prices are edited under Plans and prices, with a second person approving any price
  change ([BILLING.md](BILLING.md)). Not configurable yet: notification copy, route requirements
  and hours-per-level assumptions.

## AI usage

The admin app shows AI calls, failures, tokens, latency and estimated cost by task, feature,
model, day or result over 1 to 90 days (`ai:read_usage`), from the AI call ledger. Costs are
estimates from the price table, not provider invoices.

## Closed beta: invites and feedback (phase 20)

Invite codes (Invites, `beta:manage`) and the switch **Invite code required** (Settings, group
Access) control who gets in during the closed beta; the feedback queue (Feedback,
`feedback:triage`) holds what learners send from the apps. How they work: docs/LAUNCH.md.

## Scheduled jobs (phase 20)

One scheduler process runs reminders, billing housekeeping, the recording purge and the monthly
calibration (`python -m deutschai.scheduler`; `--list` for the times, `--once <job>` to run one
now). Watch for `job.failed` log events and a stale `scheduler:heartbeat` key in Redis
(refreshed every minute). Details: docs/LAUNCH.md.

## Tests

- `backend/tests/unit/test_operations.py`: every staff route needs a permission; the role
  matrix; runtime validation (types, ranges, patterns, unknown and non-runtime keys); audit body
  redaction and truncation.
- `backend/tests/integration/test_operations_api.py`: audit entries with reasons, in the same
  transaction and not for failed changes; the log refusing changes; only admins reading it; MFA
  required for staff; user search; feature switches, validation and reset, and the app's minimum
  version; the support view (recorded) and data export with roles enforced; a report through the
  queue to a reply.
- Admin app: MFA step and navigation by permission. Web and mobile: the report dialog.
