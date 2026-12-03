# DeutschAI

DeutschAI is a planned AI German exam coach for adults who must prove their German (Goethe, telc, ÖSD, TestDaF), starting with learners in India. This repository is the **development foundation**: the monorepo, tooling, backend platform layer, app shells, local infrastructure and CI.

> **Status: foundation only.** No learner features (courses, exams, AI tutor, payments) exist yet. The apps show a status screen that checks configuration and the live API, which is real functionality, not a mock-up of the product. Product scope and architecture are in [`docs/`](docs/).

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
│   ├── logger/         Structured JSON logger shared by web, admin and mobile
│   └── tsconfig/       Shared TypeScript compiler settings
├── infrastructure/
│   ├── docker/         Docker Compose development environment
│   ├── supabase/       Supabase CLI local-stack configuration
│   └── terraform/      Cloud infrastructure (not implemented yet; see its README)
├── docs/               Market research, PRD, user stories, validation plan, architecture, ADRs
├── .github/workflows/  GitHub Actions CI
├── package.json        Root scripts (pnpm workspaces + Turborepo)
└── turbo.json          Task pipeline for the TypeScript workspaces
```

## What is implemented

| Area               | Implemented                                                                                                                                                                                                                                                                                                                                                                                      | Not yet                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| **Monorepo**       | pnpm workspaces, Turborepo pipeline, shared TypeScript config, Prettier, EditorConfig                                                                                                                                                                                                                                                                                                            | —                                                                                              |
| **Backend**        | FastAPI app factory; typed settings from environment variables; async SQLAlchemy engine and per-request sessions (with Supabase transaction-pooler support); Redis client; Supabase JWT verification (JWKS for asymmetric keys with rotation, HS256 for local only); RFC 9457 problem+json errors; request-ID middleware; structured logging; `/health/live`, `/health/ready`, `/v1/auth/whoami` | All feature modules (identity, content, exams, AI, billing, …), Celery workers, the AI gateway |
| **Database**       | Alembic (async) with the first migration: `extensions` and `platform` schemas, pgcrypto, pg_trgm, pgvector, and a table-hardening helper that enables deny-all Row-Level Security                                                                                                                                                                                                                | Feature tables                                                                                 |
| **Web and admin**  | Next.js 16 apps with validated environment config, Supabase SSR clients, session refresh and request IDs in `proxy.ts`, a live API status check, a session check                                                                                                                                                                                                                                 | Sign-in screens, any product UI; admin staff authentication with MFA                           |
| **Mobile**         | Expo SDK 58 app with Expo Router, validated config, Supabase client with chunked SecureStore session storage, typed API client, live API status screen                                                                                                                                                                                                                                           | Sign-in, offline content and sync, any product UI                                              |
| **Infrastructure** | Docker Compose (Postgres 17 + pgvector, Redis 8, migrations, API with hot reload); Supabase CLI config; production backend Dockerfile                                                                                                                                                                                                                                                            | Terraform for AWS, deployment pipelines                                                        |
| **Quality**        | Ruff, mypy (strict), ESLint, TypeScript strict, Prettier; pytest, Vitest, Jest; GitHub Actions CI                                                                                                                                                                                                                                                                                                | End-to-end browser and device tests                                                            |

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

- Android emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000`
- Physical phone on the same Wi-Fi: `EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:8000`, and add that origin to `DEUTSCHAI_CORS_ALLOWED_ORIGINS` only if you use the web build.

## Supabase

DeutschAI uses Supabase for **Postgres and Auth** (see [ADR-003](docs/ARCHITECTURE_DECISIONS.md)). Clients never query the database directly; all data goes through the API (ADR-004).

**Local Supabase stack** (Docker required):

```bash
pnpm supabase:start       # starts Auth, Postgres, Studio and more (first run downloads images)
pnpm supabase:status      # prints the API URL, publishable key and JWT secret
```

Then set:

