# QA test plan

How DeutschAI is tested before the closed beta and launch (PRD section 19, launch gates 6 and
8). It lists what the automated suites cover, the manual journeys to run on each release
candidate, the devices and browsers, and the entry and exit criteria. Results of the phase 19
pass are at the end.

## Automated suites (every push, CI)

| Suite | Covers | Where |
| --- | --- | --- |
| Backend unit | Rules without a database: scoring, SRS, GST, entitlements, metering, analytics taxonomy, security checks, settings guards, route permissions | `backend/tests/unit` |
| Backend integration | Every API flow against real Postgres and Redis: isolation between learners, staff permissions and audit, content workflow, learning, tutor, writing, speaking, listening, exams, motivation, billing, analytics | `backend/tests/integration` |
| Migrations | Upgrade to head on an empty database; `alembic check` for drift | CI backend job |
| Domain | Shared rules and wording (formats, routes, quiz, motivation, billing, progress) | `packages/domain` |
| Web | Components and pages with Testing Library; **axe accessibility checks** on forms, learning screens, plans, billing, consent and progress | `apps/web` |
| Admin | Navigation by permission, MFA steps, content form logic | `apps/admin` |
| Mobile | Screens and offline logic with Jest and React Native Testing Library | `apps/mobile` |
| API contract | The committed TypeScript client matches the backend schema | CI `api-contract` |
| Security | pnpm audit, pip-audit, gitleaks | CI `security` (docs/SECURITY.md) |
| Web budgets | JavaScript per page after the production build | CI `javascript` (docs/PERFORMANCE.md) |
| AI quality | Evaluation suites per AI feature (needs provider keys; run before any prompt or model change) | `backend/evals`, docs/AI_BENCHMARK.md |

## Manual journeys (each release candidate)

Run on web (Chrome and Safari) and on the Android build. "Pass" means the step works, the
screen reads correctly with a screen reader, and no error state, console error or failed
request appears.

| # | Journey | Steps | PRD |
| --- | --- | --- | --- |
| J1 | Sign up and onboard | Sign up, confirm email, choose route, level, exam and preferences; land on the overview | M01, M02 |
| J2 | First lesson | Open a course, complete a lesson with each exercise type, see the result and the next step | M03 |
| J3 | Review and vocabulary | Add words, review due cards, see the queue shrink | M05 |
| J4 | Grammar | Open a topic, answer its drills, see mastery change | M04 |
| J5 | Listening | Play recordings, dictation, questions, shadowing | M08 |
| J6 | Tutor | Ask a question, use each tool, role-play with streamed replies; report an answer | M06 |
| J7 | Writing | Submit a text, read feedback against the rubric, rewrite | M09 |
| J8 | Speaking | Give consent, record sentences and a task, read feedback; delete a recording | M07 |
| J9 | Exams | Set an exam plan, take a timed mock, read the result labelled as a practice estimate; request a mock oral | M10 |
| J10 | Progress and weekly summary | Progress shows weeks, mistake trends, mock trends; the Monday notification opens it | M11 |
| J11 | Motivation | Daily goal, streak with a freeze, milestones, reminder settings | M12 |
| J12 | Plans and billing | Paywall, buy, invoice, cancel in two taps, refund (sandbox or provider test mode) | M13 |
| J13 | Offline (Android) | Download a chapter, go offline, study and review, reconnect and see it synced | M15, X-NFR-04 |
| J14 | Staff content | Draft, review and publish a lesson; upload a recording with transcript | M14 |
| J15 | Staff operations | MFA, find a learner, support view, export, give a plan, refund, triage a report, change a setting, read the audit log, open Analytics | M14, M11 |
| J16 | Privacy | Usage sharing on and off; voice consent withdrawn; data export contents; account deletion | X-NFR-09, X-NFR-19 |
| J17 | Closed beta | With Invite code required on: sign up, see the invite screen, a wrong code, the right one, onboarding; Send feedback from a lesson; staff triage it; revoke the code | Phase 20 |
| J18 | Legal pages | Privacy, terms, refunds and AI pages reachable signed out, from sign-up, from the payment dialog and from the Android Me tab | Launch gate 5 |

