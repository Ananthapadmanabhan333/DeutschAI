# DeutschAI — Technology Stack

**Companion to:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) and [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md)
**Date:** 3 December 2026 · **Status:** Proposed v1.0

This document lists what DeutschAI is built with, why, and which decision record (ADR) covers it. It is a stack definition, not a setup guide.

## 1. Version policy

- **Pin everything.** Exact versions live in `pnpm-lock.yaml`, `uv.lock`, Dockerfiles and Terraform lock files. This document names **major-version baselines** only, because the build starts after the validation gate (March 2027 at the earliest) and the current releases at that time should be used.
- **Runtimes:** use the **active LTS** of Node.js and a **supported, mainstream Python 3 release** with full support from FastAPI, SQLAlchemy, Celery and the AI SDKs (Python 3.13 or later is the baseline at the time of writing).
- **Frameworks:** use the current stable major of Next.js, React, Expo SDK and FastAPI at project start; upgrade majors deliberately (one per quarter at most), with Renovate opening pull requests for minor and patch releases.
- **AI models are configuration, not stack.** Model IDs are chosen by evaluation (ADR-012) and stored in the routing table; they are not fixed here.

## 2. Stack at a glance

| Layer | Technology | Baseline | Purpose | ADR |
|---|---|---|---|---|
| Learner web | **Next.js** (App Router) + **TypeScript** + React | Current stable major (Next.js 16+, React 19+) | Learner app, public pages, sponsor portal | 017 |
| Admin CMS | Next.js + TypeScript | Same | Content, review, blueprints, support, ops | 017 |
| Mobile | **React Native + Expo** (development builds, Expo Router, EAS) | Current Expo SDK | Android (MVP), iOS (R1.1) | 016 |
| Backend | **Python + FastAPI** (modular monolith) | Python 3.13+; FastAPI current | API, business logic, AI gateway | 001 |
| Jobs | **Celery** + Celery beat | Celery 5.x | AI pipelines, media, compliance jobs | 008 |
| Database | **PostgreSQL on Supabase** (+ pgvector, pg_trgm, pgcrypto) | PostgreSQL 17 where Supabase offers it (15+ minimum) | Source of truth | 003, 021, 023 |
| Identity | **Supabase Auth** | Current | Phone OTP, Google, Apple, MFA, JWT | 003 |
| Cache and broker | **Redis** (AWS ElastiCache, Redis OSS or Valkey) | Redis OSS 7.x / Valkey 8.x | Cache, rate limits, broker, pub/sub | 007 |
| Object storage and CDN | **AWS S3 + CloudFront** | — | Media, packs, recordings, exports | 006 |
| Compute | **Docker** on **AWS ECS Fargate** (ap-south-1) | — | All server workloads | 005 |
| AI | **In-house gateway** with **OpenAI** and **Google Gemini** adapters, plus a benchmark-selected speech vendor | Current SDKs (`openai`, `google-genai`) | Tutor, writing and speaking feedback, embeddings, moderation | 009–012 |
| AI tracing | **Langfuse** (self-hosted or cloud, OQ-T05) | Current | Traces, datasets, evaluation scores | 012 |
| Payments | **Razorpay** (web) + **RevenueCat** (Google Play, App Store) | Current | Purchases and subscriptions | 015 |
| Infrastructure as code | **Terraform** | 1.x | All AWS infrastructure | 018 |
| CI/CD | **GitHub Actions** (OIDC to AWS), **EAS Build/Submit/Update** | — | Build, test, deploy | 018, 016 |
| Observability | **OpenTelemetry** + **Sentry** + OTLP backend (OQ-T07) | — | Traces, logs, metrics, errors | 019 |
| Analytics | First-party events → Postgres → S3 Parquet; **Metabase** | — | Product KPIs | 020 |
| Repository | Monorepo: **pnpm** + **Turborepo** (TypeScript), **uv** (Python) | pnpm 9+/10+ | Shared types, client, tokens, i18n | 002 |

## 3. Web (Next.js)

