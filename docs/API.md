# DeutschAI API

The FastAPI backend in `backend/` serves every client (web, Android, iOS, admin). The OpenAPI
document generated from the code is the contract; this page explains the rules it follows.

- Interactive docs: `http://127.0.0.1:8000/docs` (disabled in production).
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json` (not served in production), also committed as
  `packages/api-client/openapi.json`, from which the TypeScript client is generated
  (`pnpm api-client:generate`).

## Versioning

All application endpoints live under `/v1`. Within a version, changes are additive only: new
endpoints, new optional request fields and new response fields. Clients must ignore response
fields they do not know. Removing or renaming a field, changing its type, or tightening
validation needs `/v2` for the affected endpoints, with `/v1` kept until the mobile apps that
use it have been retired. Health checks (`/health/live`, `/health/ready`) are not versioned.

## Authentication

Clients sign in with Supabase Auth and send the access token:

```http
Authorization: Bearer <supabase access token>
```

The backend verifies the token's signature against the Supabase project's JWKS (cached, and
refreshed when a new key ID appears), and requires `exp`, `sub` and the configured audience and
issuer. Local development and tests may use an HS256 shared secret instead.

On a user's first authenticated request the backend creates their `identity.users` row. Every
request then loads the user's status and roles from the database:

- A missing, expired or invalid token returns `401 unauthenticated`.
- A suspended account returns `403 account_suspended` on every endpoint.

## Authorisation

Learners need no role. Every learner endpoint acts only on the caller's own data, identified by
the token, and returns `404 not_found` for anyone else's record.

Staff endpoints under `/v1/admin` check permissions. Roles are granted by an admin and map to
permissions as follows:

| Permission | content_editor | content_reviewer | support | finance | admin |
| --- | :-: | :-: | :-: | :-: | :-: |
| `content:read_all` (drafts and archived content) | ✓ | ✓ | | | ✓ |
| `content:write` (create, edit, delete drafts) | ✓ | | | | ✓ |
| `content:publish` (publish, archive) | | ✓ | | | ✓ |
| `users:read` | | | ✓ | | ✓ |
| `users:manage` (suspend, reactivate) | | | | | ✓ |
| `roles:manage` | | | | | ✓ |
| `billing:read` (a user's subscriptions and payments) | | | ✓ | ✓ | ✓ |
| `achievements:manage` | | | | | ✓ |

Writing and publishing are separate permissions, so content needs a second person to go live
unless an admin publishes it. A missing permission returns `403 forbidden` with the permission in
`detail`. Admins cannot remove their own admin role or suspend themselves (`409`).

## Requests and responses

- JSON in and out. IDs are UUIDs, timestamps are ISO 8601 with a timezone (UTC).
- Unknown request fields are rejected, so typos fail loudly instead of being ignored.
- Every response carries an `X-Request-ID` header. A well-formed inbound `X-Request-ID` is
  reused; otherwise the server creates one. The same ID appears in logs and in error bodies as
  `correlation_id`.

### Pagination

List endpoints use keyset (cursor) pagination:

```http
GET /v1/notifications?limit=20&cursor=eyJ2IjpbLi4uXX0
```

| Parameter | Rules |
| --- | --- |
| `limit` | 1 to 100, default 20 |
| `cursor` | opaque; pass back the `next_cursor` of the previous page |

```json
{ "items": [ ... ], "next_cursor": "eyJ2IjpbLi4uXX0" }
```

`next_cursor` is `null` on the last page. Pages do not skip or repeat items when new rows are
added between requests. A cursor that cannot be decoded returns `400 invalid_cursor`. Most lists
are newest first; vocabulary is alphabetical and conversation messages are oldest first.

### Errors

Errors use RFC 9457 problem details (`application/problem+json`):

```json
{
  "type": "https://errors.deutschai.app/attempt_already_submitted",
  "title": "This attempt has already been submitted",
  "status": 409,
  "code": "attempt_already_submitted",
  "correlation_id": "8a71bf1f-0e25-425e-ae8d-a733bcc18865"
}
```

Clients should branch on `code`, which is stable. `title` and `detail` are for people and may
change. Validation errors add an `errors` array with `loc`, `msg` and `type` for each field.

| Status | Code | When |
| --- | --- | --- |
| 400 | `validation_failed` | the request body, path or query is invalid |
| 400 | `invalid_cursor` | the pagination cursor cannot be decoded |
| 400 | `invalid_response` | an answer does not match the question type |
| 400 | `unknown_question` | a submitted question is not part of the exercise |
| 400 | `constraint_violation` | the data breaks a database rule not caught earlier |
| 401 | `unauthenticated` | no valid token |
| 401 | `account_deleted` | the token belongs to an account that was deleted |
| 403 | `forbidden` | the caller lacks a permission |
| 403 | `account_suspended` | the caller's account is suspended |
| 404 | `not_found` | the resource does not exist, is not published, or is not the caller's |
| 409 | `conflict` | a unique value is already taken (for example a course slug) |
| 409 | `reference_conflict` | the row is still referenced, or references a missing row |
| 409 | `attempt_already_submitted` | submitting an attempt twice |
| 409 | `exercise_unavailable` | the exercise was archived after the attempt started |
| 409 | `session_already_ended` | ending a learning session twice |
| 409 | `invalid_status_transition` | publish from a non-draft, or archive from a non-published item |
| 409 | `lesson_empty`, `exercise_empty` | publishing a lesson with no content or an exercise with no questions |
| 409 | `exercise_not_draft` | changing the questions of a published exercise |
| 409 | `only_drafts_deletable` | deleting published or archived content |
| 409 | `cannot_remove_own_admin`, `cannot_suspend_self` | admin self-protection |
| 413 | `request_too_large` | the declared body is larger than `max_request_bytes` (25 MB) |
| 422 | `invalid_reference` | a referenced parent, topic or vocabulary item does not exist |
| 429 | `rate_limited` | too many requests to a limited route; `retry_after` (seconds) in the body and a `Retry-After` header |
| 500 | `internal_error` | an unexpected error; details are logged, never returned |

### Security headers and rate limits

Every response carries `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: no-referrer`, a restrictive `Permissions-Policy` and a Content-Security-Policy
(`default-src 'none'`); responses to signed-in requests add `Cache-Control: no-store`, and
staging and production add HSTS. Routes that cost money or are easy to abuse have a per-learner
limit per hour (per IP and minute for payment webhooks): checkout and its confirmation,
cancellation, refund requests, AI reports, product events, consent changes, push device
registration and staff data exports. The limits live in Redis and are skipped, with a log line,
if Redis is unavailable. See [SECURITY.md](SECURITY.md).

## Endpoints

All `/v1` endpoints require a bearer token.

### Account

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/me` | user ID, status, roles, permissions and profile |
| GET | `/v1/me/profile` | 404 until a profile is saved |
| PUT | `/v1/me/profile` | create or replace; target level must not be below current level |
| GET | `/v1/me/deletion` | what deleting the account would do: plan and renewal, invoices kept, and `can_delete` with `blocked_reason` (`staff_account`, `manage_in_store`) |
| POST | `/v1/me/delete` | body `{"confirm": "DELETE"}`; 204; deletes the account at once (see [Account deletion](#account-deletion-endpoints)) |

### Catalogue (published content only)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/courses?level=` | paginated |
| GET | `/v1/courses/{course_id}` | with published modules and lessons |
| GET | `/v1/lessons/{lesson_id}` | content blocks, grammar topics and exercises |
| GET | `/v1/grammar-topics?level=` | paginated |
| GET | `/v1/grammar-topics/{topic_id}` | |
| GET | `/v1/vocabulary?level=&q=` | paginated, alphabetical; `q` is a substring search |
| GET | `/v1/exercises/{exercise_id}` | questions without their answers |

### Learning

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/v1/learning-sessions` | `{"client": "web" \| "android" \| "ios"}` |
| GET | `/v1/learning-sessions` | paginated |
| POST | `/v1/learning-sessions/{session_id}/end` | records the duration; 409 if already ended |
| POST | `/v1/exercises/{exercise_id}/attempts` | 201 with a new attempt, or 200 with the open one; optional `session_id` |
| POST | `/v1/attempts/{attempt_id}/submit` | scores on the server; returns responses and correct answers |
| GET | `/v1/attempts/{attempt_id}` | |
| GET | `/v1/attempts?exercise_id=` | paginated |
| GET | `/v1/progress/lessons` | paginated |
| PUT | `/v1/progress/lessons/{lesson_id}` | `{"status", "progress_percent"}`; never moves backwards |
| GET | `/v1/mistakes?category=&unresolved=` | paginated |
| GET | `/v1/mistakes/summary` | counts by category |
| POST | `/v1/mistakes/{mistake_id}/resolve` | idempotent |

Submitting an attempt:

```json
{
  "responses": [
    { "question_id": "…", "response": { "option_id": "b" } },
    { "question_id": "…", "response": { "option_ids": ["a", "c"] } },
    { "question_id": "…", "response": { "gaps": ["dem"] } },
    { "question_id": "…", "response": { "order": ["weil", "ich", "müde", "bin"] } },
    { "question_id": "…", "response": { "text": "Meine Stadt ist klein." } }
  ]
}
```

The response shapes above are for `single_choice`, `multiple_choice`, `gap_fill`, `word_order`
and `free_text`. Free text is stored for review and leaves `passed` as `null`.

### AI tutor

See [TUTOR.md](TUTOR.md) for what each endpoint does and what is stored.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/ai/scenarios` | the ten conversation scenarios, with goals, phrases, level and review status |
| GET | `/v1/ai/tutor/context` | the level and explanation language the tutor adapts to |
| GET | `/v1/ai/conversations` | paginated, newest first |
| POST | `/v1/ai/conversations` | 201; `{"mode": "role_play", "scenario_code": …}` (stores the scenario's opening line) or `{"mode": "qa"}` |
| GET | `/v1/ai/conversations/{conversation_id}` | |
| GET | `/v1/ai/conversations/{conversation_id}/messages` | paginated, oldest first |
| POST | `/v1/ai/conversations/{conversation_id}/messages` | role plays only; `{"text": …}`; answers with server-sent events (below) |
| DELETE | `/v1/ai/conversations/{conversation_id}` | 204; deletes all its messages |
| POST | `/v1/ai/tutor/correct` | `{"text"}` |
| POST | `/v1/ai/tutor/explain-grammar` | `{"question"}` |
| POST | `/v1/ai/tutor/translate` | `{"text", "direction": "to_german" \| "from_german"}` |
| POST | `/v1/ai/tutor/explain-word` | `{"word"}`; the answer includes reviewed DeutschAI entries (`verified`). `recognised: false` means the tutor doesn't know the word: no meanings or examples, perhaps a `suggestion` (phase 10) |
| POST | `/v1/ai/tutor/build-sentence` | `{"idea"}` |
| POST | `/v1/ai/tutor/exercises` | `{"topic"}`; ungraded practice |

The six tool endpoints take an optional `conversation_id` of an "Ask the tutor" conversation;
without one they start a new conversation. They return
`{"conversation", "request", "answer"}`. A message's structured answer is in the field named
by its `kind`: `correction`, `grammar`, `translation`, `word`, `sentences` or `exercises`.

A role-play message is answered with `text/event-stream` events, in this order:

1. `message`: the saved learner message;
2. `delta` (many): `{"text"}`;
3. `reply`: the saved reply;
4. `feedback`: the saved correction, or `feedback_unavailable`;
5. `done`.

If the reply breaks off after it started, an `error` event carries problem details and the
stream ends there.

Errors before anything is stored come back as normal problem-details responses:

| Code | Meaning |
| --- | --- |
| `tutor_graded_question` (409) | the text is from a graded exercise in progress |
| `tutor_wrong_mode` (409) | a tool used in a role play, or a message sent to an "Ask the tutor" conversation |
| `tutor_unknown_scenario` (422) | no such scenario |
| `ai_not_configured` (503) | no usable route for the task |
| `ai_rate_limited` (429) | the learner is sending requests too fast |
| `ai_daily_limit_reached` (429) | the learner's daily AI allowance is used up |
| `ai_paused` (503) | the service's daily AI spending limit has been reached |
| `ai_unavailable` (503) | every route failed |
| `ai_content_blocked` (422) | the provider's safety filter declined the request |

### Billing

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/billing/subscriptions` | paginated |
| GET | `/v1/billing/payments` | paginated; amounts in minor units |

### Notifications and achievements

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/notifications?unread=` | paginated |
| POST | `/v1/notifications/{notification_id}/read` | |
| POST | `/v1/notifications/read-all` | returns `{"marked_read": n}` |
| GET | `/v1/achievements` | active achievements |
| GET | `/v1/me/achievements` | achievements the caller has earned |

### Admin: users and billing

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/v1/admin/users/{user_id}` | `users:read` |
| PUT | `/v1/admin/users/{user_id}/roles/{role}` | `roles:manage` |
| DELETE | `/v1/admin/users/{user_id}/roles/{role}` | `roles:manage` |
| PATCH | `/v1/admin/users/{user_id}/status` | `users:manage` |
| GET | `/v1/admin/users/{user_id}/subscriptions` | `billing:read` |
| GET | `/v1/admin/users/{user_id}/payments` | `billing:read` |

### Admin: content

Each content type has the same routes under `/v1/admin/content/{type}`, where `{type}` is
`courses`, `modules`, `lessons`, `lesson-contents`, `grammar-topics`, `vocabulary`, `exercises`
or `questions`.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/v1/admin/content/{type}?parent_id=&status=` | `content:read_all` |
| POST | `/v1/admin/content/{type}` | `content:write` |
| GET | `/v1/admin/content/{type}/{item_id}` | `content:read_all` |
| PATCH | `/v1/admin/content/{type}/{item_id}` | `content:write` |
| DELETE | `/v1/admin/content/{type}/{item_id}` | `content:write` (drafts only) |
| POST | `/v1/admin/content/{type}/{item_id}/publish` | `content:publish` |
| POST | `/v1/admin/content/{type}/{item_id}/archive` | `content:publish` |

Lesson contents and questions have no status of their own, so they have no publish or archive
routes, and their `status` filter has no effect. Questions are edited only while their exercise is a draft.

### Admin: achievements

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/v1/admin/achievements` | `achievements:manage` |
| POST | `/v1/admin/achievements` | `achievements:manage` |
| PATCH | `/v1/admin/achievements/{achievement_id}` | `achievements:manage` |

## Tests

From `backend/`, with the Compose database running:

```powershell
uv run pytest
```

```powershell
uv run --env-file .env pytest -m integration
```

The integration suite covers each module's API, the scoring rules, database constraints,
pagination, role checks, and user-data isolation in both the API and the database
(`tests/integration/test_isolation.py`).

## Learning engine endpoints

Lessons, quizzes answered one question at a time, lesson completion, spaced-repetition reviews, vocabulary search, collections and history are documented in [LEARNING_ENGINE.md](LEARNING_ENGINE.md#api).

## AI administration endpoints

`GET /v1/admin/ai/usage` (`ai:read_usage`), `GET /v1/admin/ai/tasks` and `POST /v1/admin/ai/check`
(`ai:manage`), and the AI error codes (`ai_not_configured`, `ai_rate_limited`,
`ai_daily_limit_reached`, `ai_paused`, `ai_unavailable`, `ai_content_blocked`,
`ai_invalid_input`, `ai_stream_interrupted`) are documented in [AI_GATEWAY.md](AI_GATEWAY.md).

## Learner intelligence endpoints

These endpoints are documented in
[LEARNER_INTELLIGENCE.md](LEARNER_INTELLIGENCE.md#api-and-web-app):

- `GET /v1/insights`, the learner model;
- `GET /v1/insights/recommendations`;
- the practice-session endpoints under `/v1/practice-sessions`;
- `GET /v1/admin/insights/experiments/practice`, which needs `insights:read_experiments`.

## Writing endpoints

`/v1/writing/tasks`, `/v1/writing/rubrics/{id}/{version}` and `/v1/writing/submissions`
(create, list, get, delete), with their error codes, are documented in
[WRITING.md](WRITING.md#api-and-web-app).

## Speaking endpoints

`/v1/speech/...`: consent, sentence sets and speaking tasks, recordings uploaded as multipart
form data (field `audio`) and scored, role-play voice turns, history, progress, the learner's
own recordings, and model audio (`POST /v1/speech/speak`, `audio/mpeg`). The endpoints and
their error codes (`speech_consent_required`, `speech_too_short`, `speech_too_long`,
`speech_too_large`, `speech_unsupported_format`, `speech_unreadable`, `speech_empty`,
`speech_daily_limit`, `speech_unavailable`) are documented in
[SPEAKING.md](SPEAKING.md#api-and-web-app).

## Exam endpoints

Learners: formats (`/v1/exams/blueprints`), the plan (`/v1/exams/plan`), published papers,
readiness, mock and practice attempts (start, start a timed block, save answers, count a
listening play, answer a speaking part, hand in, score writing again, end early), reported
results with their consent text, and mock orals (`/v1/exams/checkpoints`). Staff: mock orals
(`/v1/admin/exams/checkpoints`, permission `exams:checkpoints`), result verification and
calibration (`/v1/admin/exams/results`, `/calibration`, permission `exams:results`), and papers
under `/v1/admin/content/exam-papers` with `publish_blockers`. The full list and the error codes
are in [EXAMS.md](EXAMS.md#api).

## Operations endpoints

Learners: `POST /v1/reports` (report an AI answer: feature, source ID, reason, optional
comment; one per answer) and `GET /v1/reports` (their reports and any replies). Staff (all need an
MFA-verified session): `GET /v1/admin/users?q=&role=`; role and status changes now need a
`reason`; `GET /v1/admin/support/users/{id}` and `POST .../export`; `GET /v1/admin/audit`;
`GET`, `PUT` and `DELETE /v1/admin/config/{key}`; the report queue under
`/v1/admin/quality/reports`. `GET /v1/app-config` adds `staff_mfa_required` and `features`. New
error codes: `mfa_required` (403), `feature_paused` (503), `config_key_unknown` and
`config_value_invalid` (400), `already_reported`, `already_replied` (409),
`resolution_note_required` (400). See [OPERATIONS.md](OPERATIONS.md).

## Analytics endpoints

Learners: `GET` and `PUT /v1/me/analytics-consent` (whether product events may be stored;
`null` until asked; stopping deletes what was collected), `POST /v1/analytics/events` (up to 50
events from the taxonomy; stored only with consent; `202` with `stored`, `dropped`, `consent`;
anything outside the schema is `400`), `GET /v1/me/weekly-summary?week=last|current`.
`/v1/mistakes/summary` adds `last_14_days` and `previous_14_days`; reminder settings add
`weekly_summary`. Staff (`analytics:read`): `GET /v1/admin/analytics/dashboard?days=7..180`
(recorded as `analytics.view`) and `GET /v1/admin/analytics/metrics` (the metrics dictionary).
See [ANALYTICS.md](ANALYTICS.md).

## Billing endpoints

Learners: `GET /v1/billing/plans` (public catalogue), `/states` (GST state codes), `/account`
(plan, source, renewal, usage meters, whether limits are enforced), `POST /checkouts`,
`GET /checkouts/{id}`, `POST /checkouts/{id}/razorpay-confirm`,
`POST /sandbox/checkouts/{id}/complete` (sandbox only), `POST /subscription/cancel`,
`GET /subscriptions`, `/payments` (with invoice and refund state), `POST /payments/{id}/refund`,
`GET /refunds`, `GET /invoices/{id}` (an HTML page). Providers:
`POST /v1/billing/webhooks/{sandbox|razorpay|revenuecat}` (signed). Staff:
`GET /v1/admin/users/{id}/billing`, grants, staff refunds, and `/v1/admin/billing/plans`,
`price-changes`, `refunds`, `sandbox/subscriptions/{id}/renew`, `events`. New error codes:
`quota_exceeded` (402, only while limits are enforced; with `kind`, `limit`, `per`,
`resets_at`), `plan_already_active`, `plan_not_for_sale`, `plan_not_on_web`, `checkout_closed`,
`nothing_to_cancel`, `manage_in_store`, `not_refundable`, `refund_open`, `refund_in_store`,
`refund_decided`, `price_change_pending`, `price_change_decided` (409),
`webhook_signature_invalid` (401), `payment_provider_error` (502). See [BILLING.md](BILLING.md).

## Motivation endpoints

Learners: `GET /v1/me/motivation` (today's minutes and goal, the streak with freezes, the last
seven days, XP, and milestones newly awarded by this call), `GET` and
`PUT /v1/me/reminder-settings` (frequency `daily`, `fewer` or `off`; `remind_at`, `quiet_from`,
`quiet_until` as `HH:MM`), and `POST /v1/me/reminder-settings/fewer` (one tap: daily to fewer,
fewer to off). Milestones use the existing `GET /v1/achievements` and `GET /v1/me/achievements`.
The motivation summary also carries `level`, and its XP includes quest bonuses.

Gamification (animation stage 10), all worked out on the server; none takes an XP amount:
`GET /v1/me/xp` (total, today, level, the last 30 days by source, rewards with `unlocked`),
`GET /v1/me/quests` (today's and this week's quests with progress and `completed`),
`GET /v1/me/leaderboard` (`joined`, pseudonym, league, the week, the top 20 and your row; empty
until joined), `PUT /v1/me/leaderboard` (join with a generated pseudonym; joining again keeps
it), `POST /v1/me/leaderboard/name` (a new pseudonym; 404 if not joined) and
`DELETE /v1/me/leaderboard` (leave; 204). Joining and renaming share a limit of 20 a day.
See [MOTIVATION.md](MOTIVATION.md).

## Offline, sync and push endpoints

Learners: `GET /v1/offline/chapters/{module_id}` (a chapter pack: lessons, exercises, answer
keys, recordings with signed links, size and version) and `GET .../version`;
`POST /v1/sync/events` (up to 100 learning events made offline, applied once each in the order
they happened; per-event outcome `applied`, `skipped` or `rejected`); `PUT /v1/me/push-devices`
and `POST /v1/me/push-devices/remove` (204). Without sign-in: `GET /v1/app-config` (minimum app
version, whether push delivery is on). Rejection codes include `event_id_taken`,
`invalid_payload` and the learning engine's own codes. See [OFFLINE.md](OFFLINE.md).

## Listening endpoints

Learners: `GET /v1/listening` (listening lessons with recordings heard), `GET` and
`PUT /v1/audio-progress` (listening progress per recording), the `audio` list in
`GET /v1/lessons/{id}`, and shadowing a sentence
(`POST /v1/speech/audio/{asset_id}/segments/{index}/attempts`). Recordings stream from
`GET /v1/media/audio/{asset_id}?exp=&sig=`, which takes no token: the HMAC-signed, expiring
link is the permission. It supports `Range` (206, 416) and `If-None-Match` (304), and answers
404 for any changed, expired or unknown link.

Staff: `/v1/admin/content/audio` (the generic admin content routes and lifecycle actions, plus
`upload`, `{id}/file`, `{id}/draft-transcript` and `{id}/link`). Error codes:
`audio_unsupported_format` (415), `audio_too_large` (413), `audio_unreadable` and
`audio_length` (422), `audio_duplicate`, `audio_no_file`, `audio_file_missing`,
`audio_not_ready` and `audio_not_published` (409). See
[LISTENING.md](LISTENING.md#api-and-apps).


## Closed beta endpoints

Learners: `GET /v1/me` adds `access` (`full` or `invite_required`); `POST /v1/me/invite` enters
an invite code (dashes, spaces and case ignored; 10 tries an hour); `POST /v1/feedback` sends
feedback (kind, message, page path, app and version; 20 an hour). While the setting
`beta_invite_required` is on, every other learner route answers `403 invite_required` for a
learner without a redeemed invite; staff are never gated. Staff: `GET` and `POST
/v1/admin/invites` and `POST /v1/admin/invites/{id}/revoke` (`beta:manage`; the code is returned
only by the `POST` that creates it); `GET /v1/admin/feedback?status=&kind=`, `GET
/v1/admin/feedback/counts` and `PATCH /v1/admin/feedback/{id}` (`feedback:triage`). The
analytics dashboard adds `beta` (per invite cohort). New error codes: `invite_required` (403),
`invite_invalid` (400), `invite_used_up` and `invite_expired` (409). See [LAUNCH.md](LAUNCH.md).

## Account deletion endpoints

`POST /v1/me/delete` (learners, also before redeeming an invite; 5 an hour) and `POST
/v1/admin/support/users/{id}/delete` (`users:delete`, held by support and admins; body
`reason` and `confirm_user_id`, the same ID typed again; recorded in the audit log) run the
same steps: refuse staff accounts (`409 staff_account`); cancel a renewing web plan at the
provider, or refuse while a Google Play plan still renews (`409 manage_in_store`, with
`manage_url`); delete every row of the account and keep its ID in `identity.deleted_accounts`;
delete the Supabase Auth user, which ends every session (on failure nothing is deleted: `503
auth_unavailable`); then delete the recording files. GST invoices are kept without the link to
the account. A token issued before the deletion then gets `401 account_deleted` instead of a
new, empty account. Other codes: `confirmation_mismatch` (400). Suspended accounts can't call
the learner route; support deletes those on request. See [SECURITY.md](SECURITY.md#account-deletion).