## Devices and browsers (X-NFR-05)

- **Web**: latest two versions of Chrome, Edge, Safari and Firefox; widths 360, 768 and
  1280 px; light and dark; 200% zoom.
- **Android**: Android 9 and the current version; a mid-range 4 GB device (2022 chipset);
  TalkBack on for J1, J2, J8 and J12; throttled 4G for timing (X-NFR-01).
- **iOS**: from R1.1.

## Accessibility (X-NFR-07, WCAG 2.2 AA)

- Automated: axe in the web component tests (colour contrast is checked manually, since jsdom
  can't compute it).
- Manual on each release candidate: keyboard-only pass of J1, J2, J6, J12; screen reader pass
  (NVDA or VoiceOver on web, TalkBack on Android); contrast check of new screens in both
  themes; focus visible everywhere; every audio item has a transcript.

## Entry and exit criteria

- **Entry** (a build goes to QA): all CI jobs green; migrations applied to staging; release
  notes list what changed.
- **Exit** (a build may go to beta or production): every journey passes on the device matrix;
  no open P0 or P1 defects; crash-free sessions ≥ 99.5% over the beta's last two weeks (launch
  gate 6); every section 18 metric computable on staging (launch gate 8); security launch
  checklist done (docs/SECURITY.md).

Defect priority: **P0** data loss, security or payment errors, a journey blocked for everyone;
**P1** a journey blocked for some learners or devices, wrong scores or feedback, an
accessibility blocker; **P2** a workaround exists; **P3** cosmetic.

## Phase 19 pass (6 December 2026, local stack)

Run in the built-in browser against the local API, web and admin apps, signed in as the local
test account (learner and staff roles).

| Area | Result |
| --- | --- |
| Web pages: overview, courses, a listening lesson with audio playback, review, tutor, writing, speaking, exams, grammar, vocabulary, mistakes, history, notifications, milestones, practice, progress, plans, settings | All loaded; every API request returned 2xx; no Content-Security-Policy violations; audio played from signed API links under the new policy |
| Admin pages: review queue, courses, recordings, exam papers, mock orals, users, AI reports, settings, AI usage, analytics, plans and prices, refunds, audit log | All loaded; every API request returned 2xx; no policy violations |
| Security headers | Present on the API, web and admin responses |
| Automated accessibility | New axe checks on plans, billing, consent and progress: no violations |

Not covered in this pass: Android on a device (the emulator work was set aside in phase 14);
AI journeys with live providers (no keys in this session); Safari, Firefox and Edge; a
screen-reader pass; staff MFA end to end. These stay on the release-candidate checklist.

Defects found and fixed in this phase are listed in docs/PHASE_PROGRESS.md (phase 19).

## Phase 20 pass (6 December 2026, local stack)

| Area | Result |
| --- | --- |
| Legal pages | `/privacy`, `/terms`, `/refunds`, `/ai` load signed out with the draft banner; no console errors |
| Send feedback | Sent from the web app (201); arrived in the admin Feedback queue with kind, app and page path; triaged to resolved with a note |
| Invites | Created a code in the admin app (shown once, form cleared), revoked it with a reason; the reason is in the audit log |
| Settings and Analytics | The Invite code required switch is listed; Analytics loads |
| Automated | Backend integration tests for the gate (staff ungated, wrong, used-up and revoked codes, launch switch), feedback and beta cohorts; web axe tests for the invite screen, feedback dialog and the four legal pages; mobile Jest for crash-report scrubbing |

The invite screen itself was checked by component tests, not in the browser: the local account
is staff, and staff are never gated.

**Defect found and fixed (P2):** on screens shorter than about 700 px the web menu was cut off
below "Plan", so the account menu (settings, sign out) could not be reached; the navigation now
scrolls inside the sidebar and the menu sheet.
