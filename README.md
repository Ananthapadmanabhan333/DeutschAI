# DeutschAI

DeutschAI is a planned AI German exam coach for adults who must prove their German (Goethe, telc, ÖSD, TestDaF), starting with learners in India. This repository is the **development foundation**: the monorepo, tooling, backend platform layer, app shells, local infrastructure and CI.

> **Status: core product shell with a learning engine and an AI tutor.** Learners can create an account, set their route, level and exam, take A1–A2 lessons and quizzes, review vocabulary, and use the AI tutor (corrections, grammar, translation, words, practice and ten conversation scenarios) on the web. The tutor is verified live on Gemini and needs a provider key to run ([TUTOR.md](docs/TUTOR.md)). A Progress page explains what DeutschAI knows about the learner, from checked results only, and suggests what to do next, with ungraded adaptive practice ([LEARNER_INTELLIGENCE.md](docs/LEARNER_INTELLIGENCE.md)). Writing practice scores texts on versioned, clearly unofficial exam-style rubrics, with corrections and a stronger version ([WRITING.md](docs/WRITING.md)). An AI benchmark of 110 cases measures the tutor, compares models and guards against regressions ([AI_BENCHMARK.md](docs/AI_BENCHMARK.md), results in [AI_EVALUATION_REPORT.md](docs/AI_EVALUATION_REPORT.md)). Speaking practice records the learner, recognises German speech on DeutschAI's own server, scores how clearly each word was understood, reads model sentences aloud, and gives AI feedback on spoken answers ([SPEAKING.md](docs/SPEAKING.md)). Listening lessons play native-speaker recordings at four speeds, with transcripts, dictation, comprehension questions and shadowing; staff upload, check and license recordings in the admin app ([LISTENING.md](docs/LISTENING.md)). Exam preparation runs timed mock exams in the Goethe A1 and telc A1 formats on original practice papers, with practice for each part, readiness per exam module labelled as a practice estimate, mock orals with a human examiner and opt-in result reporting for calibration ([EXAMS.md](docs/EXAMS.md)). Payments are not built. See [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [DATABASE.md](docs/DATABASE.md) and [API.md](docs/API.md).

## Contents