| Concern | Library | Notes |
|---|---|---|
| Framework | `next`, `react`, `react-dom` | App Router; server components for public and SSR pages; `output: "standalone"` for Docker |
| Language | TypeScript (strict mode) | `noUncheckedIndexedAccess` on |
| Auth | `@supabase/ssr`, `@supabase/supabase-js` | Cookie-based sessions on the server; Bearer tokens to the API |
| API client | `packages/api-client` (`openapi-typescript` + `openapi-fetch`) | Generated from the FastAPI OpenAPI schema |
| Server state | `@tanstack/react-query` | Query keys per module |
| Client state | `zustand` | Mock-exam session and other cross-component state |
| Forms and validation | `react-hook-form`, `zod` | Schemas shared from `packages/domain` |
| UI | Tailwind CSS, Radix UI primitives (shadcn/ui pattern), `lucide-react` icons | Design tokens from `packages/design-tokens` |
| Internationalisation | `next-intl` (ICU messages from `packages/i18n`) | Same message format as mobile |
| Charts (progress) | A small, accessible chart library (for example Recharts or Visx) | Selected at design time against accessibility needs |
| Offline (web) | Service worker (Workbox) + IndexedDB (`idb`) | Content packs and sync outbox |
| Errors | `@sentry/nextjs` | Source maps uploaded in CI |
| Testing | Vitest, Testing Library, Playwright (E2E), `@axe-core/playwright` | Axe checks in CI |
| Lint and format | ESLint (typescript-eslint, jsx-a11y), Prettier | Or Biome if the team prefers one tool |

## 4. Mobile (Expo)

| Concern | Library | Notes |
|---|---|---|
| Framework | Expo SDK (development builds), React Native (version per SDK), Hermes | New Architecture as supported by the SDK |
| Navigation | `expo-router` | Typed routes; deep links |
| Auth | `@supabase/supabase-js` with `expo-secure-store` storage adapter | Tokens in Keystore/Keychain |
| API client | `packages/api-client` | Shared with web |
| Server state | `@tanstack/react-query` with persistence | Fast cold starts |
| Local key-value | `react-native-mmkv` | Settings, query cache persistence |
| Offline database | `expo-sqlite` (optionally Drizzle ORM for typed queries) | Content, SRS view, outbox |
| Files and downloads | `expo-file-system` | Content packs; storage manager |
| Audio | `expo-audio` | Recording (AAC) and pitch-preserving playback |
| Images | `expo-image` | Caching, placeholders |
| Lists and animation | `@shopify/flash-list`, `react-native-reanimated` | Smooth on mid-range devices |
| Notifications | `expo-notifications` (Expo Push → FCM/APNs) | ID-only payloads |
| Purchases | `react-native-purchases` (RevenueCat) | Google Play Billing; App Store in R1.1 |
| Internationalisation | `use-intl` (the core of next-intl) with `packages/i18n` | Shares ICU messages with the web |
| Errors | `@sentry/react-native` | Release health and crash-free rate gates |
| Testing | Jest, React Native Testing Library, Maestro (E2E flows) | Maestro flows run on EAS or a device farm |
| Builds and releases | EAS Build, EAS Submit, EAS Update | Channels per environment; runtime-version policy |

## 5. Backend (Python)

| Concern | Library | Notes |
|---|---|---|
| Web framework | `fastapi`, `uvicorn` (with `uvloop`, `httptools`) | Async handlers |
| Validation and schemas | `pydantic` v2, `pydantic-settings` | API contracts and configuration |
| Database | `sqlalchemy` 2.0 (async), `asyncpg` | Statement cache disabled behind the transaction pooler |
| Migrations | `alembic` | Sole owner of application schemas |
| Jobs | `celery`, `redis` (client) | Named queues; beat scheduler |
| HTTP client | `httpx` | Timeouts everywhere |
| Retries | `tenacity` | Provider calls and webhooks |
| JWT verification | `pyjwt[crypto]` (or `authlib`) with a JWKS cache | Asymmetric Supabase keys |
| AI SDKs | `openai`, `google-genai`, the chosen speech vendor's SDK | Imported only in `modules/ai` adapters |
| Embeddings and vectors | `pgvector` (Python package) | SQLAlchemy type for vector columns |
| Object storage | `boto3` / `aioboto3` | Presigned URLs, server-side encryption headers |
| Media | `ffmpeg` (system binary in the worker image) | Transcoding to 16 kHz mono and delivery variants |
| Payments | `razorpay` SDK (or direct HTTPS calls), RevenueCat REST API | Only in `modules/billing` |
| Logging | `structlog` (JSON) | Correlation IDs; PII scrubbing processor |
| Observability | `opentelemetry-sdk` + instrumentations (FastAPI, SQLAlchemy, Celery, httpx, Redis), `sentry-sdk`, Langfuse SDK | Traces linked across systems |
| Security helpers | `argon2-cffi` (only if local secrets are ever hashed), `cryptography` | Field encryption with KMS-wrapped keys |
| Testing | `pytest`, `pytest-asyncio`, `hypothesis`, `schemathesis`, `respx` (HTTP mocking), `testcontainers` or the Supabase CLI stack | Recorded vendor responses for adapter tests |
| Architecture tests | `import-linter` | Module boundary contracts |
| Lint, format, types | `ruff` (lint and format), `mypy` or `pyright` (strict on `platform` and `ai`) | Pre-commit hooks |
| Dependency management | `uv` | Lockfile; reproducible Docker builds |

