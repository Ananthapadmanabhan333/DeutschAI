# DeutschAI

**An AI German exam coach for adults who must prove their German** (Goethe, telc, ÖSD,
TestDaF), starting with learners in India: nurses, engineers, students and families moving to
Germany. DeutschAI combines a structured A1–C1 curriculum, a GraphRAG AI tutor with a 3D
linguistic knowledge graph, a German Reference & Drill Lab, writing, speaking, listening and
timed mock exams, and motivation that rewards real learning, on the web and on Android.

**Live deployment:** [https://deutschai-liart.vercel.app](https://deutschai-liart.vercel.app)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAnanthapadmanabhan333%2FDeutschAI)

> **Status: deployed live on Vercel (`feature/animation`), pre-commercial beta.** The full
> web app and FastAPI backend run together on Vercel Services at
> [deutschai-liart.vercel.app](https://deutschai-liart.vercel.app) backed by Supabase
> (PostgreSQL, Auth and Storage). Every feature below is built and covered by automated
> tests; live payments, push delivery, an iOS build and human sign-offs remain before public
> commercial launch. See [Project status](#project-status) for details.

## Contents

- [Live deployment (Vercel)](#live-deployment-vercel)
- [What learners get](#what-learners-get)
- [What staff get](#what-staff-get)
- [3D, animation and gamification](#3d-animation-and-gamification)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [First-time setup](#first-time-setup)
- [Running the system](#running-the-system)
- [Supabase (sign-in)](#supabase-sign-in)
- [Testing](#testing)
- [Quality gates and CI](#quality-gates-and-ci)
- [Performance budgets](#performance-budgets)
- [Configuration reference](#configuration-reference)
- [Logging](#logging)
- [The typed API client](#the-typed-api-client)
- [Project status](#project-status)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

## Live deployment (Vercel)

DeutschAI is deployed as a single-origin Vercel Services project configured in
[`vercel.json`](vercel.json) (region `bom1`, Mumbai):

- **Live Web App & API:** [https://deutschai-liart.vercel.app](https://deutschai-liart.vercel.app)
- **Health check:** [https://deutschai-liart.vercel.app/health/ready](https://deutschai-liart.vercel.app/health/ready)
- **Routing:** `/v1/*` and `/health/*` route directly to the FastAPI backend
  (`backend/src/deutschai/vercel_app.py`); all other routes serve the Next.js learner web app
  (`apps/web`) with `NEXT_PUBLIC_API_SAME_ORIGIN=true`.
- **Managed services:** Supabase PostgreSQL (transaction pooler), Supabase Auth (ES256 JWKS)
  and Supabase Storage (`DEUTSCHAI_OBJECT_STORE=supabase`), with Redis optional when
  `DEUTSCHAI_REDIS_URL` is omitted.

To deploy your own instance:

1. Click **Deploy with Vercel** above (or link this repo with `vercel link` and run
   `vercel --prod`).
2. Configure the Vercel project environment variables:
   - **Backend:** `DEUTSCHAI_ENVIRONMENT=production`, `DEUTSCHAI_DATABASE_URL`,
     `DEUTSCHAI_DATABASE_USES_TRANSACTION_POOLER=true`, `DEUTSCHAI_SUPABASE_URL`,
     `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY`, `DEUTSCHAI_OBJECT_STORE=supabase`, and optionally
     `DEUTSCHAI_GEMINI_API_KEY`, `DEUTSCHAI_OPENAI_API_KEY` and `DEUTSCHAI_REDIS_URL`.
   - **Web:** `NEXT_PUBLIC_API_SAME_ORIGIN=true`, `NEXT_PUBLIC_SUPABASE_URL`, and
     `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

## What learners get

| Area                           | What it does                                                                                                                                                                                                                                                                                                                                                                                                                   | Details                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| **Courses & Level Study Kits** | An original A1–C1 curriculum (5 full courses, 22 chapters, 43 lessons, 249 course quiz questions, 647 words, 40 grammar topics) with server-scored quizzes and per-question feedback, plus downloadable A1–C1 Level Study Kits (CEFR can-do checklists, Goethe/telc/TestDaF blueprints, Redemittel phrasebanks, graded readers and 4-week plans)                                                                               | [LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md)           |
| **Grammar, vocabulary & Lab**  | Grammar Academy, vocabulary search and collections, flashcards and der/die/das spaced-repetition reviews, mistake tracking, and the **German Reference & Drill Lab** (`/lab`: der/die/das suffix trainer, 4-case & adjective declension tables, verb conjugator, modal particles tone lab, false friends and idioms)                                                                                                           | [LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md)           |
| **AI tutor & Knowledge Graph** | Corrections, grammar explanations, translation, word help, sentence building, practice questions and streamed role plays across **14 everyday, workplace, clinical and academic scenarios** (A1–C1); powered by a multi-hop **German Linguistic GraphRAG engine** (`/v1/tutor/knowledge-graph`, 22 ontology nodes, 32 typed edges, 3D constellation explorer) with deterministic offline-safe synthesis when no LLM key is set | [TUTOR.md](docs/TUTOR.md)                               |
| **Writing**                    | Texts scored on versioned, clearly unofficial exam-style rubrics, with corrections and a stronger version                                                                                                                                                                                                                                                                                                                      | [WRITING.md](docs/WRITING.md)                           |
| **Speaking**                   | Recording, German speech recognition on DeutschAI's own server, a clarity score per word, model sentences read aloud, and AI feedback on spoken answers                                                                                                                                                                                                                                                                        | [SPEAKING.md](docs/SPEAKING.md)                         |
| **Listening**                  | Native-speaker recordings at four speeds, transcripts, dictation, comprehension questions and shadowing                                                                                                                                                                                                                                                                                                                        | [LISTENING.md](docs/LISTENING.md)                       |
| **Exams**                      | Timed mock exams in the Goethe A1 and telc A1 formats on original practice papers, practice for each part, readiness per module (labelled as a practice estimate), mock orals with a human examiner                                                                                                                                                                                                                            | [EXAMS.md](docs/EXAMS.md)                               |
| **Progress**                   | What DeutschAI knows about the learner, from checked results only, with explainable recommendations and adaptive practice                                                                                                                                                                                                                                                                                                      | [LEARNER_INTELLIGENCE.md](docs/LEARNER_INTELLIGENCE.md) |
| **Motivation**                 | A daily goal in minutes of real work, a streak with free monthly freezes, XP weighted towards producing German, levels, daily and weekly quests, milestones, an exam countdown, gentle reminders with quiet hours, and an opt-in weekly leaderboard under a pseudonym                                                                                                                                                          | [MOTIVATION.md](docs/MOTIVATION.md)                     |
| **Plans and billing**          | Plans with prices, renewal and cancellation terms in one view, usage meters, two-tap cancel, refunds and GST invoices (Razorpay on the web, Google Play through RevenueCat)                                                                                                                                                                                                                                                    | [BILLING.md](docs/BILLING.md)                           |
| **Auth & onboarding**          | Split-screen editorial sign-in, sign-up and password-reset flow with interactive "Wort des Moments" phrase cards, Google OAuth, live password strength feedback, and a fail-closed session proxy                                                                                                                                                                                                                               | [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)               |
| **Offline (mobile)**           | Chapter downloads, an event outbox that syncs when back online, data saver                                                                                                                                                                                                                                                                                                                                                     | [OFFLINE.md](docs/OFFLINE.md)                           |

Nothing is bought to keep a streak, nothing is presented as a loss, and every number shown
comes from the learner's own checked work (see the ethical-design checklist in
[MOTIVATION.md](docs/MOTIVATION.md)).

## What staff get

The **admin app** (a separate Next.js deployment, behind MFA):

- **Content workflow:** a review queue, and editors for courses, chapters, lessons, content
  blocks, exercises and questions of every type, grammar topics and vocabulary. Content goes
  from submit for review, to publish with a note, to archive.
- **Recordings:** upload, drafted transcripts, timed sentences and licensing.
- **Exams:** exam papers checked against their blueprints, mock orals for examiners, and result
  verification and calibration.
- **Operations:** users and roles (with reasons), a support console with data export, learners'
  AI reports, runtime settings and feature switches, AI usage, and an append-only audit log.
- **Billing:** plans and prices with two-person approval, the refund queue, and giving plans or
  refunding payments.
- **Analytics:** launch KPIs, the funnel and retention cohorts.

Details: [OPERATIONS.md](docs/OPERATIONS.md), [BILLING.md](docs/BILLING.md),
[ANALYTICS.md](docs/ANALYTICS.md).

## 3D, animation and gamification

An 11-stage programme on `feature/animation`
([ANIMATION_ARCHITECTURE.md](docs/animation/ANIMATION_ARCHITECTURE.md)). Its rules:

- Use the lightest tool that works: CSS first, Motion for presence, three.js only where 3D
  teaches something.
- 3D never blocks a page: it loads lazily and always has a still picture first.
- Respect reduced motion everywhere.
- Rewards come only from the server.

| Stage | What it added                                                                                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1–2   | An audit, the motion presets, `useCountUp`, quality levels, `SceneHost` (the single entry to 3D) and a procedural kit of German architecture built in code (half-timbered houses, a church, a Bahnhof, a castle), with no downloaded models                                    |
| 3     | A 3D landing hero: an evening town with a castle on the hill, a slow camera drift, a scroll path and floating German words with their articles                                                                                                                                 |
| 4     | Dashboard motion: a staggered entrance, ring and bar fills, XP counting up from the last visit, a streak flame with three states, hover lift                                                                                                                                   |
| 5     | A 3D **learning map** at `/courses/map`: five districts (A1 _das Dorf_ to C1 _die Universität_) opened by real course progress, with a flat map when 3D is off                                                                                                                 |
| 6     | Gamification screens on Achievements: level and rewards, quests, 30-day XP history and the opt-in leaderboard                                                                                                                                                                  |
| 7     | 3D **vocabulary rooms** at `/vocabulary/rooms` (kitchen, restaurant, city): pick an object to see its noun and add it to reviews                                                                                                                                               |
| 8     | Tutor presence and typing, a live speaking waveform, the exam countdown and results transitions                                                                                                                                                                                |
| 9     | Mobile: haptics (with a switch to turn them off), swipe-to-grade flashcards, and a 2D learning map                                                                                                                                                                             |
| 10    | Server-side gamification: an XP ledger per learner, day and source (upserted, never double-counted), levels, quests granted once per period, and an opt-in leaderboard with generated German pseudonyms (_Mutige Eule 27_)                                                     |
| 11    | Playwright browser checks (reduced motion, fallbacks, keyboard use, WebGL contexts released after leaving a scene), run in CI                                                                                                                                                  |
| 12+   | Interactive **3D Knowledge Graph constellation** (`graph-scene.tsx`) in the AI Tutor showing concentric A1–C1 linguistic rings and multi-hop GraphRAG retrieval pulses, plus procedural ambient effects (`ambient-fx.tsx` — twilight stars and golden fireflies) across scenes |

## Architecture

```
  Web (Next.js)   Admin (Next.js)   Mobile (Expo)
        \               |               /
         \______ typed API client _____/
                        |
   Vercel Services (vercel.json) · FastAPI modular monolith ── GraphRAG & AI gateway ── Gemini / OpenAI
                        |
        PostgreSQL (Supabase) · Redis (optional) · Supabase Storage / S3
```

- **One API for every client.** Clients never query the database directly; every table has
  deny-all row-level security ([ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md),
  ADR-004).
- **A modular monolith.** The backend modules (identity, content, learning, tutor, writing,
  speech, listening, exams, insights, billing, analytics, engagement, ai) talk to each other
  only through their `public.py` (ADR-001).
- **Supabase for sign-in and storage.** The API verifies ES256 JWTs via JWKS and supports
  Supabase Storage (`DEUTSCHAI_OBJECT_STORE=supabase`), S3, or in-memory storage for audio.
- **GraphRAG & AI gateway.** A 22-node / 32-edge German linguistic knowledge graph hydrated
  from PostgreSQL backs every tutor tool and role play (including a deterministic fallback
  when no external LLM key is configured), alongside versioned prompts, structured output,
  retries, fallback, circuit breakers, rate and spend limits, privacy redaction, and a
  metadata-only call ledger ([AI_GATEWAY.md](docs/AI_GATEWAY.md)).

More: [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md),
[DATABASE.md](docs/DATABASE.md), [API.md](docs/API.md).

## Repository layout

```
.
├── apps/
│   ├── web/            Next.js learner web app (App Router, TypeScript, Tailwind)
│   │   └── e2e/        Playwright browser checks (fixture API, no database needed)
│   ├── admin/          Next.js internal admin console (separate deployment)
│   └── mobile/         Expo (React Native) app: Android first, iOS later
├── backend/            FastAPI modular monolith (Python 3.13, uv, SQLAlchemy, Alembic)
│   ├── content/        Original A1–C1 course, grammar, vocabulary and listening YAML packs
│   └── src/deutschai/  Modules, GraphRAG tutor engine, and Vercel entrypoint (`vercel_app.py`)
├── packages/
│   ├── api-client/     TypeScript client generated from the backend's OpenAPI schema
│   ├── design-tokens/  Colour, type, radius and motion tokens; generates the apps' CSS
│   ├── domain/         Learner rules shared by web and mobile (routes, profile, learning map)
│   ├── logger/         Structured JSON logger shared by web, admin and mobile
│   ├── ui/             Shared web components (shadcn/ui on the design tokens)
│   └── tsconfig/       Shared TypeScript compiler settings
├── scripts/            Local Docker-free dev services (`local_dev_services.py`), sourcemap upload
├── infrastructure/
│   ├── docker/         Docker Compose development environment
│   ├── supabase/       Supabase CLI local-stack configuration
│   └── terraform/      AWS staging and production (validated, never applied)
├── docs/               Research, PRD, architecture, ADRs, database, API, feature docs
│   └── animation/      The 3D, animation and gamification programme
├── .github/workflows/  GitHub Actions CI, AI benchmark, deploy
├── vercel.json         Vercel Services configuration (Next.js frontend + FastAPI backend)
├── package.json        Root scripts (pnpm workspaces + Turborepo)
└── turbo.json          Task pipeline for the TypeScript workspaces
```

## Tech stack

| Layer         | Choice                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------- |
| Web and admin | Next.js 16, React 19, TypeScript (strict), Tailwind CSS 4, shadcn/ui, TanStack Query          |
| 3D and motion | three.js, React Three Fiber and drei (lazy chunks only), Motion, CSS keyframes                |
| Mobile        | Expo SDK 58, Expo Router, NativeWind, Reanimated, Gesture Handler, expo-haptics, SQLite       |
| Backend       | Python 3.13, FastAPI, SQLAlchemy (async), Alembic, Pydantic, structlog, uv                    |
| Data          | PostgreSQL 17 with pgvector (Supabase), Redis 8, S3-compatible object storage                 |
| AI            | Gemini and OpenAI through the in-house gateway; on-server speech recognition                  |
| Tooling       | pnpm 12 workspaces, Turborepo, Vitest, Jest, Playwright, pytest, Ruff, mypy, ESLint, Prettier |

## Prerequisites

| Tool                      | Version           | Notes                                                       |
| ------------------------- | ----------------- | ----------------------------------------------------------- |
| Node.js                   | 24 (see `.nvmrc`) |                                                             |
| pnpm                      | 12.15             | `corepack enable`; the version is pinned in `package.json`  |
| uv                        | 0.11+             | Installs Python 3.13 for the backend automatically          |
| Docker Desktop            | recent            | Postgres, Redis and the optional Supabase local stack       |
| Android emulator or phone | —                 | For the mobile app; native modules need a development build |

## First-time setup

From the repository root:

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

On Windows PowerShell, use `Copy-Item` with the same paths.

## Running the system

### Services in Docker, code on your machine (recommended)

```bash
pnpm services:up          # Postgres on 127.0.0.1:55432, Redis on 127.0.0.1:56379
pnpm backend:migrate      # apply Alembic migrations
pnpm backend:dev          # API on http://localhost:8000 (OpenAPI docs at /docs)
pnpm dev                  # web on http://localhost:3000, admin on http://localhost:3001
pnpm dev:mobile           # Expo dev server; press "a" for the Android emulator
```

Check the API: `curl http://localhost:8000/health/ready` should return
`{"status":"ok","checks":{"postgres":"ok","redis":"ok"}}`.

### Everything in Docker

```bash
pnpm stack:up             # builds the backend image, runs migrations, starts the API
pnpm services:down        # stops everything
```

The API container mounts `backend/src`, so code changes reload automatically.

### Without Docker (lightweight local services)

If Docker Desktop is unavailable, you can run a lightweight local in-memory Redis + ES256
Supabase-compatible Auth server alongside a local or hosted PostgreSQL instance:

```bash
uv run --directory backend python ../scripts/local_dev_services.py
```

State is kept under `.local-dev/` (git-ignored). For local development only.

### Mobile networking

The emulator and phones can't reach `localhost` on your computer. In
`apps/mobile/.env.local`:

- **Android emulator:** `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000`. Or forward the ports with
  `adb reverse tcp:8000 tcp:8000`, `adb reverse tcp:58321 tcp:58321` and
  `adb reverse tcp:8081 tcp:8081`.
- **Native modules** (SQLite, audio, notifications, haptics) need a development build:
  `pnpm --filter @deutschai/mobile android`, then `pnpm dev:mobile`. On Windows the native build
  can exceed the 260-character path limit; see
  [OFFLINE.md](docs/OFFLINE.md#building-and-testing).
- **A phone on the same Wi-Fi:** `EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:8000`.

## Supabase (sign-in)

DeutschAI uses Supabase for Postgres and Auth (ADR-003).

```bash
pnpm supabase:start       # Auth, Postgres, Studio (first run downloads images)
pnpm supabase:status      # prints the API URL and the publishable key
```

The local stack uses ports 58320–58329 and signs tokens with ES256, so the backend verifies
them with public keys and needs no secret. Set:

- **`backend/.env`:** `DEUTSCHAI_SUPABASE_URL=http://127.0.0.1:58321`. If the API runs in
  Docker, also set `DEUTSCHAI_SUPABASE_INTERNAL_URL=http://host.docker.internal:58321`.
- **Web and admin `.env.local`:** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:58321` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>`.
- **Mobile `.env.local`:** the same values with the `EXPO_PUBLIC_` prefix (`10.0.2.2` from the
  emulator).

Emails are caught by Mailpit at http://127.0.0.1:58324. Email confirmation is off locally.

For a hosted project, use `https://<project-ref>.supabase.co` and its publishable key in the
apps, and set only `DEUTSCHAI_SUPABASE_URL` in the backend. Staging and production refuse to
start with a shared JWT secret.

## Testing

| Scope               | Command                                          | What runs                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| All TypeScript      | `pnpm test`                                      | Vitest (web, admin, packages) and Jest (mobile) through Turborepo                                                                                                                                                                          |
| Browser checks      | `pnpm --filter @deutschai/web test:e2e`          | Playwright against a dev server with a fixture API: reduced motion, 3D fallbacks, keyboard use, WebGL contexts released, no XP sent from the client. Needs `pnpm --filter @deutschai/web exec playwright install chromium` once; no Docker |
| Backend unit        | `pnpm backend:test`                              | pytest without external services                                                                                                                                                                                                           |
| Backend integration | `pnpm backend:test:integration`                  | pytest against real Postgres and Redis (`pnpm services:up` first; reads `backend/.env`)                                                                                                                                                    |
| AI providers        | `pnpm backend:test:providers`                    | Live calls to the configured AI providers (needs keys)                                                                                                                                                                                     |
| Mobile bundle       | `pnpm --filter @deutschai/mobile export:android` | A full Metro bundle                                                                                                                                                                                                                        |
| Production builds   | `pnpm build`                                     | Next.js builds for web and admin                                                                                                                                                                                                           |

Integration tests are **skipped, never faked**, when `DEUTSCHAI_TEST_DATABASE_URL` and
`DEUTSCHAI_TEST_REDIS_URL` are not set. Component tests include axe accessibility checks.

## Quality gates and CI

```bash
pnpm check                # Prettier, ESLint, TypeScript and all TypeScript tests
pnpm format               # apply Prettier
pnpm backend:lint         # Ruff lint, Ruff format check, mypy (strict)
```

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pull requests and pushes to `main`:

| Job                     | Checks                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| Backend                 | Ruff, mypy, pytest including integration tests against Postgres (pgvector) and Redis containers        |
| Backend Docker image    | Builds the production image                                                                            |
| Web, admin and packages | Prettier, ESLint, TypeScript, Vitest, production builds, JavaScript budgets, Playwright browser checks |
| Mobile                  | Expo SDK check, ESLint, TypeScript, Jest, Android Metro bundle                                         |
| API contract            | Regenerates the API client and fails on any difference                                                 |
| Security                | pnpm audit, pip-audit, gitleaks over the full history                                                  |
| Terraform               | `fmt -check` and `validate` for staging and production                                                 |

A separate workflow runs the **AI benchmark** (110 cases) as a regression gate
([AI_BENCHMARK.md](docs/AI_BENCHMARK.md)).

## Performance budgets

`pnpm --filter @deutschai/web check:bundle` fails CI when a page's first-load JavaScript
(gzip) passes its budget. 3D code never counts: it loads in a separate chunk only when a scene
is about to appear, and never under reduced motion or with 3D turned off.

| Page                                                          | Now        | Budget      |
| ------------------------------------------------------------- | ---------- | ----------- |
| Landing                                                       | 296 KB     | 300 KB      |
| Sign-in                                                       | 378 KB     | 400 KB      |
| Dashboard                                                     | 406 KB     | 410 KB      |
| Progress, plans, learning map, achievements, vocabulary rooms | 392–398 KB | 410 KB each |

Learners can choose the 3D detail level or turn 3D off in Settings, "Motion and sound"
([PERFORMANCE_GUIDE.md](docs/animation/PERFORMANCE_GUIDE.md)).

## Configuration reference

| App        | File                     | Key variables                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend    | `backend/.env`           | `DEUTSCHAI_ENVIRONMENT`, `DEUTSCHAI_DATABASE_URL` (`postgresql+asyncpg://`), `DEUTSCHAI_DATABASE_USES_TRANSACTION_POOLER`, `DEUTSCHAI_REDIS_URL` (optional), `DEUTSCHAI_SUPABASE_URL`, `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY`, `DEUTSCHAI_OBJECT_STORE` (`memory`/`s3`/`supabase`), `DEUTSCHAI_SUPABASE_JWT_SECRET` (local only), `DEUTSCHAI_CORS_ALLOWED_ORIGINS`, `DEUTSCHAI_LOG_LEVEL`, `DEUTSCHAI_LOG_FORMAT`, AI provider keys |
| Web, admin | `apps/<app>/.env.local`  | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_API_SAME_ORIGIN`, `API_INTERNAL_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`), `APP_ENV`, `LOG_LEVEL`, `LOG_FORMAT`                                                                                                                                                                                                            |
| Mobile     | `apps/mobile/.env.local` | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                                                                                                                                                                                                                                                                                                                          |

Every app validates its configuration at startup. `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values
are bundled into client code: never put secrets in them.

## Logging

All services write one JSON object per line to stdout. Every line carries the same core
fields: `timestamp`, `level`, `event`, `service`, `environment` and `request_id`.

- **Correlation:** `proxy.ts` in the web and admin apps assigns an `X-Request-ID` and passes
  it to the API, which returns it in every error body (`correlation_id`).
- **Redaction:** values under keys such as `authorization`, `cookie`, `password`, `token`,
  `email` and `phone` are replaced with `[REDACTED]` at any depth.
- **Readable output locally:** `DEUTSCHAI_LOG_FORMAT=console` for the backend,
  `LOG_FORMAT=pretty` for the web apps.

## The typed API client

`packages/api-client` is generated from the backend's OpenAPI schema, so the apps cannot
drift from the API:

```bash
pnpm api-client:generate
```

Commit the regenerated `openapi.json` and `src/schema.d.ts`; CI fails if they are out of date.

## Project status

**Live & verified:**

- **Production deployment on Vercel:** [https://deutschai-liart.vercel.app](https://deutschai-liart.vercel.app)
  running Next.js (`apps/web`) and FastAPI (`backend`) as Vercel Services with Supabase
  PostgreSQL, Auth and Storage.
- **Automated tests on `feature/animation`:**
  - web: 245 component & unit tests (across 42 files, including Reference Lab, Level Study Kits
    and auth forms) and 11 Playwright browser checks
  - mobile: 85 tests; shared domain logic: 94 tests
  - backend: 492 unit tests (including GraphRAG ontology & synthesis tests), with Ruff and
    strict mypy clean across 202 source files
  - every JavaScript budget held

**Not yet verified, or not yet built:**

- **The animation programme on a real phone.** Mobile frame rates, haptics and touch are
  unmeasured on physical hardware.
- **Live payments.** Razorpay and RevenueCat need accounts and keys.
- **Push delivery.** It needs Firebase and APNs credentials.
- **An iOS build.** It needs a Mac or EAS Build.
- **The first AWS Terraform apply.** Currently hosted on Vercel + Supabase; AWS Terraform
  configs are validated but unapplied.
- **Human sign-offs:** a qualified teacher's review of the curriculum, legal review of the
  consent wording, and the product and design leads' ethical-design sign-off.

The phase-by-phase record is in [PHASE_PROGRESS.md](docs/PHASE_PROGRESS.md).

## Troubleshooting

| Problem                                                         | Fix                                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm backend:migrate` cannot connect                           | Start the services first (`pnpm services:up`) and check that `backend/.env` uses `127.0.0.1:55432`                                                                                                                                                                                      |
| Docker Desktop reports an unexpected error about a `.sock` file | Stale socket files from an earlier session. Quit Docker Desktop, rename `%LOCALAPPDATA%\Docker\run` and `%LOCALAPPDATA%\docker-secrets-engine` (for example to `run.stale-<date>`), then start it again. Avoid "Reset to factory defaults" unless you can lose local images and volumes |
| Postgres or Redis time out on Windows                           | Use `127.0.0.1`, not `localhost`: `localhost` may resolve to IPv6 first                                                                                                                                                                                                                 |
| A port is already in use                                        | Postgres 55432, Redis 56379, API 8000, web 3000, admin 3001, Playwright's dev server 3200, Supabase 58320–58329. Change the host port in `infrastructure/docker/compose.yaml` and the matching `.env` value                                                                             |
| The mobile app says "API unreachable"                           | Use `10.0.2.2` (emulator) or your LAN IP (phone), not `localhost`                                                                                                                                                                                                                       |
| `401 unauthenticated` from the API                              | The token's issuer must match `DEUTSCHAI_SUPABASE_URL` + `/auth/v1`. In Docker, set `DEUTSCHAI_SUPABASE_INTERNAL_URL`                                                                                                                                                                   |
| A 3D scene shows only its picture                               | Expected with reduced motion (decorative scenes), data saver, no WebGL, or 3D turned off in Settings. Otherwise check the browser console for a lost WebGL context                                                                                                                      |

## Documentation

| Topic                       | Documents                                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product and market          | [BUSINESS_MARKET_RESEARCH.md](docs/BUSINESS_MARKET_RESEARCH.md), [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md), [USER_STORIES.md](docs/USER_STORIES.md), [FEATURE_PRIORITY_MATRIX.md](docs/FEATURE_PRIORITY_MATRIX.md)                                                                                                    |
| Validation and launch       | [VALIDATION_STRATEGY.md](docs/VALIDATION_STRATEGY.md), [CUSTOMER_INTERVIEW_GUIDE.md](docs/CUSTOMER_INTERVIEW_GUIDE.md), [BETA_LAUNCH_PLAN.md](docs/BETA_LAUNCH_PLAN.md), [LAUNCH.md](docs/LAUNCH.md), [LEGAL_REVIEW.md](docs/LEGAL_REVIEW.md)                                                                                       |
| Architecture                | [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md), [TECH_STACK.md](docs/TECH_STACK.md), [ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md), [DATABASE.md](docs/DATABASE.md), [API.md](docs/API.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md)                                                                                |
| Design                      | [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [UI_COMPONENTS.md](docs/UI_COMPONENTS.md)                                                                                                                                                                                                                                                |
| Learning features           | [LEARNING_ENGINE.md](docs/LEARNING_ENGINE.md), [TUTOR.md](docs/TUTOR.md), [WRITING.md](docs/WRITING.md), [SPEAKING.md](docs/SPEAKING.md), [LISTENING.md](docs/LISTENING.md), [EXAMS.md](docs/EXAMS.md), [LEARNER_INTELLIGENCE.md](docs/LEARNER_INTELLIGENCE.md), [MOTIVATION.md](docs/MOTIVATION.md), [OFFLINE.md](docs/OFFLINE.md) |
| AI                          | [AI_GATEWAY.md](docs/AI_GATEWAY.md), [AI_BENCHMARK.md](docs/AI_BENCHMARK.md), [AI_EVALUATION_REPORT.md](docs/AI_EVALUATION_REPORT.md)                                                                                                                                                                                               |
| Business operations         | [BILLING.md](docs/BILLING.md), [ANALYTICS.md](docs/ANALYTICS.md), [OPERATIONS.md](docs/OPERATIONS.md)                                                                                                                                                                                                                               |
| Quality                     | [SECURITY.md](docs/SECURITY.md), [PERFORMANCE.md](docs/PERFORMANCE.md), [QA_TEST_PLAN.md](docs/QA_TEST_PLAN.md)                                                                                                                                                                                                                     |
| 3D, animation, gamification | [ANIMATION_ARCHITECTURE.md](docs/animation/ANIMATION_ARCHITECTURE.md), [PERFORMANCE_GUIDE.md](docs/animation/PERFORMANCE_GUIDE.md), [ASSET_MANIFEST.md](docs/animation/ASSET_MANIFEST.md), [TECHNOLOGY_AUDIT.md](docs/animation/TECHNOLOGY_AUDIT.md)                                                                                |
| Progress                    | [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md), [PHASE_PROGRESS.md](docs/PHASE_PROGRESS.md)                                                                                                                                                                                                                                  |

## License

This is a private repository. No licence has been chosen yet, so all rights are reserved by
the owner.