- [Repository layout](#repository-layout)
- [What is implemented](#what-is-implemented)
- [Prerequisites](#prerequisites)
- [First-time setup](#first-time-setup)
- [Running the system](#running-the-system)
- [Supabase](#supabase)
- [Testing](#testing)
- [Linting and formatting](#linting-and-formatting)
- [Logging](#logging)
- [Configuration reference](#configuration-reference)
- [The typed API client](#the-typed-api-client)
- [Continuous integration](#continuous-integration)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

## Repository layout

```
.
├── apps/
│   ├── web/            Next.js learner web app (App Router, TypeScript, Tailwind)
│   ├── admin/          Next.js internal admin console (separate deployment)
│   └── mobile/         Expo (React Native) app: Android first, iOS later
├── backend/            FastAPI modular monolith (Python 3.13, uv, SQLAlchemy, Alembic)
├── packages/
│   ├── api-client/     TypeScript client generated from the backend's OpenAPI schema
│   ├── design-tokens/  Colour, type, radius and motion tokens; generates the apps' CSS
│   ├── domain/         Learner rules shared by web and mobile (routes, profile, auth forms)
│   ├── logger/         Structured JSON logger shared by web, admin and mobile
│   └── tsconfig/       Shared TypeScript compiler settings
├── infrastructure/
│   ├── docker/         Docker Compose development environment
│   ├── supabase/       Supabase CLI local-stack configuration
│   └── terraform/      Cloud infrastructure (not implemented yet; see its README)
├── docs/               Market research, PRD, validation plan, architecture, ADRs, database and API
├── .github/workflows/  GitHub Actions CI
├── package.json        Root scripts (pnpm workspaces + Turborepo)
└── turbo.json          Task pipeline for the TypeScript workspaces
```

## What is implemented

| Area               | Implemented                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Not yet                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo**       | pnpm workspaces, Turborepo pipeline, shared TypeScript config, Prettier, EditorConfig                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                                                                                                                                           |
| **Backend**        | FastAPI app factory; typed settings; async SQLAlchemy sessions; Redis client; Supabase JWT verification (JWKS with rotation, HS256 for local only); RFC 9457 errors; request IDs; structured logging; health checks. Modules: identity (users, roles, permissions, profiles), content (catalogue, staff CRUD, submit-for-review and publish-with-note workflow, curriculum importer), learning (sessions, server-scored attempts answered one question at a time, lesson completion, progress, mistakes, spaced-repetition review cards, vocabulary collections, learning history), tutor (corrections, explanations, translation, practice, streamed role plays in ten scenarios, the graded-question rule; [TUTOR.md](docs/TUTOR.md)), writing (tasks, versioned rubrics, AI evaluation checked against the rubric; [WRITING.md](docs/WRITING.md)), speech (consent, recordings in private object storage, on-server speech recognition, clarity scoring with a confidence gate, spoken-answer feedback; [SPEAKING.md](docs/SPEAKING.md)), listening (recordings with licensing, signed and cached audio links, dictation, listening progress; [LISTENING.md](docs/LISTENING.md)), exams (versioned exam blueprints, practice papers, server-timed mocks, scoring per blueprint, readiness, reported results, calibration, mock orals; [EXAMS.md](docs/EXAMS.md)), insights (learner model from checked evidence, explainable recommendations, adaptive practice, the practice experiment; [LEARNER_INTELLIGENCE.md](docs/LEARNER_INTELLIGENCE.md)), billing (plan catalogue, one entitlement per account, usage metering against allowances, sandbox and Razorpay web payments, Google Play through RevenueCat, renewals with grace, two-tap cancel, refunds, GST invoices; [BILLING.md](docs/BILLING.md)), analytics (launch KPIs from the service's records, opt-in pseudonymous product events, metrics dictionary; [ANALYTICS.md](docs/ANALYTICS.md)), engagement (notifications, achievements), ai (gateway for Gemini and OpenAI: versioned prompts, structured output, retries, timeouts, fallback, circuit breakers, rate and spend limits, privacy redaction, metadata-only call ledger with estimated cost; [AI_GATEWAY.md](docs/AI_GATEWAY.md)); `/v1` API with cursor pagination ([API.md](docs/API.md)) | Live runs against Razorpay and RevenueCat (need accounts and keys), Celery workers (the scheduler process runs the periodic jobs meanwhile) |
| **Database**       | Alembic (async): foundation migration (extensions, `platform` schema, deny-all RLS helper) the core domain migration (6 module schemas, 24 tables, constraints, indexes, owner-checked composite foreign keys) and the learning-engine migration (review cards and logs, collections); original A1 and A2 curriculum (24 lessons, 317 questions, 301 words, 25 grammar topics) loaded by an importer ([DATABASE.md](docs/DATABASE.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Tables for the features listed above; qualified-teacher review of the curriculum                                                            |
| **Web**            | Next.js 16 learner app: landing page, sign-in, sign-up, password reset, four-step onboarding, and a signed-in app on real API data: course catalogue (A1–C1), course and lesson pages, interactive quizzes with per-question feedback, lesson completion, Grammar Academy, vocabulary search and collections, flashcard and der/die/das reviews, learning history, mistakes, notifications and settings ([LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md)); the AI tutor with streamed conversation practice and inline corrections ([TUTOR.md](docs/TUTOR.md)); a Progress page and adaptive practice ([LEARNER_INTELLIGENCE.md](docs/LEARNER_INTELLIGENCE.md)); writing practice with rubric scores ([WRITING.md](docs/WRITING.md)); speaking practice with a recorder, model audio and a microphone in role plays ([SPEAKING.md](docs/SPEAKING.md)); listening lessons with a multi-speed player, transcripts, dictation and shadowing ([LISTENING.md](docs/LISTENING.md)); exam preparation with an exam plan, timed mocks, part practice, readiness and mock orals ([EXAMS.md](docs/EXAMS.md)); shadcn/ui components on shared design tokens; TanStack Query; dark mode; route protection in `proxy.ts` ([DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)); daily goal, streak with free freezes, XP, milestones, exam countdown and reminder settings ([MOTIVATION.md](docs/MOTIVATION.md)); plans with prices, renewal and cancellation terms in one view, a test checkout, Plan and billing with usage meters, two-tap cancel, refunds and invoices ([BILLING.md](docs/BILLING.md)); this week against the plan, the Monday weekly summary, mistake and mock-exam trends, and a usage-sharing choice ([ANALYTICS.md](docs/ANALYTICS.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Payments                                                                                                                                    |
| **Admin**          | Next.js content workflow for staff: review queue, course, chapter and lesson editor, content blocks, exercises and questions of every type, grammar topics, vocabulary, recordings (upload, drafted transcripts, timed sentences, licensing), exam papers checked against their blueprints, mock orals for examiners, and result verification and calibration for support; submit for review, publish with a note, archive; permission-gated by role; operations: users and roles with reasons, a support console with data export, learners' AI reports, runtime settings and feature switches, AI usage, and an append-only audit log, all behind MFA ([OPERATIONS.md](docs/OPERATIONS.md)); plans and prices with two-person price approval, the refund queue, and giving plans or refunding payments from a learner's page ([BILLING.md](docs/BILLING.md)); an Analytics dashboard of the launch KPIs, funnel and retention cohorts for product analysts ([ANALYTICS.md](docs/ANALYTICS.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Staff MFA, user and role management UI, editing published content in place                                                                  |
| **Mobile**         | Expo SDK 58 app (Android development build; iOS code only) with Expo Router and NativeWind: sign-in, onboarding, and tabs Home, Learn, Practice, Exams and Me covering the web app's learner features (courses and lessons, review, mistakes, grammar, vocabulary, listening, practice, the streamed AI tutor, writing, speaking with the microphone, exam papers and timed mocks, progress, history, notifications); offline chapter downloads with an event outbox that syncs when back online, an online/offline bar, data saver, opt-in reminders with deep links, the microphone permission flow and an update prompt ([OFFLINE.md](docs/OFFLINE.md)); the same daily goal, streak, milestones and reminder settings; the Plan screen with usage meters and a Google Play management link; weekly summary, mistake trends and usage-sharing choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Push delivery (needs Firebase and APNs credentials), an iOS build (needs a Mac or EAS Build), mock-oral requests and result reporting       |
| **Infrastructure** | Docker Compose (Postgres 17 + pgvector, Redis 8, migrations, API with hot reload); Supabase CLI config; production Dockerfiles for the API, web and admin; Terraform for AWS staging and production and a deploy workflow, validated but never applied ([DEPLOYMENT.md](docs/DEPLOYMENT.md)); a scheduler for the periodic jobs; Sentry error reporting, off until a DSN is set ([LAUNCH.md](docs/LAUNCH.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | An AWS account and the first apply, Celery workers                                                                                          |
| **Quality**        | Ruff, mypy (strict), ESLint, TypeScript strict, Prettier; pytest, Vitest, Jest with axe accessibility checks; GitHub Actions CI with dependency and secret scanning (pnpm audit, pip-audit, gitleaks) and web JavaScript budgets; security headers, request size cap and rate limits ([SECURITY.md](docs/SECURITY.md)); a load script ([PERFORMANCE.md](docs/PERFORMANCE.md)); the QA test plan ([QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | External penetration test, end-to-end browser and device tests, staging load test                                                           |

## Prerequisites

| Tool                               | Version                       | Notes                                                                                      |
| ---------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| Node.js                            | 24 (active LTS; see `.nvmrc`) |                                                                                            |
| pnpm                               | 12.15                         | Enable with `corepack enable`; the version is pinned in `package.json`                     |
| uv                                 | 0.11+                         | Installs and manages Python 3.13 for the backend automatically                             |
| Docker Desktop                     | Recent                        | For Postgres, Redis and the optional Supabase local stack                                  |
| Android Studio emulator or a phone | —                             | For the mobile app. Expo Go works if it supports SDK 58; otherwise use a development build |

Python does not need to be installed separately: `uv` downloads the version in `backend/.python-version`.

## First-time setup

Run from the repository root.

```bash
corepack enable
pnpm install
uv sync --directory backend
```

Create local environment files from the templates (they are git-ignored):

```bash
cp backend/.env.example backend/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env.local
cp apps/mobile/.env.example apps/mobile/.env.local
```

On Windows PowerShell, use `Copy-Item` instead of `cp`, with the same paths.

## Running the system

### Option A: services in Docker, code on your machine (recommended for development)

```bash
pnpm services:up          # Postgres on 127.0.0.1:55432, Redis on 127.0.0.1:56379
pnpm backend:migrate      # apply Alembic migrations
pnpm backend:dev          # API on http://localhost:8000 (docs at /docs)
pnpm dev                  # web on http://localhost:3000, admin on http://localhost:3001
pnpm dev:mobile           # Expo dev server; press "a" for the Android emulator
```

Check the API: `curl http://localhost:8000/health/ready` should return `{"status":"ok","checks":{"postgres":"ok","redis":"ok"}}`. The web and admin home pages show the same check.

### Option B: everything in Docker

```bash
pnpm stack:up             # builds the backend image, runs migrations, starts the API
```

The API container mounts `backend/src`, so code changes reload automatically. Stop everything with `pnpm services:down`.

### Mobile networking

The emulator and phones cannot reach `localhost` on your computer. In `apps/mobile/.env.local`:

- Android emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000`, or keep `localhost` and forward
  the ports: `adb reverse tcp:8000 tcp:8000`, `adb reverse tcp:58321 tcp:58321` and
  `adb reverse tcp:8081 tcp:8081` (Metro).
- Native modules (SQLite, audio, notifications) need a development build, not Expo Go:
  `pnpm --filter @deutschai/mobile android` builds and installs it (the first build downloads
  the Android NDK and CMake, a few GB). Then `pnpm dev:mobile` serves the JavaScript. On Windows
  the native build can exceed the 260-character path limit; see
  [OFFLINE.md](docs/OFFLINE.md#building-and-testing) for the fix.
- Physical phone on the same Wi-Fi: `EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:8000`, and add that origin to `DEUTSCHAI_CORS_ALLOWED_ORIGINS` only if you use the web build.

## Supabase

DeutschAI uses Supabase for **Postgres and Auth** (see [ADR-003](docs/ARCHITECTURE_DECISIONS.md)). Clients never query the database directly; all data goes through the API (ADR-004).

**Local Supabase stack** (Docker required):

```bash
pnpm supabase:start       # starts Auth, Postgres, Studio and more (first run downloads images)
pnpm supabase:status      # prints the API URL and the publishable key
```

The stack uses ports 58320–58329, so it can run next to another project's Supabase stack on the default ports. It signs user tokens with ES256, so the backend verifies them with the public keys and needs no secret. Then set:

- `backend/.env`: `DEUTSCHAI_SUPABASE_URL=http://127.0.0.1:58321`. If the API runs in Docker (`pnpm stack:up`), also set `DEUTSCHAI_SUPABASE_INTERNAL_URL=http://host.docker.internal:58321`, which is where the container fetches the signing keys.
- `apps/web/.env.local` and `apps/admin/.env.local`: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:58321` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>`.
- `apps/mobile/.env.local`: the same values with the `EXPO_PUBLIC_` prefix (use `http://10.0.2.2:58321` and `http://10.0.2.2:8000` from the Android emulator).

Emails (confirmation, password reset) are caught by Mailpit at http://127.0.0.1:58324. Email confirmation is off locally, so sign-up signs you straight in.

**Hosted Supabase project:** use `https://<project-ref>.supabase.co` and the project's publishable key in the apps. In the backend, set only `DEUTSCHAI_SUPABASE_URL`; tokens are verified with the project's public signing keys (`/auth/v1/.well-known/jwks.json`). Staging and production refuse to start with a shared JWT secret.

To test sign-in end to end, create an account at http://localhost:3000/sign-up (or in the mobile app). For the API alone, call `GET /v1/auth/whoami` with `Authorization: Bearer <access token>`.

## Testing

| Scope                     | Command                                          | What runs                                                                                   |
| ------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Everything TypeScript     | `pnpm test`                                      | Vitest (web, admin, packages) and Jest (mobile) through Turborepo                           |
| Backend unit tests        | `pnpm backend:test`                              | pytest without external services                                                            |
| Backend integration tests | `pnpm backend:test:integration`                  | pytest against real Postgres and Redis (run `pnpm services:up` first; reads `backend/.env`) |
| Mobile Android bundle     | `pnpm --filter @deutschai/mobile export:android` | Full Metro bundle, proves the app and workspace packages resolve                            |
| Production builds         | `pnpm build`                                     | Next.js builds for web and admin                                                            |

Integration tests are skipped (not faked) when `DEUTSCHAI_TEST_DATABASE_URL` and `DEUTSCHAI_TEST_REDIS_URL` are not set. They use the separate `deutschai_test` database that Docker Compose creates on first start.

## Linting and formatting

```bash
pnpm check                # Prettier check, ESLint, TypeScript, and all TypeScript tests
pnpm format               # apply Prettier
pnpm backend:lint         # Ruff lint, Ruff format check, mypy (strict)
```

The backend is formatted with `ruff format`; Prettier ignores `backend/` and `docs/`.

## Logging

All services write **one JSON object per line to stdout** with the same core fields, so a log collector can merge them:

| Field         | Meaning                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------- |
| `timestamp`   | ISO 8601, UTC                                                                                   |
| `level`       | `debug`, `info`, `warning`/`warn`, `error`                                                      |
| `event`       | A dotted event name, for example `request.completed`, `api.not_ready`                           |
| `service`     | `deutschai-api`, `deutschai-web`, `deutschai-admin`, `deutschai-mobile`, `deutschai-migrations` |
| `environment` | `local`, `test`, `staging`, `production`                                                        |
| `request_id`  | Correlation ID (see below)                                                                      |

- **Backend:** structlog; Uvicorn, SQLAlchemy and Alembic logs go through the same pipeline. Every request produces one `request.completed` event with method, path, status and duration. Set `DEUTSCHAI_LOG_FORMAT=console` for readable local output.
- **Web and admin:** `@deutschai/logger` on the server side (`LOG_FORMAT=pretty` locally).
- **Mobile:** `@deutschai/logger`, readable in development and JSON in release builds.
- **Correlation:** `proxy.ts` in the web and admin apps assigns an `X-Request-ID`, passes it to Server Components and the API, and returns it to the browser. The API accepts a well-formed inbound ID or creates one and returns it in the response header and in every error body (`correlation_id`).
- **Redaction:** values under keys such as `authorization`, `cookie`, `password`, `token`, `email` and `phone` are replaced with `[REDACTED]` at any depth, in both Python and TypeScript.

## Configuration reference

| App        | File                                              | Key variables                                                                                                                                                                                                                                                                                                      |
| ---------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend    | `backend/.env` (template: `backend/.env.example`) | `DEUTSCHAI_ENVIRONMENT`, `DEUTSCHAI_DATABASE_URL` (must use `postgresql+asyncpg://`), `DEUTSCHAI_DATABASE_USES_TRANSACTION_POOLER`, `DEUTSCHAI_REDIS_URL`, `DEUTSCHAI_SUPABASE_URL`, `DEUTSCHAI_SUPABASE_JWT_SECRET` (local only), `DEUTSCHAI_CORS_ALLOWED_ORIGINS`, `DEUTSCHAI_LOG_LEVEL`, `DEUTSCHAI_LOG_FORMAT` |
| Web, admin | `apps/<app>/.env.local`                           | `NEXT_PUBLIC_API_URL`, `API_INTERNAL_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_ENV`, `LOG_LEVEL`, `LOG_FORMAT`                                                                                                                                                                |
| Mobile     | `apps/mobile/.env.local`                          | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                                                                                                                                                                                                          |

Every app validates its configuration at startup and reports problems clearly. `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values are bundled into client code: never put secrets in them.

## The typed API client

`packages/api-client` is generated from the backend's OpenAPI schema, so the TypeScript apps cannot drift from the API:

```bash
pnpm api-client:generate
```

This exports the schema without starting any service (`backend/src/deutschai/export_openapi.py`), then runs `openapi-typescript`. Commit the regenerated `openapi.json` and `src/schema.d.ts`; CI fails if they are out of date.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`:

| Job                     | Checks                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Backend                 | Ruff lint and format, mypy, pytest including integration tests against Postgres (pgvector) and Redis service containers |
| Backend Docker image    | Builds the production (`runtime`) image                                                                                 |
| Web, admin and packages | Prettier, ESLint, TypeScript, Vitest, Next.js production builds, web JavaScript budgets                                 |
| Mobile                  | Expo SDK version check, ESLint, TypeScript, Jest, Android Metro bundle                                                  |
| API contract            | Regenerates the API client and fails on any difference                                                                  |
| Security                | pnpm audit (high and critical), pip-audit, gitleaks over the full history                                               |
| Terraform               | `fmt -check` and `validate` for staging and production (no AWS credentials)                                             |

## Troubleshooting

| Problem                                                                                                                                                                                                                  | Fix                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm backend:migrate` cannot connect                                                                                                                                                                                    | Start the services first (`pnpm services:up`) and check `backend/.env` uses `127.0.0.1:55432`                                                                                                               |
| Docker Desktop shows "An unexpected error occurred" about a `.sock` file (for example `sailor-ingest.sock` or `engine.sock`)                                                                                             | Stale Unix-socket files from an earlier session. They cannot be deleted ("The file cannot be accessed by the system"), but their folders can be renamed: quit Docker Desktop, rename `%LOCALAPPDATA%\Docker |
| un`and`%LOCALAPPDATA%\docker-secrets-engine`(for example to`run.stale-<date>`), then start Docker Desktop, which recreates them. Avoid "Reset to factory defaults" unless you are happy to lose local images and volumes |
| Redis or Postgres connections time out on Windows                                                                                                                                                                        | Use `127.0.0.1` rather than `localhost` in `.env` files: `localhost` can resolve to IPv6 first, and Docker Desktop's IPv6 port forwarding may stall                                                         |
| Port already in use                                                                                                                                                                                                      | Postgres (55432), Redis (56379), API (8000), web (3000), admin (3001), Supabase CLI (58320–58329). Change the left-hand port in `infrastructure/docker/compose.yaml` and the matching `.env` value          |
| The mobile app says "API unreachable"                                                                                                                                                                                    | Use `10.0.2.2` (emulator) or your LAN IP (phone), not `localhost`                                                                                                                                           |
| `401 unauthenticated` from `/v1/auth/whoami`                                                                                                                                                                             | The token's issuer must match `DEUTSCHAI_SUPABASE_URL` + `/auth/v1`. If the API runs in Docker, set `DEUTSCHAI_SUPABASE_INTERNAL_URL` so it can fetch the signing keys                                      |

## Documentation

| Document                                                                                                                                                                  | Purpose                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [BUSINESS_MARKET_RESEARCH.md](docs/BUSINESS_MARKET_RESEARCH.md)                                                                                                           | Market, competitors, segments, positioning                                                                            |
| [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md)                                                                                                                   | Modules M01–M16 and release scope                                                                                     |
| [USER_STORIES.md](docs/USER_STORIES.md) · [FEATURE_PRIORITY_MATRIX.md](docs/FEATURE_PRIORITY_MATRIX.md)                                                                   | Backlog and prioritisation                                                                                            |
| [VALIDATION_STRATEGY.md](docs/VALIDATION_STRATEGY.md) · [CUSTOMER_INTERVIEW_GUIDE.md](docs/CUSTOMER_INTERVIEW_GUIDE.md) · [BETA_LAUNCH_PLAN.md](docs/BETA_LAUNCH_PLAN.md) | Validation before building                                                                                            |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) · [TECH_STACK.md](docs/TECH_STACK.md) · [ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md)                 | Architecture, stack and decisions                                                                                     |
| [DATABASE.md](docs/DATABASE.md)                                                                                                                                           | Schemas, ER diagrams, constraints, user-data isolation                                                                |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)                                                                                                                                 | Tokens, components, screens and auth flows for web and mobile                                                         |
| [UI_COMPONENTS.md](docs/UI_COMPONENTS.md)                                                                                                                                 | The shared web components and the learner app shell, with variants and when to use each                               |
| [API.md](docs/API.md)                                                                                                                                                     | Versioning, auth, permissions, pagination, errors, endpoints                                                          |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) · [PHASE_PROGRESS.md](docs/PHASE_PROGRESS.md)                                                                       | Build order, external dependencies, and verified status of each phase                                                 |
| [LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md)                                                                                                                             | Courses, quizzes, scoring, spaced repetition, content workflow and curriculum                                         |
| [AI_GATEWAY.md](docs/AI_GATEWAY.md)                                                                                                                                       | AI providers, prompts, structured output, limits, cost, privacy and logging                                           |
| [AI_BENCHMARK.md](docs/AI_BENCHMARK.md) · [AI_EVALUATION_REPORT.md](docs/AI_EVALUATION_REPORT.md)                                                                         | AI benchmark: suites, measures, regression gate, model comparison and results                                         |
| [SPEAKING.md](docs/SPEAKING.md)                                                                                                                                           | Speaking: recording, recognition, scoring, consent, storage and the speech check                                      |
| [LISTENING.md](docs/LISTENING.md)                                                                                                                                         | Listening: recordings, licensing, signed audio, dictation, progress and the admin workflow                            |
| [EXAMS.md](docs/EXAMS.md)                                                                                                                                                 | Exams: formats, practice papers, timed mocks, scoring, readiness and calibration                                      |
| [SECURITY.md](docs/SECURITY.md) · [PERFORMANCE.md](docs/PERFORMANCE.md) · [QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md)                                                         | Threat model, ASVS review and open risks; load test and budgets; test plan and launch criteria                        |
| [LAUNCH.md](docs/LAUNCH.md) · [DEPLOYMENT.md](docs/DEPLOYMENT.md) · [LEGAL_REVIEW.md](docs/LEGAL_REVIEW.md)                                                               | Launch gates, closed beta, scheduler and error reporting; infrastructure and deploys; legal drafts and open questions |