## 6. Data and storage

| Item | Choice | Notes |
|---|---|---|
| Primary database | Supabase Postgres (Mumbai) | PITR enabled; Supavisor pooler |
| Extensions | `pgvector`, `pg_trgm`, `pgcrypto`, `pg_stat_statements`; `pg_partman` if available | Confirm availability per plan (OQ-T04) |
| Local database | Supabase CLI stack (`supabase start`) | Same Auth and Postgres behaviour as production |
| Cache and broker | ElastiCache Redis OSS or Valkey, primary + replica | Separate logical databases for cache and broker |
| Objects | S3 (SSE-KMS, lifecycle rules, Object Lock for backups); MinIO locally | One bucket per data class |
| CDN | CloudFront with Origin Access Control and signed URLs | Media and content packs |
| Analytics warehouse | S3 Parquet + Athena (or DuckDB for ad-hoc analysis) | 25-month retention |
| Dashboards | Metabase (self-hosted on ECS) | Read-only database role |

## 7. Infrastructure and delivery

| Item | Choice |
|---|---|
| Cloud | AWS, region ap-south-1 (Mumbai); AWS Organizations with separate accounts per environment |
| Compute | ECS Fargate services: `api`, `worker-*`, `beat`, `web`, `admin`, `langfuse`, `metabase` |
| Networking | VPC across 3 AZs; private subnets; NAT gateways; VPC endpoints (S3, ECR, Secrets Manager, KMS, CloudWatch) |
| Edge | Route 53, ACM certificates, CloudFront, AWS WAF (managed rules, bot control, rate rules) |
| Load balancing | Application Load Balancer; blue/green API deploys with CodeDeploy |
| Secrets and keys | AWS Secrets Manager; AWS KMS (separate keys per data class; Ed25519 key for content-pack signing) |
| Containers | Docker multi-stage builds; Amazon ECR; image signing (cosign); scanning (ECR enhanced scanning, Trivy); SBOMs (Syft) |
| Infrastructure as code | Terraform 1.x with S3 remote state and DynamoDB locking |
| CI/CD | GitHub Actions with OIDC; Turborepo remote cache; path-filtered jobs |
| Mobile delivery | EAS Build, Submit and Update; Google Play internal, closed and production tracks; TestFlight from R1.1 |
| Dependency updates | Renovate (or Dependabot) with grouped weekly pull requests |
| Load testing | k6 |
| API contract checks | `oasdiff` (breaking-change detection), Schemathesis |

## 8. AI services

| Capability | Candidates | Selection rule |
|---|---|---|
| Text generation (tutor, explanations, verification, rubric scoring) | OpenAI and Google Gemini models via their APIs | Per task, by gold-set evaluation, latency and cost (ADR-009, ADR-012) |
| Structured outputs | Both vendors' JSON-schema or structured-output modes | Validated again with Pydantic in the gateway |
| Speech-to-text (German, Indian accents) | **Chosen for phase 11: faster-whisper `small` on the API server** (word timestamps and per-word probability; no vendor). Still to be benchmarked on consented pilot recordings | WER ≤ 15% at A2–B1 and fairness gap ≤ 5 points (ADR-011, OQ-T01). Native-speaker check: 2.6% ([SPEAKING.md](SPEAKING.md)) |
| Text-to-speech (AI tutor and partner voices) | **Chosen for phase 11: Gemini 3.8 Flash-Lite TTS** through the AI gateway, cached per text | Listening tests with teachers; latency for first-sentence streaming |
| Moderation | Vendor moderation endpoints plus in-house rules | Coverage of the X-NFR-17 categories |
| Embeddings | One embedding model across all content languages (German, English, Hindi, Malayalam) | Retrieval quality on grammar questions in each explanation language |
| Lesson audio | **Human native-speaker recordings**, not TTS | PRD CRS-NFR-02 |