- `backend/.env`: `DEUTSCHAI_SUPABASE_URL=http://127.0.0.1:54321` and `DEUTSCHAI_SUPABASE_JWT_SECRET=<JWT secret from status>` (the HS256 secret is accepted only in `local` and `test` environments).
- `apps/web/.env.local` and `apps/admin/.env.local`: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>`.
- `apps/mobile/.env.local`: the same values with the `EXPO_PUBLIC_` prefix (use `http://10.0.2.2:54321` from the Android emulator).

**Hosted Supabase project:** use `https://<project-ref>.supabase.co` and the project's publishable key in the apps. In the backend, set only `DEUTSCHAI_SUPABASE_URL`; tokens are verified with the project's public signing keys (`/auth/v1/.well-known/jwks.json`). Staging and production refuse to start with a shared JWT secret.

To test sign-in end to end, call `GET /v1/auth/whoami` with `Authorization: Bearer <access token>`. Sign-in screens are not built yet, so obtain a token from Supabase directly (for example with `supabase-js` or the Auth API).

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
| Web, admin and packages | Prettier, ESLint, TypeScript, Vitest, Next.js production builds                                                         |
| Mobile                  | Expo SDK version check, ESLint, TypeScript, Jest, Android Metro bundle                                                  |
| API contract            | Regenerates the API client and fails on any difference                                                                  |

## Troubleshooting

| Problem                                                                                                                                                                                                                  | Fix                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm backend:migrate` cannot connect                                                                                                                                                                                    | Start the services first (`pnpm services:up`) and check `backend/.env` uses `127.0.0.1:55432`                                                                                                               |
| Docker Desktop shows "An unexpected error occurred" about a `.sock` file (for example `sailor-ingest.sock` or `engine.sock`)                                                                                             | Stale Unix-socket files from an earlier session. They cannot be deleted ("The file cannot be accessed by the system"), but their folders can be renamed: quit Docker Desktop, rename `%LOCALAPPDATA%\Docker |
| un`and`%LOCALAPPDATA%\docker-secrets-engine`(for example to`run.stale-<date>`), then start Docker Desktop, which recreates them. Avoid "Reset to factory defaults" unless you are happy to lose local images and volumes |
| Redis or Postgres connections time out on Windows                                                                                                                                                                        | Use `127.0.0.1` rather than `localhost` in `.env` files: `localhost` can resolve to IPv6 first, and Docker Desktop's IPv6 port forwarding may stall                                                         |
| Port already in use                                                                                                                                                                                                      | Postgres (55432), Redis (56379), API (8000), web (3000), admin (3001), Supabase CLI (54321–54329). Change the left-hand port in `infrastructure/docker/compose.yaml` and the matching `.env` value          |
| The mobile app says "API unreachable"                                                                                                                                                                                    | Use `10.0.2.2` (emulator) or your LAN IP (phone), not `localhost`                                                                                                                                           |
| `401 unauthenticated` from `/v1/auth/whoami`                                                                                                                                                                             | The token's issuer must match `DEUTSCHAI_SUPABASE_URL` + `/auth/v1`, and HS256 tokens need `DEUTSCHAI_SUPABASE_JWT_SECRET` in a local environment                                                           |

## Documentation

| Document                                                                                                                                                                  | Purpose                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| [BUSINESS_MARKET_RESEARCH.md](docs/BUSINESS_MARKET_RESEARCH.md)                                                                                                           | Market, competitors, segments, positioning |
| [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md)                                                                                                                   | Modules M01–M16 and release scope          |
| [USER_STORIES.md](docs/USER_STORIES.md) · [FEATURE_PRIORITY_MATRIX.md](docs/FEATURE_PRIORITY_MATRIX.md)                                                                   | Backlog and prioritisation                 |
| [VALIDATION_STRATEGY.md](docs/VALIDATION_STRATEGY.md) · [CUSTOMER_INTERVIEW_GUIDE.md](docs/CUSTOMER_INTERVIEW_GUIDE.md) · [BETA_LAUNCH_PLAN.md](docs/BETA_LAUNCH_PLAN.md) | Validation before building                 |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) · [TECH_STACK.md](docs/TECH_STACK.md) · [ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md)                 | Architecture, stack and decisions          |
