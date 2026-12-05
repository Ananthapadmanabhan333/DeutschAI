# Mobile, offline lessons and push

How the Android and iOS apps work offline, keep learning in sync and receive reminders
(PRD PLT-FR-04 to PLT-FR-10, ADR-014). Built in phase 14.

## What works offline

| Feature | Offline | How |
| --- | --- | --- |
| Downloaded chapters: lessons, their exercises, recordings | Yes | chapter pack in SQLite, recordings as files |
| Exercise feedback in a downloaded lesson | Yes, as a preview | answer keys in the pack; the server scores again on sync |
| Completing a downloaded lesson | Yes, queued | `lesson.completed` event |
| Vocabulary review | Yes, for the cards already loaded | answers queued as `review.answered`; article cards checked on the phone |
| Screens seen recently (home, courses, progress, review queue) | Read only | TanStack Query cache saved on the device for 7 days |
| Tutor, writing, speaking, listening (not downloaded), exams, settings | No | they need the server or an AI provider; the app says so |

The app shows a bar while offline ("Offline. Downloaded lessons and your reviews still work.")
and how many answers wait to upload; back online, tapping it uploads at once. Opening the app offline for the first time, before anything
was cached, shows a message instead of an empty screen.

## Downloads (`GET /v1/offline/chapters/{module_id}`)

A chapter pack holds every published lesson of a chapter as the lesson player shows it, each
lesson's exercises and questions, the answer keys and explanations, and the chapter's
recordings with signed links. Its `version` is a hash of everything a learner sees, excluding
the links (they expire), so `GET .../version` tells the app whether its copy is current without
downloading it again. The downloads screen shows each chapter's size, offers an update when the
version changed, and removes chapters; a recording used by two chapters is kept until both
are removed.

**Answer keys on the device.** The online player already shows the right answer after each
question, so the keys reveal nothing new. The server re-scores every synced answer and its score
is the one that counts. Free-text answers have no key and are checked only on sync.

**Data saver** (Settings) allows downloads on Wi-Fi only.

**Storage.** SQLite file `deutschai.db`: `chapters` (one row per chapter and account, the pack
as JSON), `audio_files` (asset id to file), `outbox`. Rows carry the account id, so another
account on the same phone never sees them. Signing out removes the account's downloads (they
hold answer keys) and its push token; answers still queued stay on the phone, invisible to other
accounts, and upload when that learner signs in again.

## The event outbox (`POST /v1/sync/events`)

Learning done offline is written to the outbox as events, each with an id made on the device
(UUIDv7) and the time it happened.

| Type | Payload | Applied as |
| --- | --- | --- |
| `exercise.submitted` | `exercise_id`, `responses[]` | one attempt, scored by the server; an attempt started online is resumed and only new answers are added |
| `lesson.completed` | `lesson_id` | completion, if the lesson's exercises are passed |
| `review.answered` | `card_id`, `rating` or `article` | scheduled from `occurred_at`, not from the upload time |

Rules:

- The app uploads when the network comes back, when the app returns to the foreground, after
  each new event and, after a failure, on a back-off (5 seconds doubling to 5 minutes).
- Batches of up to 50 (the server accepts 100), oldest first. The server applies them in order
  of `occurred_at`, each in its own savepoint, so one bad event doesn't undo the others.
- Each event is applied once. Uploading the same id again returns the stored outcome, so a
  retry after a lost response is safe. An id used by another learner is rejected.
- Outcomes: `applied`, `skipped` (already done, or a card that was not due yet:
  `card_not_due`) or `rejected` with a code. The app keeps the last outcomes and shows them
  on the downloads screen.
- After a sync, the progress, review, mistakes, insights and history screens are refreshed.

Table: `learning.sync_events` (id, user, type, occurred_at, received_at, status, result),
migration `0011`, deny-all RLS.

## Push notifications

- **Opt-in** in Settings ("Reminders"). Turning it on asks for the notification permission
  (Android 13+ and iOS), creates the Android channel "Reminders" and registers the device token
  with `PUT /v1/me/push-devices`. Turning it off removes the token
  (`POST /v1/me/push-devices/remove`). Signing out removes it too and turns reminders off.
- **Rules** (`engagement/push.py`, run by `python -m deutschai.reminders`): cards due for
  review, and exam countdowns 28, 7 and 1 days before the exam date. One notification of each
  kind per learner per day. Each becomes an in-app notification and a push to every device.
- **Deep links.** A notification carries `data.url` (`/review`, `/exams`). Tapping it opens that
  screen, also when the app was closed; only paths inside the app are followed.
- **Delivery is off** (`DEUTSCHAI_PUSH_PROVIDER=off`) until Firebase Cloud Messaging and APNs
  credentials exist. `log` records what would be sent (platform and path only, never tokens or
  text). Without Firebase in the Android build, registering a device reports "not available on
  this build" instead of failing.
- Table: `engagement.push_devices` (token unique, platform, app version, last seen).

## Microphone

Speaking screens explain why the microphone is needed before Android or iOS asks. If the
permission was refused for good, the app says how to allow it and opens the system settings.
Recordings are uploaded only after the learner's consent to voice processing (phase 11).

## Update prompt

`GET /v1/app-config` (no sign-in) returns `min_supported_version` (setting
`DEUTSCHAI_MOBILE_MIN_VERSION`) and whether push delivery is on. An app older than the minimum
shows a full-screen "Update DeutschAI" message with a link to the store; nothing else is shown,
so an old app can't send data the server no longer accepts. Offline, the check is skipped.

## Feature parity (PLT-FR-04)

The Android app has the web app's learner features: courses, lessons, review, mistakes,
grammar, vocabulary, listening, practice, the tutor (tools and role plays, streamed), writing,
speaking, exams (papers, timed mocks with listening play limits, practice, results), progress,
history, notifications, downloads and settings, and the exam plan. Not on mobile: the admin
app, requesting mock orals and reporting exam results (web only for now).

## Building and testing

- Android: `pnpm --filter @deutschai/mobile android` (a development build, `expo run:android`).
  **Windows:** native builds can exceed the 260-character path limit (ninja errors such as
  `mkdir(...): No such file or directory` or "build.ninja still dirty"). The Android SDK's
  CMake 3.22.1 bundles ninja 1.10.2, which ignores Windows long paths. What worked: replace
  `<sdk>\cmake.22.1in
inja.exe` with ninja 1.12.1 from the official ninja-build release,
  and build from a short path with `nodeLinker: hoisted` in `pnpm-workspace.yaml`. macOS, Linux
  and EAS Build are not affected.
- The app runs Hermes, which has no `Intl.RelativeTimeFormat`; shared code must not create
  `Intl` formatters when a module is imported (see `packages/domain/src/format.ts`).
  On an emulator, `adb reverse tcp:8000 tcp:8000` and `adb reverse tcp:58321 tcp:58321` let the
  app reach the local API and Supabase as `localhost`.
- iOS: the code and permissions are in place (microphone text in `Info.plist`); building needs a
  Mac or EAS Build. Not built or run yet.
- Offline: turn on airplane mode, or `adb shell svc wifi disable` and `adb shell svc data disable`.
- Tests: `apps/mobile/tests/offline.test.ts` runs the outbox and downloads against real SQLite
  (Node's), `backend/tests/integration/test_offline_api.py` the sync, packs, devices and
  reminders.