## 9. Third-party services and the data they receive

| Service | Purpose | Personal data shared | Region notes |
|---|---|---|---|
| Supabase | Postgres, Auth | All application data; phone and email (auth) | Mumbai region |
| AWS | Compute, storage, CDN, cache | All application data, recordings | ap-south-1 |
| OpenAI | AI text, possibly speech | Learner text or transcript, level, language (pseudonymised; no contact data) | Outside India; no-training terms required (ADR-022) |
| Google (Gemini API) | AI text and text-to-speech (model sentences, tutor replies) | Same as above; the text to be read aloud | Same |
| Speech recognition | Runs on DeutschAI's own server (faster-whisper); no external processor | Recordings stay on the server (only with consent) | — |
| Razorpay | Web payments | Name, contact, payment details (held by Razorpay) | India |
| RevenueCat | Store purchase handling | App user ID (DeutschAI UUID), purchase records | Outside India; DPA required |
| Google Play, Apple App Store | Store billing and distribution | Store account data (held by the stores) | — |
| SMS provider (DLT-registered) | OTP delivery | Phone number, OTP | India |
| Expo (EAS, Push) | Builds, OTA updates, push delivery | Push tokens; no personal content in payloads | Outside India |
| Email (Amazon SES) | Transactional email | Email address, message content | ap-south-1 |
| WhatsApp Business (via an approved provider) | Opted-in reminders and summaries | Phone number, message content | Provider terms reviewed |
| Sentry | Error tracking | Pseudonymous user ID; scrubbed error context | Region chosen per data terms |
| Observability backend (OQ-T07) | Traces, logs, metrics | Scrubbed telemetry, no personal content | Region chosen per data terms |
| Langfuse (cloud, if chosen) | AI tracing | Prompts and outputs (learner text) | Only under a DPA; otherwise self-hosted |

Every entry goes into the data-processing register before production use (ADR-022).

## 10. Development environment

| Item | Choice |
|---|---|
| Local services | Docker Compose: `api`, `worker`, `beat`, Redis, MinIO; Supabase CLI for Postgres and Auth |
| Node and Python | Version files (`.nvmrc` or `mise.toml`) pinning the active LTS Node.js and the chosen Python |
| Secrets locally | `.env.local` files generated from a template; never committed; development-only provider keys with spend limits |
| AI locally | Recorded-response mode by default (no vendor calls); a flag enables real calls with a development budget |
| Pre-commit | Ruff, ESLint, Prettier, type checks on changed packages, secret scanning (gitleaks) |
| Documentation | Architecture docs in the repository (this set), ADRs updated by pull request |

## 11. Deliberately not used (for now)

| Technology | Reason | Revisit when |
|---|---|---|
| Kubernetes (EKS) | Operational overhead not justified for the team size | Many services or multi-cloud needs (ADR-005) |
| Microservices | A modular monolith is required initially (ADR-001) | Extraction triggers (SYSTEM_ARCHITECTURE section 12.5) |
| GraphQL, tRPC | REST + OpenAPI serves three clients and a Python backend better (ADR-013) | — |
| Supabase Storage, Realtime, Edge Functions, data APIs | Keep business logic and data access in one API; S3 for storage (ADR-004, ADR-006) | — |
| LangChain or LlamaIndex | Large abstraction surface; the gateway needs a small, controlled one (ADR-009) | — |
| Separate vector database | pgvector is enough for the corpus (ADR-021) | Retrieval load affects the primary database |
| Third-party product analytics or advertising SDKs | Consent and data-residency requirements (ADR-020, PRD X-NFR-19) | Experimentation needs in R1.1 |
| Self-hosted AI models or GPUs | Cost and quality at MVP (ADR-022) | Data-terms or cost changes |
