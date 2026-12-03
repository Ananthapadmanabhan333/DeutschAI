# DeutschAI — System Architecture

**Author role:** Principal Software Architect
**Date:** 3 December 2026
**Status:** Proposed v1.0, for review with engineering, product and security. Design only: this document defines structure, contracts and decisions, and does not contain the application.
**Companion documents:**
- [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md): the decision records (ADR-001 to ADR-024) behind every choice here.
- [TECH_STACK.md](TECH_STACK.md): technologies, versions policy, libraries and tooling.
- [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md): the requirements this architecture serves (module IDs M01–M16, cross-cutting X-NFR-01 to X-NFR-20).
- [VALIDATION_STRATEGY.md](VALIDATION_STRATEGY.md): the build starts only after the validation gate (5 March 2027) says "go" or "change".

Diagrams are written in Mermaid, so they render on GitHub, GitLab and most Markdown viewers and stay editable as text.

---

## Contents

0. Architecture drivers
1. High-level architecture
2. Frontend architecture (web)
3. Backend architecture
4. Mobile architecture
5. Authentication architecture
6. Database architecture
7. AI architecture
8. Storage architecture
9. API contracts
10. Deployment architecture
11. Security architecture
12. Scalability strategy
13. Sequence diagrams
14. Requirements traceability
15. Open technical questions

---

## 0. Architecture drivers

### 0.1 Constraints given

| Constraint | Source |
|---|---|
| Next.js + TypeScript (web), React Native + Expo (mobile), Python + FastAPI (backend) | Brief |
| PostgreSQL and Supabase; Redis; Docker; AWS or equivalent | Brief |
| A provider abstraction over Gemini and OpenAI | Brief |
| **A modular monolith backend initially** | Brief |
| India-first users on mid-range Android phones and patchy mobile data | PRD X-NFR-01, 04, 05, 06 |
| India DPDP Act 2023 and Rules 2025; adults only at MVP; voice data kept ≤ 30 days by default | PRD X-NFR-09, 11 |
| AI quality gates before any model or prompt change ships | PRD X-NFR-15, section 9.2 |
| AI cost ≤ 30% of revenue per plan; metered voice minutes | PRD X-NFR-16, SUB-FR-07 |
| 10× launch peak: 5,000 concurrent learners, 500 concurrent voice sessions | PRD X-NFR-20 |

### 0.2 Quality attributes, in priority order

1. **Correctness of learning feedback.** A wrong German explanation damages the product's core promise more than an outage does.
2. **Privacy and compliance.** Voice recordings, learner texts and sponsor sharing are sensitive.
3. **Cost control.** AI spend scales with usage; the architecture must meter and cap it.
4. **Availability** of 99.5% at MVP and 99.9% from R2.
5. **Performance on Indian networks and devices.**
6. **Changeability.** Pricing, exam blueprints, prompts and models change often and must change without app releases where possible.
7. **Team velocity.** A small team must be able to build and operate it; this is why the backend is a modular monolith.

### 0.3 Architectural principles

| # | Principle | What it means in practice |
|---|---|---|
| P1 | **One backend, clear modules** | One deployable FastAPI codebase with 14 modules, each owning its own database schema and public interface. Boundaries are enforced by tooling, so modules can be extracted later |
| P2 | **The API is the only door to data** | Web, mobile and admin clients talk only to the FastAPI API. Clients never query Postgres directly. Supabase is used for managed Postgres and Auth |
| P3 | **AI behind a gateway** | No module calls an AI vendor SDK directly. All calls go through the AI gateway: routing, fallbacks, metering, safety, tracing and evaluation |
| P4 | **Configuration over code** | Exam blueprints, plans, prices, allowances, feature flags and prompts are data, versioned and auditable |
| P5 | **Offline-first learning loop** | Content packs and progress events work offline and sync idempotently |
| P6 | **Postgres is the source of truth** | Redis is cache, rate limiter, broker and pub/sub only. Losing Redis loses no business data |
| P7 | **Region-pinned data** | All primary data and processing in AWS Mumbai (ap-south-1) and Supabase's Mumbai region at MVP; cross-border transfers only to vetted AI providers under no-training terms |
| P8 | **Boring where possible** | Managed services, containers on ECS Fargate, REST and OpenAPI. Novelty is spent on the learning and AI pipeline, where the product differs |

### 0.4 Non-goals for v1 of the architecture

- Microservices, Kubernetes or a service mesh.
- GraphQL or a backend-for-frontend per client.
- Self-hosted AI models or GPUs.
- Multi-region active-active. The EU data plane is an R2 decision (section 12.6).
- Real-time full-duplex voice (PRD R2; the design leaves room for it, see section 7.8).

---

## 1. High-level architecture

### 1.1 System context

```mermaid
flowchart LR
    learner["Learner<br/>(web, Android, iOS)"]
    sponsor["Sponsor cohort manager<br/>(recruiter, institute)"]
    staff["Internal staff<br/>(editors, reviewers, examiners,<br/>support, admins)"]

    subgraph deutschai["DeutschAI platform"]
        core["DeutschAI system"]
    end

    supa["Supabase<br/>(Postgres, Auth)"]
    ai["AI providers<br/>(OpenAI, Google Gemini,<br/>speech vendors)"]
    pay["Payments<br/>(Razorpay, Google Play,<br/>Apple App Store via RevenueCat)"]
    msg["Messaging<br/>(SMS OTP provider, FCM/APNs<br/>via Expo, email, WhatsApp Business)"]
    aws["AWS ap-south-1<br/>(compute, S3, CloudFront,<br/>ElastiCache, KMS)"]

    learner --> core
    sponsor --> core
    staff --> core
    core --> supa
    core --> ai
    core --> pay
    core --> msg
    core --- aws
```

### 1.2 Containers

```mermaid
flowchart TB
    subgraph clients["Clients"]
        web["Learner web app<br/>Next.js (App Router)"]
        admin["Admin CMS and ops console<br/>Next.js"]
        sponsorui["Sponsor portal<br/>(route group in the learner web app)"]
        mobile["Mobile app<br/>Expo (React Native)<br/>Android at MVP, iOS in R1.1"]
    end

    cdn["CloudFront CDN<br/>+ AWS WAF"]

    subgraph aws["AWS ap-south-1 (VPC)"]
        alb["Application Load Balancer"]
        api["API service<br/>FastAPI modular monolith<br/>(ECS Fargate, 2..N tasks)"]
        worker["Worker service<br/>Celery workers, same codebase<br/>(ECS Fargate, queue-scaled)"]
        beat["Scheduler<br/>Celery beat (1 task)"]
        redis["ElastiCache Redis/Valkey<br/>cache, rate limits,<br/>broker, pub/sub"]
        s3["S3 buckets<br/>content media, content packs,<br/>learner recordings, exports"]
        lf["Langfuse (self-hosted)<br/>LLM tracing and evals"]
        mb["Metabase<br/>KPI dashboards"]
    end

    subgraph supabase["Supabase (Mumbai region)"]
        pg[("PostgreSQL<br/>app schemas + pgvector")]
        auth["Supabase Auth<br/>phone OTP, Google, Apple,<br/>admin MFA"]
        pooler["Supavisor pooler"]
    end

    ext["External: OpenAI, Gemini, speech vendors,<br/>Razorpay, RevenueCat, SMS, Expo Push"]

    web --> cdn
    admin --> cdn
    sponsorui --> cdn
    mobile --> cdn
    mobile -.->|auth| auth
    web -.->|auth| auth
    admin -.->|"auth + MFA"| auth
    cdn --> alb
    cdn --> s3
    alb --> api
    api --> pooler --> pg
    worker --> pooler
    beat --> redis
    api --> redis
    worker --> redis
    api --> s3
    worker --> s3
    api --> ext
    worker --> ext
    api --> lf
    worker --> lf
    mb --> pg
```

**How the pieces divide the work:**

| Container | Responsibility | Scales on |
|---|---|---|
| Learner web app (Next.js) | Learner UI; public marketing and SEO pages; sponsor portal route group | Requests (ECS tasks behind CloudFront) |
| Admin CMS (Next.js) | Content authoring, review workflow, blueprint editor, support console, AI-quality queue, checkpoint ops, configuration | Few users; 2 tasks for availability |
| Mobile app (Expo) | Learner UI on Android (MVP) and iOS (R1.1); offline content and sync | Devices |
| API service (FastAPI) | All business logic; synchronous requests; streaming tutor responses (SSE) | CPU and requests per second |
| Worker service (Celery) | AI pipelines (writing and speaking feedback), transcription, content-pack builds, exports, deletion, notifications, analytics batching, evaluations | Queue depth per queue |
| Scheduler (Celery beat) | Periodic jobs: renewals and reminders, retention purges, recalibration, reconciliation | Single instance |
| Supabase Postgres | Source of truth for every module | Vertical size, read replica later |
| Supabase Auth | Identity: phone OTP, Google, Apple, admin MFA; issues JWTs | Managed |
| Redis | Cache, rate limiting, Celery broker, SSE fan-out via pub/sub, AI circuit-breaker state | Node size; Multi-AZ replica |
| S3 + CloudFront | Media, signed content packs, learner recordings (30-day lifecycle), exports | Managed |
| Langfuse | Traces of every AI call; evaluation datasets and scores | Small; self-hosted in the VPC |
| Metabase | Internal KPI dashboards on a read-only role (read replica later) | Small |

### 1.3 Backend module map

The backend is one deployable unit with 14 modules. Arrows show allowed dependencies on other modules' **public interfaces** (never their tables).

```mermaid
flowchart LR
    subgraph kernel["platform (shared kernel)"]
        k["db, auth context, config and flags,<br/>audit, events and outbox, errors,<br/>i18n, observability"]
    end

    identity["identity<br/>M01 accounts, consent, profile"]
    onboarding["onboarding<br/>M02 routes, placement, plans"]
    content["content<br/>M14 CMS: items, versions,<br/>workflow, blueprints, media"]
    learning["learning<br/>M03 courses, M04 grammar,<br/>M05 vocab, M08 listening delivery"]
    practice["practice<br/>attempts, SRS, sync, mastery"]
    exams["exams<br/>M10 mocks, scoring,<br/>readiness, calibration, checkpoints"]
    ai["ai<br/>gateway, pipelines, prompts,<br/>evals, metering"]
    tutor["tutor<br/>M06 sessions, scenarios"]
    speech["speech<br/>M07 recordings, ASR, TTS"]
    writing["writing<br/>M09 submissions, corrections"]
    analytics["analytics<br/>M11 events, error profile,<br/>dashboards feed"]
    engagement["engagement<br/>M12 streaks, XP, notifications"]
    billing["billing<br/>M13 plans, entitlements,<br/>payments, metering ledger"]
    sponsor["sponsor<br/>M16 sponsors, seats, codes,<br/>consented views"]

    onboarding --> identity
    onboarding --> learning
    onboarding --> exams
    learning --> content
    practice --> learning
    exams --> content
    exams --> practice
    tutor --> ai
    speech --> ai
    writing --> ai
    exams --> writing
    exams --> speech
    tutor --> learning
    ai --> billing
    analytics --> practice
    engagement --> practice
    engagement --> identity
    sponsor --> identity
    sponsor --> analytics
    billing --> identity
```

Every module also depends on `platform`. Cross-module reactions that do not need an immediate answer (for example "lesson completed → update streak, error profile, analytics") use **domain events** (section 3.4), not direct calls.

### 1.4 Key runtime flows at a glance

| Flow | Path | Section |
|---|---|---|
| Sign-up with phone OTP and consent | Client → Supabase Auth → API (profile and consent) | 13.1 |
| Lesson offline, sync later | Mobile SQLite outbox → `POST /v1/sync/events` → practice module | 13.5 |
| Writing feedback | API creates an AI job → worker runs a 3-step pipeline → SSE to the client | 13.2 |
| Speaking practice | Presigned upload to S3 → worker transcribes → confidence gate → feedback | 13.3 |
| Tutor chat | API streams via SSE; context builder + retrieval + guardrails + metering | 13.4 |
| Purchase | Razorpay (web) or store via RevenueCat → webhooks → one entitlement record | 13.6 |
| Content publish | Two-person review → publish → content-pack rebuild → CDN invalidation | 13.7 |
| Account deletion | Request → 7-day undo → cascade across schemas, S3, Langfuse, auth | 13.8 |

---

## 2. Frontend architecture (web)

### 2.1 Applications

| App | Path in repo | Audience | Rendering |
|---|---|---|---|
| Learner web | `apps/web` | Learners and sponsor managers (route group `(sponsor)`) | Next.js App Router: server components for public and content-heavy pages, client components for practice |
| Admin CMS | `apps/admin` | Internal staff | Next.js App Router, mostly client components; separate domain (`admin.<domain>`), separate deployment, MFA required |

They are separate apps so the admin surface can be locked down independently (IP allow-listing optional, stricter CSP, separate WAF rules), and so learner bundles never contain admin code.

### 2.2 Learner web structure

```
apps/web/
  app/
    (marketing)/          public pages: home, routes, pricing, legal — static or ISR, SEO
    (auth)/               sign-in, OTP, consent
    (learner)/            authenticated learner app
      home/ course/ grammar/ vocab/ listening/ writing/ speaking/ exams/ tutor/ progress/ settings/ billing/
    (sponsor)/            sponsor dashboard (role-gated)
    api/                  thin route handlers only (auth callback); no business logic and no webhooks
  features/               feature folders mirroring backend modules (hooks, components, state)
  lib/                    api client instance, auth helpers, i18n, analytics, flags
  public/  styles/
```

### 2.3 Key choices

| Concern | Design |
|---|---|
| Server state | TanStack Query with the generated API client (`packages/api-client`); query keys per module; optimistic updates for practice answers |
| Local UI state | Component state first; Zustand for cross-component state such as the mock-exam session |
| Forms and validation | React Hook Form with Zod schemas from `packages/domain` |
| Styling | Tailwind CSS with design tokens from `packages/design-tokens` (shared with mobile); Radix-based accessible primitives (shadcn/ui pattern) |
| Internationalisation | `next-intl` with ICU messages from `packages/i18n`; UI in English at MVP; explanation language is a learner setting delivered by the API, independent of UI language |
| Streaming | `EventSource`/fetch-stream readers for SSE (tutor tokens, AI-job progress) |
| Audio | MediaRecorder for speaking (Opus in WebM where supported; AAC fallback on Safari); pitch-preserving playback via `playbackRate` with `preservesPitch` |
| Offline (web) | A service worker caches downloaded content packs; IndexedDB holds the same sync outbox format as mobile (section 4.4). The offline scope on web is lessons, drills and vocabulary review |
| Mock-exam integrity | Server-authoritative timers (section 9.6); the client shows the remaining time from the server's deadline and resyncs on reconnect |
| Accessibility | Radix primitives, axe checks in CI, keyboard paths for every practice type, transcripts for all audio |
| Performance budgets | Learner routes: JS ≤ 180 KB gzipped on first load; LCP ≤ 2.5 s at p75 (PLT-NFR-03); images through Next Image with CloudFront |
| Security headers | Strict CSP with nonces, HSTS, frame-ancestors none, Permissions-Policy allowing the microphone only on speaking routes |

### 2.4 How the web app calls the API

- **Browser → API directly** (CORS-allow-listed origins) with the Supabase access token as a Bearer token. This keeps one API path for web and mobile.
- **Server components → API** for authenticated SSR pages, using the token from the Supabase session cookie (`@supabase/ssr`). Server-rendered personal data is never cached at the CDN (`Cache-Control: private, no-store`).
- Public content (marketing, route requirement cards) is rendered statically or with incremental regeneration and cached at CloudFront.

### 2.5 Admin CMS specifics

- Rich structured editors per content type (CMS-FR-01), side-by-side localisation (CMS-FR-07), blueprint editor with validation (CMS-FR-08), device preview by QR code that opens the mobile app in preview mode with a signed, short-lived preview token.
- The two-person review rule is enforced **in the API**, not only in the UI (CMS-FR-04).
- All admin actions go to the same API under `/v1/admin/*`, with scopes in the JWT (section 5.4).

---

## 3. Backend architecture

### 3.1 Shape: a modular monolith

One Python codebase (`backend/`) produces one Docker image, run in three roles:
- `api`: Uvicorn workers serving FastAPI;
- `worker`: Celery workers consuming named queues;
- `beat`: the Celery scheduler.

Same code, same release, different entry points (ADR-001, ADR-008).

```
backend/
  pyproject.toml            (uv-managed)
  alembic/                  migrations, one version table, per-module schemas
  src/deutschai/
    main.py                 FastAPI app factory: routers, middleware, lifespan
    worker.py               Celery app: queues, routing, beat schedule
    platform/               shared kernel
      db/                   async engine, session-per-request, unit of work, base models
      auth/                 JWT verification (Supabase JWKS), principal, scopes
      config/               settings, remote config and feature flags (Redis-cached)
      events/               in-process event bus, transactional outbox, dispatcher
      audit/                append-only audit writer
      errors/               problem+json errors, error codes
      observability/        OpenTelemetry setup, correlation IDs, structured logging
      ratelimit/            Redis token buckets
      i18n/                 explanation-language resolution
      storage/              S3 presign, object keys, lifecycle classes
    modules/
      identity/ onboarding/ content/ learning/ practice/ exams/
      ai/ tutor/ speech/ writing/ analytics/ engagement/ billing/ sponsor/
  tests/
    unit/ integration/ contract/ architecture/   (import-linter contracts live here too)
```

### 3.2 Inside a module

Every module has the same layers. Only `api.py` (HTTP) and `service.py` (the public Python interface) are visible to the rest of the system.

```
modules/writing/
  __init__.py        exports the public service interface only
  api.py             FastAPI router: request/response schemas, auth dependencies
  schemas.py         Pydantic v2 models (API contracts)
  service.py         use cases (application layer), public to other modules via a Protocol
  domain.py          entities, value objects, domain rules (no I/O)
  repository.py      SQLAlchemy 2.0 queries for this module's schema only
  models.py          ORM table mappings (schema "writing")
  events.py          domain events this module publishes and handlers it subscribes
  tasks.py           Celery tasks owned by this module
  policies.py        authorisation rules (who may do what)
```

### 3.3 Boundary rules (enforced in CI)

| Rule | Enforcement |
|---|---|
| A module imports another module only through its package root (`from deutschai.modules.billing import EntitlementService`) | `import-linter` contracts in `tests/architecture` |
| No module reads or writes another module's tables | Each module's ORM models are bound to its own Postgres schema; a test scans SQL for cross-schema references; database roles per schema in R2 if needed |
| `platform` imports no module | `import-linter` layered contract |
| Only `ai` imports vendor AI SDKs (`openai`, `google-genai`, speech SDKs) | `import-linter` forbidden contract |
| Only `billing` imports payment SDKs | Same |

These rules make later extraction straightforward: a module that already talks only through interfaces and events can become a service by swapping in-process calls for HTTP or queue calls (section 12.5).

### 3.4 Communication between modules

| Need | Mechanism |
|---|---|
| A synchronous answer within one request (for example "does this user have the writing allowance?") | Call the other module's public service interface in-process |
| A reaction that can happen after commit (for example "practice attempt recorded" → engagement updates the streak, analytics updates the error profile) | **Domain event** written to `platform.outbox` in the **same transaction** as the change; a dispatcher publishes it to in-process handlers (fast path) and, for durable or slow handlers, to Celery |
| Long or retry-prone work (AI pipelines, transcription, exports) | Celery task, with an `ai.jobs` or `platform.jobs` row as the source of truth |

**The transactional outbox** guarantees that an event is published if and only if its transaction commits. Handlers are idempotent, keyed by event ID.

```mermaid
flowchart LR
    req["HTTP request"] --> svc["practice.service<br/>record_attempt()"]
    svc --> tx[("one DB transaction:<br/>practice.attempts row<br/>+ platform.outbox row")]
    tx --> disp["outbox dispatcher<br/>(API process, after commit;<br/>sweeper in beat)"]
    disp --> h1["engagement handler<br/>update streak, XP"]
    disp --> h2["analytics handler<br/>error profile"]
    disp --> q["Celery queue<br/>(durable handlers)"]
```

### 3.5 Request pipeline (API process)

1. **CloudFront → WAF → ALB → Uvicorn.**
2. **Middleware, in order:** correlation ID (accepts `X-Request-ID` or creates a UUIDv7) → OpenTelemetry span → security headers → body-size limits → authentication (JWT verification, principal) → rate limiting (Redis token bucket per principal and route class) → idempotency (for POSTs with `Idempotency-Key`) → router.
3. **Route dependencies:** database session (unit of work, commit on success), authorisation policy, feature-flag check, entitlement check where needed.
4. **Errors** are mapped to `application/problem+json` with a stable `code`, a user-safe `title` and the `correlation_id` (X-NFR-18).

### 3.6 Concurrency model

- FastAPI handlers are `async`; database access uses SQLAlchemy 2.0 async with `asyncpg`.
- AI vendor calls use async SDK clients with explicit timeouts. Streaming tutor responses are relayed by the API process (they are interactive).
- Multi-step AI pipelines (writing, speaking) run in Celery workers, which call the same async gateway code through a small `run_async()` bridge per task.
- CPU-heavy work (audio transcoding with ffmpeg, PDF exports) runs only in workers, never in the API process.

### 3.7 Celery queues

| Queue | Work | Concurrency profile | Retry policy |
|---|---|---|---|
| `ai-interactive` | Writing and speaking feedback a learner is waiting for | High concurrency, short tasks (≤ 30 s), I/O-bound | 2 retries with provider fallback; then fail visibly |
| `ai-batch` | Evaluations, gold-set runs, content AI drafting, recalibration | Lower priority | 5 retries, exponential backoff |
| `media` | Audio transcoding, waveform, content-pack builds | CPU-bound; separate task size | 3 retries |
| `default` | Notifications, emails, exports, outbox handlers | Mixed | 5 retries |
| `compliance` | Account deletion, retention purges, data exports | Low concurrency, high reliability | Retry until success; alert after 3 failures |

Every task is **idempotent** and keyed by a business ID (job ID, event ID). Task state lives in Postgres; Redis only transports messages. A beat job re-enqueues jobs stuck in `queued` or `running` past their deadline.

### 3.8 Scheduled jobs (Celery beat)

| Job | Schedule | Module |
|---|---|---|
| Outbox sweeper | Every 30 s | platform |
| Stuck-job sweeper | Every 1 min | platform |
| Renewal reminders (7 days annual, 3 days monthly) | Hourly | billing |
| Store and gateway reconciliation | Daily 02:00 IST | billing |
| Voice and recording retention purge (30 days, per consent) | Hourly | speech |
| Deletion cascade executor (after the 7-day undo window) | Every 15 min | identity |
| Weekly learner summaries | Sunday 18:00 local | analytics, engagement |
| Readiness recalibration (EXM-FR-11) | Monthly | exams |
| Route-card staleness flags (120 days) | Daily | content |
| Content-pack rebuilds for changed units | On publish (event) + nightly | content |
| Analytics export to S3 (Parquet) | Daily | analytics |

---

## 4. Mobile architecture

### 4.1 App structure (Expo, React Native, TypeScript)

```
apps/mobile/
  app/                     Expo Router (file-based routes)
    (auth)/  (tabs)/home  (tabs)/learn  (tabs)/practice  (tabs)/exams  (tabs)/me
    lesson/[id]  mock/[id]  tutor/[sessionId]  speaking/[taskId]  writing/[taskId]
  src/
    features/              mirrors backend modules
    data/
      api/                 generated client instance (packages/api-client)
      db/                  expo-sqlite schema and migrations (offline store)
      sync/                outbox, sync engine, conflict rules
      packs/               content-pack downloader, verifier, storage manager
    audio/                 recorder and player wrappers (expo-audio)
    auth/                  Supabase client with SecureStore session storage
    i18n/ analytics/ flags/ notifications/
  app.config.ts            per-environment config, runtime version policy
  eas.json                 build profiles: development, preview, production
```

### 4.2 Key choices

| Concern | Design |
|---|---|
| Navigation | Expo Router with typed routes; deep links (`deutschai://` and universal/app links) for notifications and sponsor codes |
| Server state | TanStack Query with persistence to MMKV/SQLite for fast cold starts |
| Offline data | `expo-sqlite`: downloaded content (lessons, drills, vocabulary cards), the local SRS schedule, and the sync outbox |
| Media | Content packs and audio in the app's document directory via `expo-file-system`; a storage manager shows sizes and removes packs (CRS-FR-08) |
| Audio | `expo-audio` for recording (AAC/m4a, mono, 16 kHz–24 kHz to keep uploads small) and playback with pitch-preserving rate changes |
| Secure storage | Supabase session in `expo-secure-store` (Android Keystore, iOS Keychain) |
| Notifications | `expo-notifications` through Expo Push (FCM, APNs); payloads carry only IDs, never personal content |
| Purchases | `react-native-purchases` (RevenueCat) wrapping Google Play Billing and Apple in-app purchase (ADR-015) |
| Updates | EAS Build for binaries; **EAS Update** for JavaScript-only fixes, with `runtimeVersion` policy tied to native changes, staged rollouts and instant rollback. OTA updates never change payment flows or permissions |
| Crash and performance | Sentry React Native with source maps; Hermes engine |
| App size (≤ 60 MB, X-NFR-06) | No bundled media beyond the first A1 unit; fonts subset; ABI splits via Play App Bundles; asset audit in CI |
| Low-end devices | FlashList for long lists; images through `expo-image` with caching; animations limited to Reanimated on the UI thread |

### 4.3 Content packs

Content is delivered as **versioned, signed packs** (one per unit, plus vocabulary decks and grammar tables):

```
pack manifest (JSON, signed with an Ed25519 key held in AWS KMS; the public key ships in the app)
  pack_id, content_version, locale_set [en, hi, ml], created_at
  files[]: path, sha256, size, media_type
  depends_on[]: other pack IDs
```

1. The client requests `GET /v1/packs?unit_ids=…` and receives manifests plus short-lived CloudFront signed URLs.
2. Files download in the background (Wi-Fi only in data-saver mode), are verified against `sha256`, then the pack is activated atomically.
3. Pack versions are immutable. A content fix publishes a new version; clients pick it up on the next manifest check (app start, daily, or after a push "content updated" signal).

### 4.4 Offline sync protocol (shared by mobile and web)

| Aspect | Design |
|---|---|
| Unit of sync | **Progress events**, never whole records: `lesson.activity_completed`, `drill.answered`, `vocab.reviewed`, `unit_test.submitted`, and so on |
| IDs | Client-generated UUIDv7 per event (time-ordered, globally unique) |
| Upload | `POST /v1/sync/events` in batches of up to 200, in order; retried with backoff until acknowledged |
| Idempotency | The server stores event IDs; duplicates are acknowledged and ignored |
| Conflict rules | Completions are monotonic (never undone by sync); the SRS schedule is recomputed server-side from the merged review log; settings use last-writer-wins with a server timestamp |
| Download | `GET /v1/sync/state?since=<cursor>` returns server-side changes (for example progress from another device, SRS due items) |
| Limits | Events older than 30 days or from an unsupported app version are accepted for audit but may not update mastery; the client is told |
| Target | Synced within 60 s of reconnecting (X-NFR-04) |

AI features (tutor, writing and speaking feedback, mock-exam speaking and writing scoring) need a connection and say so clearly. Mock exams can be started only online, because timing is server-authoritative.

### 4.5 Mobile release flow

- `development` builds for engineers (Expo dev client), `preview` builds for internal testers and beta cohorts via Play internal testing and TestFlight (R1.1), `production` builds through EAS Submit.
- Staged rollout on Play (10% → 50% → 100%) gated on crash-free rate ≥ 99.5% (PLT-NFR-01).
- A minimum supported version is served by remote config; older apps show a forced-update screen (PLT-FR-10).

---

## 5. Authentication architecture

### 5.1 Identity provider

**Supabase Auth** is the identity provider (ADR-003):
- phone number + OTP (India first), with SMS sent through Supabase's **Send SMS hook** to an Indian, DLT-registered SMS provider, and voice OTP fallback;
- Google sign-in (web and Android);
- Sign in with Apple (iOS, R1.1);
- email + password (R1.1);
- TOTP multi-factor authentication, **mandatory for all internal staff** and sponsor managers.

Supabase issues short-lived **access tokens (JWT, 1 hour)** and rotating **refresh tokens**. The project uses **asymmetric JWT signing keys**, so the API verifies tokens with the public JWKS and never holds a shared secret.

### 5.2 Token verification in the API

```mermaid
flowchart LR
    c["Client"] -->|"Authorization: Bearer JWT"| api["FastAPI auth middleware"]
    api --> jwks["JWKS cache<br/>(Redis, 10 min; refresh on unknown kid)"]
    api --> v{"verify signature,<br/>exp, iss, aud"}
    v -->|valid| p["Principal:<br/>user_id, roles, scopes,<br/>sponsor_ids, aal (MFA level)"]
    v -->|invalid| e["401 problem+json"]
    p --> pol["route policy:<br/>scope + resource ownership"]
```

### 5.3 Session handling per client

| Client | Session storage | Refresh |
|---|---|---|
| Learner web | HTTP-only, Secure, SameSite=Lax cookies managed by `@supabase/ssr`; server components read the session; the browser gets the access token for direct API calls | Automatic in the Supabase client; middleware refreshes on navigation |
| Admin CMS | Same pattern on a separate domain; shorter refresh-token lifetime (12 h idle), `aal2` (MFA) required for every admin route | Same |
| Mobile | `expo-secure-store` | Supabase client auto-refresh; a 401 triggers one refresh, then sign-out |

### 5.4 Authorisation model

- **Roles** are stored in `identity.user_roles` and copied into the JWT by a Supabase **custom access token hook** as `app_roles` and `scopes`. The API re-checks sensitive roles against the database for admin actions (so revocation takes effect immediately, not after token expiry).
- **Scopes** used at MVP: `learner`, `sponsor:manage`, `content:edit`, `content:review`, `content:review_exam`, `content:localise`, `examiner`, `ai_quality:review`, `support`, `finance`, `admin`.
- **Resource ownership** is checked in each module's `policies.py`: a learner can only access their own attempts; a sponsor manager can read only consented learners of their own sponsor (B2B-FR-03, 07).
- **Step-up:** refunds, entitlement grants, price changes and role changes need `aal2` plus a reason code; price changes need a second approver (CMS-NFR-02).

### 5.5 Consent gate

After the first sign-in, the API returns `403 consent_required` from every learning endpoint until `POST /v1/me/consents` records the 18+ confirmation and notice acceptance (ACC-FR-03). This rule lives in the API, so no client can bypass it.

### 5.6 Account lifecycle

| Event | Handling |
|---|---|
| Sign-up | Supabase creates `auth.users`; on first API call, `identity` creates `identity.profiles` (lazy provisioning, idempotent) |
| Account linking (R1.1) | Supabase identity linking after re-verification of both identities |
| Phone-number change | Re-verification by OTP; risk check (recent SIM change signals where the SMS provider supplies them); sessions revoked |
| Deletion | Section 13.8: soft-delete, 7-day undo, then cascade including `auth.users` via the Supabase admin API |
| Staff offboarding | Role removal + session revocation through the admin API; audit entry |

---

## 6. Database architecture

### 6.1 Platform

- **Supabase-managed PostgreSQL** in the Mumbai region (ADR-003), on a dedicated compute size sized for the X-NFR-20 load test, with **point-in-time recovery** enabled.
- **Extensions:** `pgvector` (retrieval), `pg_trgm` (CMS search), `pgcrypto` (field encryption helpers), `pg_stat_statements` (query tuning), `pg_cron` (not used for business jobs; Celery beat owns schedules).
- **Access path:** the API and workers connect through **Supavisor in transaction mode** using a dedicated database role `app_api`. Because transaction pooling does not support server-side prepared statements across transactions, `asyncpg`'s statement cache is disabled for pooled connections (ADR-003 consequences). Alembic migrations use a direct (session) connection with the `app_migrator` role.
- **Supabase's auto-generated REST and GraphQL APIs are not exposed for application schemas** (ADR-004). Application schemas are not in the exposed-schemas list; Row-Level Security is still **enabled with deny-all policies** on every application table as defence in depth, so a leaked anon key can read nothing.

### 6.2 Schema per module

| Schema | Owner module | Key tables (abbreviated) |
|---|---|---|
| `identity` | identity | `profiles`, `consents` (append-only, versioned), `user_roles`, `devices`, `deletion_requests` |
| `onboarding` | onboarding | `route_selections`, `placement_sessions`, `placement_responses`, `study_plans`, `plan_weeks` |
| `content` | content | `items` (polymorphic header), `item_versions` (JSONB body + schema version), `translations`, `reviews`, `media_assets`, `blueprints`, `blueprint_versions`, `route_cards`, `packs`, `pack_versions`, `tutor_scenarios`, `prompt_templates` |
| `learning` | learning | `enrolments`, `course_progress`, `grammar_mastery`, `vocab_cards_user` (deck membership) |
| `practice` | practice | `attempts` (partitioned by month), `answers`, `srs_reviews` (partitioned), `srs_state`, `sync_events` (partitioned), `error_events` |
| `exams` | exams | `mock_sessions`, `mock_section_runs`, `scores`, `readiness_snapshots`, `calibration_models`, `real_results`, `checkpoint_requests`, `checkpoint_reports` |
| `writing` | writing | `submissions`, `submission_versions`, `corrections`, `rubric_scores` |
| `speech` | speech | `recordings` (S3 key, retention class, expires_at), `transcripts`, `speaking_feedback` |
| `tutor` | tutor | `sessions`, `messages` (partitioned), `session_summaries` |
| `ai` | ai | `jobs`, `calls` (per vendor call: task, model, tokens, seconds, cost, latency, outcome), `usage_ledger`, `eval_runs`, `eval_results`, `gold_items`, `reports` (learner "this looks wrong"), `embeddings` (pgvector) |
| `billing` | billing | `plans`, `plan_prices`, `entitlements`, `purchases`, `payment_events` (raw webhooks, append-only), `allowances`, `invoices`, `refunds` |
| `sponsor` | sponsor | `sponsors`, `seats`, `licence_codes`, `redemptions`, `share_consents`, `cohorts` |
| `engagement` | engagement | `streaks`, `xp_ledger`, `milestones`, `notification_prefs`, `notifications_sent` |
| `analytics` | analytics | `events_raw` (partitioned by day, 90-day retention in Postgres), `learner_daily`, `kpi_daily` |
| `platform` | platform | `outbox`, `jobs`, `idempotency_keys`, `audit_log` (append-only, partitioned), `feature_flags`, `remote_config`, `config_changes` |

### 6.3 Core entity relationships (learning and assessment)

```mermaid
erDiagram
    PROFILES ||--o{ CONSENTS : records
    PROFILES ||--o{ STUDY_PLANS : has
    PROFILES ||--o{ ATTEMPTS : makes
    PROFILES ||--o{ SUBMISSIONS : writes
    PROFILES ||--o{ RECORDINGS : records
    PROFILES ||--o{ MOCK_SESSIONS : sits
    PROFILES ||--o{ ENTITLEMENTS : holds
    ITEMS ||--|{ ITEM_VERSIONS : versioned_as
    ITEM_VERSIONS ||--o{ ATTEMPTS : answered_in
    BLUEPRINTS ||--|{ BLUEPRINT_VERSIONS : versioned_as
    BLUEPRINT_VERSIONS ||--o{ MOCK_SESSIONS : defines
    MOCK_SESSIONS ||--|{ MOCK_SECTION_RUNS : contains
    MOCK_SECTION_RUNS ||--o| SUBMISSIONS : writing_task
    MOCK_SECTION_RUNS ||--o| RECORDINGS : speaking_task
    SUBMISSIONS ||--|{ SUBMISSION_VERSIONS : revised_as
    SUBMISSION_VERSIONS ||--o{ CORRECTIONS : receives
    SUBMISSION_VERSIONS ||--o| AI_JOBS : processed_by
    RECORDINGS ||--o| TRANSCRIPTS : transcribed_as
    MOCK_SESSIONS ||--o{ SCORES : produces
    PROFILES ||--o{ READINESS_SNAPSHOTS : tracked_by
    PROFILES ||--o{ REAL_RESULTS : reports
```

### 6.4 Commerce and sponsor relationships

```mermaid
erDiagram
    PROFILES ||--o{ PURCHASES : makes
    PLANS ||--|{ PLAN_PRICES : priced_as
    PURCHASES }o--|| PLAN_PRICES : for
    PURCHASES ||--o{ PAYMENT_EVENTS : evidenced_by
    PROFILES ||--o{ ENTITLEMENTS : holds
    ENTITLEMENTS }o--|| PLANS : grants
    ENTITLEMENTS ||--o{ ALLOWANCES : includes
    PROFILES ||--o{ USAGE_LEDGER : consumes
    SPONSORS ||--o{ SEATS : buys
    SPONSORS ||--o{ LICENCE_CODES : issues
    LICENCE_CODES ||--o{ REDEMPTIONS : redeemed_by
    REDEMPTIONS }o--|| PROFILES : by
    REDEMPTIONS ||--o| ENTITLEMENTS : creates
    PROFILES ||--o{ SHARE_CONSENTS : grants
    SHARE_CONSENTS }o--|| SPONSORS : granted_to
```

### 6.5 Data-modelling conventions

| Convention | Rule |
|---|---|
| Primary keys | UUIDv7 (time-ordered; good index locality; safe to generate on clients for sync events) |
| Timestamps | `timestamptz` in UTC; `created_at`, `updated_at`; user-facing time zone stored on the profile |
| Soft delete | Only where the product needs undo (`deleted_at` on profiles for the 7-day window); everything else is hard-deleted by the cascade |
| Content immutability | Learners' attempts reference `item_versions.id`, never a mutable item, so results remain reproducible after content edits |
| Money | Integer minor units (`amount_paise`) plus a currency code; never floats |
| JSONB | For versioned content bodies, blueprint definitions and AI structured outputs; every JSONB column has a `schema_version` and a Pydantic model that validates it |
| Enumerations | Postgres enums only for stable sets (for example job status); configurable sets live in tables |
| Personal data | Phone and email live in `auth.users` (Supabase); application schemas store `user_id` only, plus a display name. Sensitive free text (learner writing, transcripts) is in dedicated tables with stricter grants, encrypted at rest by the platform; recording **audio** stays in S3 |
| Sponsor scoping | Every sponsor-visible query joins through `sponsor.share_consents` with `revoked_at IS NULL`; the policy layer requires it |

### 6.6 Partitioning, indexing and retention

| Table | Strategy | Retention |
|---|---|---|
| `practice.attempts`, `practice.srs_reviews`, `practice.sync_events` | Monthly range partitions on `created_at` | Kept while the account exists; deleted on account deletion |
| `tutor.messages` | Monthly partitions | 12 months, then summarised (`session_summaries`) and deleted |
| `analytics.events_raw` | Daily partitions | 90 days in Postgres; daily Parquet export to S3, kept 25 months |
| `platform.audit_log` | Monthly partitions | 3 years (append-only; no UPDATE/DELETE grants) |
| `ai.calls` | Monthly partitions | 13 months (cost and quality analysis); prompts and outputs are in Langfuse with their own retention |
| `speech.recordings` (metadata) | — | Row deleted when the S3 object expires (30 days default, per X-NFR-11) |

Partitions are created ahead of time by a maintenance job (`pg_partman` if available on the Supabase plan, otherwise an Alembic-managed function plus a beat job).

### 6.7 Migrations

- **Alembic** is the single source of truth for application schemas (ADR-023). Supabase-managed schemas (`auth`, `storage`, `realtime`) are never altered by Alembic.
- **Expand–migrate–contract** for every breaking change: add new columns or tables → backfill in a worker → switch reads → remove old structures in a later release. No migration may hold an exclusive lock on a large table for more than a few seconds (`lock_timeout` set in migrations).
- Migrations run as a one-off ECS task before new API tasks receive traffic (section 10.4).
- The local and CI database is the Supabase CLI stack (`supabase start`) so Auth and Postgres behave as in production.

### 6.8 Backups and recovery

| Item | Target |
|---|---|
| Recovery point objective (RPO) | ≤ 5 minutes (Supabase PITR) |
| Recovery time objective (RTO) | ≤ 4 hours for a full restore at MVP; ≤ 1 hour from R2 |
| Logical backups | Nightly `pg_dump` of application schemas to an S3 bucket with Object Lock (compliance mode, 35 days), in a separate AWS account |
| Restore drills | Quarterly, into staging, with timing recorded |

---

## 7. AI architecture

### 7.1 Goals

1. **Provider independence:** route each task to OpenAI, Gemini or a speech vendor by configuration, with fallbacks (brief requirement).
2. **Quality gates:** no prompt or model change ships without passing its evaluation set (X-NFR-15, PRD section 9.2).
3. **Cost control:** every call is metered against the learner's allowance and the plan's cost budget (X-NFR-16).
4. **Safety and transparency:** moderation, level-constrained output, AI labelling (X-NFR-13, 17).
5. **Traceability:** every learner-facing AI output can be traced to its prompt version, model and inputs (for "this looks wrong" reports).

### 7.2 Components

```mermaid
flowchart TB
    subgraph consumers["Feature modules"]
        tutor["tutor"]
        writing["writing"]
        speech["speech"]
        exams["exams"]
        content["content (AI drafting)"]
    end

    subgraph ai["ai module (AI gateway)"]
        api_["Gateway API<br/>run_task(task, inputs, ctx)"]
        router["Task router<br/>task → provider + model,<br/>fallback chain, timeouts"]
        prompts["Prompt registry<br/>versioned templates,<br/>output schemas"]
        ctxb["Context builder<br/>level, route, L1, error profile,<br/>retrieved grammar content"]
        guard["Guardrails<br/>input moderation, injection checks,<br/>output validation, level check"]
        meter["Metering<br/>allowance check (pre),<br/>usage ledger (post)"]
        cache["Response cache<br/>(Redis, deterministic tasks)"]
        cb["Circuit breakers and<br/>rate limits (Redis)"]
        trace["Tracing<br/>OpenTelemetry + Langfuse"]
        evals["Evaluation harness<br/>gold sets, release gates"]
    end

    subgraph adapters["Provider adapters"]
        oa["OpenAI adapter"]
        gm["Gemini adapter"]
        sp["Speech adapters<br/>(ASR, TTS vendors)"]
        mod["Moderation adapter"]
        emb["Embedding adapter"]
    end

    rag[("pgvector<br/>approved grammar and<br/>scenario content")]

    consumers --> api_
    api_ --> meter
    api_ --> prompts
    api_ --> ctxb
    ctxb --> rag
    api_ --> guard
    api_ --> cache
    api_ --> router
    router --> cb
    router --> oa
    router --> gm
    router --> sp
    guard --> mod
    ctxb --> emb
    api_ --> trace
    evals --> api_
```

### 7.3 The provider abstraction

The abstraction is a small set of **capability interfaces**, not a generic "chat" wrapper, because DeutschAI needs structured outputs, streaming, speech and embeddings (ADR-009). Interface sketch (design only):

```python
class TextModel(Protocol):
    async def generate(self, req: GenerateRequest) -> GenerateResult: ...
    async def generate_structured(self, req: GenerateRequest, schema: type[BaseModel]) -> StructuredResult: ...
    def stream(self, req: GenerateRequest) -> AsyncIterator[StreamChunk]: ...

class SpeechToText(Protocol):
    async def transcribe(self, audio: AudioRef, lang: str = "de", hints: SttHints | None = None) -> Transcript:
        """Must return word-level timestamps and a per-word confidence (or a documented proxy)."""

class TextToSpeech(Protocol):
    async def synthesize(self, text: str, voice: VoiceSpec, fmt: AudioFormat) -> AudioRef: ...

class Moderation(Protocol):
    async def check(self, text: str, policy: ModerationPolicy) -> ModerationResult: ...

class Embeddings(Protocol):
    async def embed(self, texts: list[str]) -> list[Vector]: ...
```

`GenerateRequest` is provider-neutral: messages, a system prompt, temperature, max tokens, stop sequences, tool or JSON-schema requests, safety settings, timeout, and a `trace_ctx`. Each adapter maps these to the vendor's SDK (`openai` for OpenAI; `google-genai` for Gemini) and normalises results, usage and errors (`RateLimited`, `Timeout`, `ContentBlocked`, `InvalidOutput`, `ProviderDown`).

### 7.4 Task routing

Routing is configuration, stored in `content.prompt_templates` and `platform.remote_config`, versioned and audited. Example (illustrative; model IDs are configuration and are chosen by evaluation, not fixed in this document):

```yaml
tasks:
  writing.extract_edits:
    prompt: writing/extract_edits@v7
    output_schema: EditList@v3
    primary:   { provider: openai, model: "<eval-selected text model>", temperature: 0, timeout_s: 12 }
    fallbacks: [ { provider: gemini, model: "<eval-selected text model>", timeout_s: 12 } ]
  writing.explain_edits:
    prompt: writing/explain@v5
    primary:   { provider: gemini, model: "<eval-selected fast model>", timeout_s: 8 }
    fallbacks: [ { provider: openai, model: "<eval-selected fast model>" } ]
  writing.verify_explanations:
    prompt: writing/verify@v4
    primary:   { provider: openai, model: "<eval-selected text model>" }   # different family from the explainer where possible
  tutor.chat:
    prompt: tutor/chat@v9
    stream: true
    primary:   { provider: gemini, model: "<eval-selected fast model>", timeout_s: 20 }
    fallbacks: [ { provider: openai, model: "<eval-selected fast model>" } ]
  speech.transcribe_de:
    primary:   { provider: "<benchmark winner, OQ-04>", model: "<asr model>" }
    fallbacks: [ { provider: "<runner-up>" } ]
```

Rules:
- A model can be routed to a task **only if an evaluation run for that task, prompt version and model passed** its gate (section 7.9). The router refuses unevaluated combinations in production.
- Fallbacks trigger on timeouts, rate limits, 5xx errors or an open circuit breaker, **not** on low-quality output (that is handled by the verification step and uncertainty routing).
- Canary releases: a new prompt or model version can take a configurable share of traffic (for example 5%) with automatic rollback if the report rate or validation-failure rate rises above the current version's.

### 7.5 Pipelines

**Writing correction** (WRT-FR-02; ADR-010). Three steps, each with a structured output:

| Step | Input | Output | Why |
|---|---|---|---|
| 1. Extract minimal edits | Learner text, task prompt, learner level | `EditList`: spans, original, correction, category (gender, case, ending, verb position, conjugation, spelling, word choice, punctuation), `necessity` (required / optional) | Separating edit detection from explanation is what raised explanation accuracy from about 60% to about 94% in the cited German study |
| 2. Explain each edit | Edits + learner L1 + level + linked grammar topic (retrieved) | `Explanation[]` in the learner's language, with a topic ID | Explanations grounded in the reviewed Grammar Academy text |
| 3. Verify | Edits + explanations | Per-edit `verdict` (consistent / inconsistent / unsure) | Catches explanations that contradict the edit; inconsistent or unsure items are hidden or routed to review (CMS-FR-12) |
| 4. Rubric scoring (exam tasks only) | Text + blueprint rubric + task points | Criterion scores, task-completion marks, "practice estimate" label | WRT-FR-04/05 |

Deterministic post-processing then removes edits that change correct text when `necessity = optional` and marks them "optional" (anti-over-correction), maps categories to grammar topics, and writes `error_events` for the root-cause engine (GRM-FR-04).

**Speaking feedback** (SPK-FR-03/04/05): upload → transcoding (16 kHz mono) → ASR with word confidences → **confidence gate** (if confidence is below threshold, ask the learner to repeat or confirm the transcript; low-confidence words are never scored) → transcript + blueprint task → LLM assessment (task completion, grammar, vocabulary) + computed fluency metrics (words per minute, pauses from timestamps) → feedback. Scores are suppressed for any first-language group that fails the fairness gate (PRD section 9.2), using a per-group feature flag.

**Tutor chat** (TUT-FR-01–10): context builder → guardrails (input) → streamed generation → guardrails (output, level check on the final message) → metering → persistence. The tutor follows a **scaffolding policy** encoded in the system prompt *and* enforced in code: when the conversation is attached to a graded item or exam task, the gateway blocks responses that contain the item's answer key or a full exam response (a string-similarity and classifier check against the task's answer and the learner's draft).

### 7.6 Context building and retrieval

- **Learner context** (TUT-FR-06): level per skill, route, current lesson, top five error categories, explanation language. Nothing else from the profile, and never contact details.
- **Retrieval** over **approved** content only: Grammar Academy explanations, examples, tutor scenario briefs and reference tables, embedded into `ai.embeddings` (pgvector, HNSW index) when content is **published** (an event from the content module). Unpublished or AI-drafted, unreviewed content is never retrievable.
- Retrieved passages are cited to the client as topic IDs, so the UI can link to the Grammar Academy topic.

### 7.7 Guardrails

| Layer | Check |
|---|---|
| Input | Moderation (X-NFR-17); prompt-injection heuristics (instructions to ignore rules, role-play escapes); PII stripping for phone and email patterns before sending text to a vendor |
| Generation | System prompts state the level, language and scaffolding policy; structured outputs validated against Pydantic schemas (invalid → one repair retry → fallback provider → fail visibly) |
| Output | Moderation; CEFR level check (vocabulary list coverage and sentence-length heuristics for the learner's level); answer-leak check; the AI label is attached by the API, not by the model |
| Topic boundaries | Visa, legal and medical questions get a fixed, reviewed response pointing to official sources (TUT-FR-09) |

### 7.8 Voice and latency

- **MVP voice is push-to-talk** (TUT-FR-07): record → upload → transcribe → generate → synthesise. The target is ≤ 3.5 s at p90 from end of speech to start of tutor audio (TUT-NFR-02), reached by streaming TTS of the first sentence while the rest is generated.
- **R2 full-duplex voice** (TUT-FR-14) will use the provider's realtime API over WebRTC **directly from the client** with **ephemeral tokens** minted by the API (scoped to one session, 60-second validity), while the API keeps metering (session start and stop events plus vendor usage reconciliation). The gateway already models "session" tasks to make this addition non-breaking.

### 7.9 Evaluation and release gates

```mermaid
flowchart LR
    change["Prompt or model change<br/>(pull request)"] --> ci["CI: eval job<br/>runs gold sets via the gateway"]
    ci --> res{"Meets thresholds?<br/>accuracy ≥ 90%, over-correction ≤ 10%,<br/>factual errors ≤ 3%, fairness gap ≤ 5 pts"}
    res -->|no| block["Merge blocked;<br/>results in Langfuse"]
    res -->|yes| reg["Registry: mark<br/>(task, prompt, model) as eligible"]
    reg --> canary["Canary 5% in production"]
    canary --> mon{"Report rate and validation<br/>failures ≤ baseline after<br/>N outputs?"}
    mon -->|yes| full["Promote to 100%"]
    mon -->|no| rollback["Automatic rollback"]
```

- **Gold sets** (PRD section 9.2) are stored in `ai.gold_items` and mirrored as Langfuse datasets: ≥ 1,000 annotated learner errors (writing), ≥ 300 Indian-L1 speech samples, ≥ 500 tutor Q&A pairs.
- Evaluation scoring combines exact checks (edit spans, categories), teacher-labelled references and LLM-as-judge **only** for criteria where judge agreement with teachers has itself been measured at ≥ 85%.
- Every confirmed learner report becomes a candidate gold item after teacher review.

### 7.10 Metering and cost control

1. **Pre-check:** the gateway asks `billing.AllowanceService` whether the learner has allowance for the task (voice seconds, corrections, tutor messages). If not, a `402 allowance_exhausted` problem response carries the reset date and top-up options.
2. **Post-record:** actual usage (tokens in and out, audio seconds, TTS characters) and computed cost (from a versioned price table per provider and model) go to `ai.calls` and `billing.usage_ledger` in one transaction.
3. **Budgets:** per-plan monthly AI cost per user is tracked; alerts fire at 80% of the X-NFR-16 budget per plan, and the router can switch tasks to cheaper eval-approved models when a plan's cost ratio exceeds its threshold.
4. **Caching:** deterministic tasks (temperature 0, for example the explanation of a common error in a given language) are cached in Redis keyed by a hash of prompt version, model and normalised inputs, for 7 days. Tutor chat is never cached.

### 7.11 Data controls with AI providers

- Use only enterprise or API terms under which **customer data is not used for training**; enable the shortest available data-retention options (zero-data-retention where the provider offers it for the endpoints used).
- Send the minimum: learner text or transcript, level, language and retrieved content. No names, phone numbers or emails; `user_id` is replaced by a per-provider pseudonymous ID where the API needs a user field for abuse monitoring.
- A recording is sent to a speech vendor only for the transcription task, and only when the learner's consent allows it.
- Provider list, regions and terms are recorded in a data-processing register reviewed quarterly (OQ-T03).

---

## 8. Storage architecture

### 8.1 Buckets (AWS S3, ap-south-1)

| Bucket | Contents | Access | Encryption | Lifecycle |
|---|---|---|---|---|
| `dai-content-media-{env}` | Reviewed audio, images, video for lessons and items | Read via CloudFront only (Origin Access Control); writes by the CMS through presigned URLs | SSE-KMS | Versioned; non-current versions expire after 90 days |
| `dai-content-packs-{env}` | Built, signed content packs and manifests | CloudFront signed URLs (short-lived) for entitled users | SSE-KMS | Old pack versions expire 180 days after replacement |
| `dai-learner-recordings-{env}` | Learner speaking recordings | Upload via presigned PUT (5-minute expiry, size and content-type conditions); reads only by workers and by the learner via presigned GET | SSE-KMS with a dedicated key | **Expire after 30 days** (X-NFR-11); immediate deletion when the learner withdraws retention consent |
| `dai-learner-exports-{env}` | Data exports, progress reports, invoices | Presigned GET, 24-hour expiry | SSE-KMS | Expire after 7 days |
| `dai-analytics-{env}` | Daily Parquet exports of analytics events | Analysts via Athena or DuckDB with IAM | SSE-KMS | 25 months |
| `dai-backups-{env}` | Logical database dumps | Separate AWS account, Object Lock (compliance) | SSE-KMS | 35 days |
| `dai-ai-gold-{env}` | Consented gold-set audio and texts | Restricted IAM role for the eval workers | SSE-KMS | Kept while consent stands; reviewed quarterly |

All buckets block public access. Bucket policies deny non-TLS requests.

### 8.2 Object keys

```
recordings:  {env}/{yyyy}/{mm}/{user_uuid}/{recording_uuid}.m4a
packs:       {pack_id}/{content_version}/manifest.json  and  /files/{sha256}
media:       {asset_uuid}/{variant}.{ext}      (variants: original, opus_32k, aac_64k, data_saver)
exports:     {user_uuid}/{export_uuid}.zip
```

User-scoped prefixes make account deletion a prefix delete plus a database cascade.

### 8.3 Upload flow (speaking recordings)

1. The client calls `POST /v1/speaking/attempts` and receives an `attempt_id` and a presigned `PUT` URL bound to the exact key, content type (`audio/mp4` or `audio/webm`) and a maximum size of 5 MB.
2. The client uploads directly to S3 (no audio passes through the API).
3. The client calls `POST /v1/speaking/attempts/{id}/complete`; the API checks the object exists, then enqueues processing.
4. A worker transcodes and runs the pipeline; the original is kept until it expires (30 days).

### 8.4 Media delivery

- Lesson audio is transcoded at publish time into an Opus 32 kbps variant (data saver), an AAC 64 kbps variant (default) and the original. Clients choose by data-saver setting and codec support (X-NFR-06).
- CloudFront caches media with long TTLs (immutable keys); content-pack files use signed URLs; personal data is never cached at the edge.

### 8.5 What is not stored

- No card or UPI data (payment providers hold it).
- No raw recordings in Postgres, Redis or logs.
- No AI prompts or outputs in application logs (they go to Langfuse, with access control and retention).

---

## 9. API contracts

### 9.1 Conventions

| Topic | Contract |
|---|---|
| Style | JSON over HTTPS, resource-oriented REST; **OpenAPI 3.1** generated by FastAPI is the source of truth (ADR-013) |
| Base URL | `https://api.<domain>/v1` (major version in the path; additive changes within a version) |
| Client SDK | `packages/api-client`: TypeScript types generated with `openapi-typescript` and a typed `openapi-fetch` client; regenerated in CI and checked for drift |
| Authentication | `Authorization: Bearer <Supabase access token>`; webhooks use provider signatures instead |
| Content negotiation | `Accept-Language` selects the UI-message language; the explanation language comes from the learner profile |
| IDs | UUIDv7 strings |
| Time | RFC 3339 UTC timestamps |
| Money | `{ "amount_minor": 499900, "currency": "INR" }` |
| Pagination | Cursor-based: `?limit=50&cursor=<opaque>` → `{ "items": [...], "next_cursor": "..." }` |
| Idempotency | `Idempotency-Key` header required on POSTs that create purchases, submissions, attempts, sync batches and refunds; keys are stored for 24 h with the response |
| Errors | `application/problem+json` (RFC 9457) with `type`, `title`, `status`, `code`, `detail`, `correlation_id`, optional `errors[]` for field validation |
| Streaming | Server-Sent Events (`text/event-stream`) for tutor tokens and AI-job progress; events carry `id` for resumption with `Last-Event-ID` |
| Rate limits | `429` with `Retry-After`; limits per principal and route class (section 11.4); headers `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` |
| Deprecation | `Deprecation` and `Sunset` headers; a minimum of 90 days (or two mobile release cycles) before removal |
| Compatibility | Mobile clients send `X-App-Version`; the API returns `426 upgrade_required` below the minimum supported version (PLT-FR-10) |

### 9.2 Standard error codes

| HTTP | `code` | Meaning |
|---|---|---|
| 400 | `validation_failed` | Field errors in `errors[]` |
| 401 | `unauthenticated` | Missing or invalid token |
| 402 | `allowance_exhausted` | AI allowance used up; body includes `resets_at` and `top_up_options` |
| 402 | `entitlement_required` | Feature needs a paid plan; body includes `plans` |
| 403 | `consent_required` | 18+ and notice consent missing |
| 403 | `forbidden` | Authenticated but not allowed |
| 404 | `not_found` | — |
| 409 | `conflict` / `idempotency_mismatch` | State conflict, or a reused key with a different body |
| 422 | `content_blocked` | Input failed moderation; safe message in `detail` |
| 426 | `upgrade_required` | App version too old |
| 429 | `rate_limited` | — |
| 503 | `ai_unavailable` | All providers for a task failed; client shows a retry action |

### 9.3 Endpoint catalogue (MVP)

| Module | Endpoints |
|---|---|
| identity | `GET /me` · `PATCH /me` · `POST /me/consents` · `GET /me/consents` · `PUT /me/consents/{type}` · `POST /me/export` · `POST /me/deletion` · `DELETE /me/deletion` (undo) · `GET /me/devices` · `DELETE /me/devices/{id}` |
| onboarding | `GET /routes` · `PUT /me/route` · `POST /placement/sessions` · `POST /placement/sessions/{id}/answers` · `POST /placement/sessions/{id}/finish` · `POST /me/plan` (generate) · `GET /me/plan` · `GET /me/plan/feasibility` |
| learning | `GET /courses` · `GET /courses/{level}` · `GET /lessons/{id}` · `GET /grammar/topics` · `GET /grammar/topics/{id}` · `GET /vocab/decks` · `GET /vocab/due` · `GET /listening/items` · `GET /packs?unit_ids=` |
| practice | `POST /attempts` · `POST /sync/events` · `GET /sync/state?since=` · `GET /me/mastery` |
| writing | `POST /writing/submissions` · `GET /writing/submissions/{id}` · `POST /writing/submissions/{id}/versions` |
| speech | `POST /speaking/attempts` · `POST /speaking/attempts/{id}/complete` · `POST /speaking/attempts/{id}/confirm-transcript` · `GET /speaking/attempts/{id}` |
| ai | `GET /ai-jobs/{id}` · `GET /ai-jobs/{id}/events` (SSE) · `POST /ai-reports` ("this looks wrong") |
| tutor | `GET /tutor/scenarios` · `POST /tutor/sessions` · `POST /tutor/sessions/{id}/messages` (SSE response) · `POST /tutor/sessions/{id}/voice-turns` · `GET /tutor/sessions/{id}` |
| exams | `GET /exams` · `GET /exams/{exam_id}/blueprint` · `POST /mocks` · `POST /mocks/{id}/sections/{sid}/start` · `POST /mocks/{id}/sections/{sid}/answers` · `POST /mocks/{id}/sections/{sid}/submit` · `GET /mocks/{id}/report` · `GET /me/readiness` · `POST /me/real-results` · `POST /checkpoints/requests` · `GET /checkpoints/requests/{id}` |
| analytics | `POST /events` (batched product events) · `GET /me/progress` · `GET /me/error-profile` · `GET /me/weekly-summary` |
| engagement | `GET /me/streak` · `GET /me/xp` · `PUT /me/notification-prefs` · `POST /me/push-tokens` |
| billing | `GET /plans` · `GET /me/entitlements` · `GET /me/usage` · `POST /billing/web/checkout` · `POST /billing/web/subscriptions/{id}/cancel` · `POST /billing/refund-requests` · `GET /me/invoices` |
| webhooks | `POST /webhooks/razorpay` · `POST /webhooks/revenuecat` · `POST /webhooks/sms-provider` (delivery reports) |
| sponsor | `POST /sponsor/codes/redeem` · `PUT /me/sponsor-sharing/{sponsor_id}` · `GET /sponsor/{id}/roster` · `GET /sponsor/{id}/roster.csv` · `GET /sponsor/{id}/codes` · `POST /sponsor/{id}/codes` |
| admin (scoped) | `/admin/content/*` (items, versions, reviews, translations, media presign, publish, rollback) · `/admin/blueprints/*` · `/admin/route-cards/*` · `/admin/config/*` · `/admin/users/*` (support) · `/admin/ai-reports/*` · `/admin/checkpoints/*` · `/admin/sponsors/*` · `/admin/evals/*` |
| platform | `GET /health/live` · `GET /health/ready` · `GET /config/client` (remote config and flags for the caller) |

### 9.4 Contract examples

**Create a writing submission** (WRT-FR-01/02)

```http
POST /v1/writing/submissions
Authorization: Bearer eyJ...
Idempotency-Key: 0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11
Content-Type: application/json

{
  "task_ref": { "kind": "exam_task", "blueprint_version_id": "0193...", "task_id": "goethe_b1.schreiben.t1" },
  "mode": "exam",                          // "exam" | "practice" | "free"
  "text": "Liebe Anna, ich habe dein Brief bekommen ...",
  "client_started_at": "2027-04-02T10:15:00Z",
  "client_submitted_at": "2027-04-02T10:34:12Z"
}
```

```http
202 Accepted
Location: /v1/writing/submissions/0193b1f3-...

{
  "submission_id": "0193b1f3-...",
  "version_id": "0193b1f3-...",
  "ai_job": { "id": "0193b1f4-...", "status": "queued", "events_url": "/v1/ai-jobs/0193b1f4-.../events" },
  "usage": { "corrections_remaining": 41, "period_ends_at": "2027-04-30T18:29:59Z" }
}
```

**AI-job progress stream** (SSE)

```
GET /v1/ai-jobs/0193b1f4-.../events
Accept: text/event-stream

id: 1
event: status
data: {"status":"running","step":"extract_edits"}

id: 2
event: partial
data: {"edits":[{"span":[22,31],"original":"dein Brief","correction":"deinen Brief","category":"case","necessity":"required","topic_id":"grm.accusative"}]}

id: 3
event: partial
data: {"explanations":[{"edit_index":0,"language":"ml","text":"…","verdict":"consistent"}]}

id: 4
event: completed
data: {"result_url":"/v1/writing/submissions/0193b1f3-...","ai_generated":true,"label":"practice_estimate"}
```

**Tutor message** (TUT-FR-01/05/07; streamed response)

```http
POST /v1/tutor/sessions/{id}/messages
Accept: text/event-stream
Idempotency-Key: ...

{ "text": "Warum steht das Verb am Ende nach 'weil'?", "input_language": "en" }
```

```
event: meta
data: {"message_id":"...","ai_generated":true,"grounding":[{"topic_id":"grm.subordinate_clauses"}]}

event: token
data: {"t":"Gute Frage! "}

event: correction
data: {"span":[0,5],"original":"…","correction":"…","explanation":"…"}

event: done
data: {"usage":{"tutor_messages_remaining":null,"voice_seconds_remaining":2940},"safety":"ok"}
```

**Sync events** (offline; section 4.4)

```http
POST /v1/sync/events
Idempotency-Key: <batch uuid>

{
  "device_id": "0193...",
  "app_version": "1.4.2",
  "events": [
    { "id": "0193a0...", "type": "drill.answered", "occurred_at": "2027-04-01T05:02:11Z",
      "payload": { "item_version_id": "0193...", "answer": "dem", "correct": true, "ms": 2400 } },
    { "id": "0193a0...", "type": "vocab.reviewed", "occurred_at": "2027-04-01T05:03:40Z",
      "payload": { "card_id": "0193...", "review_type": "gender", "grade": "good" } }
  ]
}
```

```http
200 OK
{ "accepted": ["0193a0...", "0193a0..."], "duplicates": [], "rejected": [], "server_cursor": "c_01H..." }
```

**Mock section start** (server-authoritative timing; EXM-NFR-02)

```http
POST /v1/mocks/{mock_id}/sections/{section_id}/start

201 Created
{ "section_run_id": "...", "started_at": "2027-04-02T10:00:00Z", "deadline_at": "2027-04-02T10:40:00Z",
  "server_now": "2027-04-02T10:00:00.120Z", "play_rules": { "max_plays": 2 }, "items": [ ... ] }
```

Answers submitted after `deadline_at` plus a 30-second grace window are rejected with `409 section_closed`. On reconnect, the client calls `GET /v1/mocks/{id}` to resynchronise the deadline.

**Entitlements** (SUB-FR-06)

```http
GET /v1/me/entitlements

{
  "plan": { "code": "exam_prep_annual", "source": "razorpay", "status": "active",
            "current_period_end": "2028-01-14T18:29:59Z", "auto_renews": true,
            "manage_url": "https://<domain>/billing" },
  "features": ["courses.a1_b1", "exams.mocks", "writing.correction", "tutor.voice"],
  "allowances": [
    { "key": "voice_seconds", "limit": 3600, "used": 660, "resets_at": "2027-05-01T00:00:00+05:30" },
    { "key": "writing_corrections", "limit": 60, "used": 19, "resets_at": "2027-05-01T00:00:00+05:30" }
  ],
  "add_ons": [ { "code": "checkpoint_oral", "remaining": 1 } ]
}
```

**Sponsor roster** (B2B-FR-04/07)

```http
GET /v1/sponsor/{sponsor_id}/roster?cohort_id=...&limit=100

{
  "seats": { "purchased": 120, "redeemed": 97, "sharing_on": 81 },
  "items": [
    { "learner_display_name": "Anju K.", "sharing": "on", "last_active_at": "...",
      "study_minutes_7d": 312, "levels": { "lesen": "A2", "hoeren": "A2", "schreiben": "A1", "sprechen": "A2" },
      "readiness": [ { "exam": "goethe_b1", "module": "sprechen", "status": "getting_close", "label": "practice_estimate" } ],
      "plan_adherence_7d": 0.82 }
  ],
  "next_cursor": null
}
```

Learners with sharing off are counted in `seats` and never appear in `items`.

### 9.5 Webhooks (inbound)

| Source | Verification | Handling |
|---|---|---|
| Razorpay | HMAC-SHA256 signature with the webhook secret; event ID de-duplication | Raw payload stored in `billing.payment_events` first, then processed by a worker; entitlement updated idempotently |
| RevenueCat | Authorisation header secret + IP allow-list where supported; event ID de-duplication | Same pattern; RevenueCat's subscriber endpoint queried to confirm state before granting |
| SMS provider | Provider signature or shared secret | Delivery metrics only |

### 9.6 Contract testing

- Schemathesis property-based tests against the OpenAPI schema in CI.
- Consumer contract tests in the web and mobile repos use the generated client against a mock server built from the same schema.
- A CI check fails the build if the OpenAPI diff contains a breaking change without a version bump (`oasdiff`).

---

## 10. Deployment architecture

### 10.1 Environments

| Environment | Purpose | Infrastructure |
|---|---|---|
| Local | Development | Docker Compose: `api`, `worker`, `beat`, Redis, MinIO (S3-compatible); Supabase CLI stack for Postgres and Auth; Langfuse optional |
| Dev | Shared integration; ephemeral preview environments for web pull requests | Small ECS services; Supabase dev project; preview URLs per web PR |
| Staging | Production-like; load and security testing; beta builds | Same Terraform modules as production, smaller sizes; Supabase staging project |
| Production | Learners | Multi-AZ; Supabase production project with PITR |

Each environment has its own AWS account (AWS Organizations), its own Supabase project and its own provider keys. Production data is never copied to lower environments; staging uses synthetic and consented test data.

### 10.2 Production topology

```mermaid
flowchart TB
    users["Learners, sponsors, staff"] --> r53["Route 53"]
    r53 --> cf["CloudFront<br/>(web, admin, api, media)"]
    cf --> waf["AWS WAF<br/>managed rules, rate rules,<br/>geo and bot controls"]

    subgraph vpc["VPC ap-south-1 (3 AZs)"]
        subgraph pub["Public subnets"]
            alb["ALB (HTTPS only)"]
            nat["NAT gateways"]
        end
        subgraph priv["Private subnets"]
            webs["ECS: web (Next.js)<br/>2..N tasks"]
            adm["ECS: admin (Next.js)<br/>2 tasks"]
            apis["ECS: api (FastAPI)<br/>3..N tasks"]
            wk["ECS: workers<br/>per-queue services"]
            bt["ECS: beat<br/>1 task"]
            lfs["ECS: Langfuse"]
            mbs["ECS: Metabase"]
            rd["ElastiCache<br/>primary + replica"]
        end
        vpce["VPC endpoints:<br/>S3, ECR, Secrets Manager,<br/>KMS, CloudWatch"]
    end

    s3["S3 buckets"]
    supa["Supabase (Mumbai)<br/>Postgres + Auth"]
    ext["AI providers, Razorpay,<br/>RevenueCat, SMS, Expo Push"]

    waf --> alb
    cf --> s3
    alb --> webs
    alb --> adm
    alb --> apis
    apis --> rd
    wk --> rd
    bt --> rd
    apis --> supa
    wk --> supa
    apis --> nat --> ext
    wk --> nat
    apis --> vpce
    wk --> vpce
    vpce --> s3
```

| Component | Production sizing at launch (adjust after load tests) |
|---|---|
| `api` | 3 tasks × 1 vCPU / 2 GB minimum, autoscale to 20 on CPU 60% and ALB requests per target |
| `worker-ai-interactive` | 2 tasks minimum, autoscale on queue depth and age (target: oldest message < 5 s) |
| `worker-media`, `worker-default`, `worker-compliance`, `worker-ai-batch` | 1–2 tasks each, queue-scaled |
| `beat` | 1 task (singleton; ECS restarts it on failure; a Redis lock prevents double scheduling) |
| `web` | 2 tasks minimum, CPU-scaled |
| `admin` | 2 tasks |
| ElastiCache | Redis OSS or Valkey, cluster-mode disabled, primary + 1 replica in another AZ, automatic failover |
| Supabase | Production compute sized from the load test; PITR; read replica added in R2 or earlier if analytics load requires |

### 10.3 Containers

- **One Python image** for `api`, `worker` and `beat`: multi-stage build, `python:3.12-slim` (or newer) base, `uv` for dependency installation, non-root user, read-only root filesystem, `ffmpeg` only in the worker variant (a build target).
- **Next.js images** built with `output: "standalone"`; non-root; static assets uploaded to S3 and served by CloudFront.
- Images are signed (cosign), scanned (ECR enhanced scanning and Trivy in CI) and carry an SBOM.

### 10.4 Delivery pipeline

```mermaid
flowchart LR
    pr["Pull request"] --> ci["CI: lint, types, unit and<br/>architecture tests, contract tests,<br/>AI eval gate (if prompts or models changed)"]
    ci --> merge["Merge to main"]
    merge --> build["Build and sign images<br/>push to ECR"]
    build --> stg["Deploy to staging:<br/>migrations task, then ECS rolling deploy"]
    stg --> smoke["Smoke tests + Playwright E2E<br/>+ k6 baseline"]
    smoke --> approve["Manual approval"]
    approve --> prod["Production: migrations task,<br/>blue/green for api (CodeDeploy),<br/>rolling for workers"]
    prod --> watch["Automatic rollback on<br/>5xx rate or latency alarms"]
```

| Concern | Choice |
|---|---|
| Infrastructure as code | Terraform with remote state in S3 and DynamoDB locking; modules per component; the Supabase Terraform provider for project settings where supported |
| CI/CD | GitHub Actions with OIDC to AWS (no long-lived AWS keys) |
| Migrations | A one-off ECS task runs `alembic upgrade head` before new tasks take traffic; migrations must be backward-compatible with the running version (expand–contract) |
| Web deploys | Same pipeline; CloudFront invalidation of HTML only |
| Mobile | EAS Build on tags; EAS Submit to Play (internal → closed → production tracks); EAS Update channels per environment |
| Feature flags | Risky features ship dark and are enabled by flag (CMS-FR-10) |
| Secrets | AWS Secrets Manager, injected into ECS task definitions; rotation for database credentials and webhook secrets |

### 10.5 Observability

| Signal | Tooling |
|---|---|
| Traces | OpenTelemetry SDKs (FastAPI, SQLAlchemy, Celery, httpx, Redis) → OpenTelemetry Collector → an OTLP-compatible backend (vendor chosen at build time; Grafana Cloud or Honeycomb are both viable) |
| Logs | Structured JSON with correlation IDs → CloudWatch Logs → the same backend; no personal data or AI content in logs |
| Metrics | RED metrics per route and queue; business metrics (AI cost per plan, allowance exhaustion, report rate) |
| Errors | Sentry for web, mobile and backend, with release tracking and source maps |
| AI | Langfuse traces per AI call, linked by `trace_id`; evaluation datasets and scores |
| Uptime | External synthetic checks (sign-in, lesson load, writing submission) from India |
| On-call | Alerts routed to a paging tool; runbooks per alert |

**Service-level objectives (MVP):**

| SLO | Target |
|---|---|
| API availability (non-AI routes) | 99.5% monthly |
| API latency, non-AI GET routes | p90 ≤ 300 ms server time |
| Tutor first token | p90 ≤ 2.5 s |
| Writing feedback complete (150 words) | p90 ≤ 15 s |
| Speaking feedback complete (60 s answer) | p90 ≤ 8 s |
| Sync events acknowledged | p99 ≤ 2 s per batch |

---

## 11. Security architecture

### 11.1 Threat model summary (STRIDE)

| Threat | Example | Primary controls |
|---|---|---|
| **Spoofing** | Stolen session token; SIM-swap to take over an account | Short-lived JWTs; refresh-token rotation; device list and remote sign-out; re-verification on phone change; MFA for staff and sponsors |
| **Tampering** | Client changes mock-exam timing or scores; forged payment webhooks | Server-authoritative timers and scoring; signed content packs; HMAC-verified webhooks; idempotency |
| **Repudiation** | Staff denies issuing a refund or editing content | Append-only audit log with actor, reason, before/after; two-person content review |
| **Information disclosure** | Sponsor sees non-consenting learners; learner texts leak through AI vendors or logs | Policy-layer consent checks with tests; minimum-data prompts; no AI content in logs; KMS encryption; private S3 |
| **Denial of service** | Bot sign-ups burning OTP costs; AI cost exhaustion attacks | WAF rate rules; OTP throttles; per-user and per-IP rate limits; AI allowances and budgets; CAPTCHA-free bot mitigation at the WAF (managed bot control) |
| **Elevation of privilege** | Learner calls admin endpoints; prompt injection makes the tutor reveal system prompts or exam answers | Scopes plus database role checks for admin; separate admin app; injection filters; answer-leak checks; no tools with side effects exposed to the LLM |

### 11.2 Controls by layer

| Layer | Controls |
|---|---|
| Edge | CloudFront + AWS WAF (OWASP managed rules, rate-based rules, bot control); TLS 1.2+ only; HSTS preload |
| Network | Private subnets for all compute; security groups with least privilege; VPC endpoints; egress through NAT only; no public database endpoint from our VPC except Supabase's TLS endpoint with network restrictions where Supabase supports allow-listing |
| Identity | Supabase Auth; asymmetric JWT keys; MFA (`aal2`) for staff and sponsor managers; admin roles re-checked against the database |
| Application | OWASP ASVS Level 2 checklist in the definition of done; input validation by Pydantic; output encoding by React; CSP; SSRF protection on any URL fetch (none expected at MVP); dependency pinning |
| Data | KMS encryption for S3, Supabase encryption at rest, field-level encryption (`pgcrypto` with a KMS-wrapped key) for real exam results and sponsor-confidential fields; data minimisation per schema |
| Secrets | AWS Secrets Manager; no secrets in images, environment files committed to git, or mobile bundles (the mobile app holds only the Supabase anon key and public API URLs) |
| Mobile (OWASP MASVS) | Tokens in Keystore/Keychain; TLS with certificate transparency checks; no sensitive data in logs or screenshots of exam screens (`FLAG_SECURE` on Android mock-exam screens); obfuscation via Hermes bytecode; jailbreak/root signals recorded, not blocked |
| Supply chain | Dependabot/Renovate; `pip-audit`, `npm audit`, Trivy; signed images; SBOMs; GitHub branch protection with required reviews |
| AI | Section 7.7 guardrails; providers under no-training terms; PII stripping; no function-calling with side effects at MVP |
| Payments | No card or UPI data stored; webhook signatures; amount and currency checks against `billing.plan_prices` before granting entitlements |

### 11.3 Privacy engineering (DPDP Act 2023 and Rules 2025)

| Requirement | Implementation |
|---|---|
| Notice and consent in plain language | `identity.consents` is versioned and append-only; the consent gate (section 5.5) |
| Purpose limitation | Each schema documents its purposes; sponsor sharing and model-improvement use need separate consents (ACC-FR-06) |
| Withdrawal as easy as consent | `PUT /v1/me/consents/{type}`; withdrawal events trigger purges (for example voice recordings deleted within 24 h) |
| Data-principal rights | Export (`POST /me/export`, ≤ 72 h) and deletion (section 13.8) |
| Retention | Section 6.6 and section 8.1 lifecycles; scheduled purge jobs with audit entries |
| Breach readiness | Incident-response runbook with notification steps and timelines per the DPDP Rules; logging sufficient to scope a breach |
| Children | Adults only at MVP; the 18+ gate; no age-inference features |
| Cross-border transfer | Primary data in India; AI vendors outside India only under contract, minimised payloads, and as permitted by any government restriction lists (reviewed quarterly) |

### 11.4 Rate limits (initial; tuned after load tests)

| Route class | Limit per user | Limit per IP |
|---|---|---|
| OTP send (via Supabase hook) | 3 per 15 min | 10 per hour |
| General reads | 300 per min | 600 per min |
| Practice writes and sync | 120 per min | 300 per min |
| AI tasks (writing, speaking, tutor) | 20 per min, plus allowances | 60 per min |
| Admin writes | 120 per min | — |
| Webhooks | Provider IP allow-lists where available | — |

### 11.5 Security operations

- Independent penetration test before launch and annually; mobile app assessment against MASVS.
- A vulnerability disclosure page (`security.txt`).
- Quarterly access reviews for staff roles, sponsor access and AWS IAM.
- Audit-log alerts for: role grants, price changes, bulk exports, refunds above a threshold, sponsor CSV exports.

---

## 12. Scalability strategy

### 12.1 Capacity model (planning assumptions)

The PRD target (X-NFR-20) is **5,000 concurrent learners and 500 concurrent voice sessions**.

| Workload | Assumption | Derived load |
|---|---|---|
| API requests | An active learner makes about 1 request every 8 s (lesson activities, sync, reads) | About 625 requests per second steady; plan for 1,500 rps bursts |
| Practice writes | 40% of requests | About 250 writes per second into partitioned tables |
| Writing feedback jobs | 5% of active learners submit within a 10-minute peak window | About 0.4 jobs per second; each job 3–4 LLM calls |
| Tutor messages | 15% of active learners in tutor chat, one message per 30 s | About 25 streaming sessions starting per second; ~750 open SSE streams |
| Voice | 500 concurrent push-to-talk sessions, one turn every 20 s | About 25 ASR + LLM + TTS turns per second |

### 12.2 Scaling levers by tier

| Tier | Lever |
|---|---|
| Edge | CloudFront caching of static assets, media and public pages; HTML for personalised pages never cached |
| API | Stateless; horizontal autoscaling on CPU and requests per target. An async worker process handles many concurrent SSE streams; streams are relayed with backpressure, and long-lived connections are limited per task |
| Workers | Independent ECS services per queue so AI spikes never starve compliance or media jobs; scale on queue depth and age |
| AI providers | Per-provider concurrency and tokens-per-minute budgets in Redis; requests above budget wait briefly or fall back to the secondary provider; enterprise rate-limit increases negotiated before launch |
| Database | Supavisor transaction pooling; indexes from `pg_stat_statements` reviews; monthly partitions; batching of sync inserts (`COPY`-style multi-row inserts); a **read replica** for analytics, Metabase and sponsor dashboards; vertical scaling of the primary first |
| Redis | Separate logical databases for cache and broker, with eviction allowed only on the cache instance; move the broker to its own node when queue traffic grows |
| Content | Immutable, CDN-served packs; the API serves manifests only |

### 12.3 Load testing

- k6 scripts per flow (sign-in, lesson session, sync storm after reconnect, mock exam start, writing submission, tutor streaming, voice turn) with recorded provider stubs, plus a smaller run against real providers to measure their latency and rate limits.
- Pass criteria: X-NFR-01/02 latencies at 5,000 virtual learners and 500 voice sessions, with error rate < 0.5%.
- Run before the closed beta and before each release that changes hot paths.

### 12.4 Cost scaling

AI is the dominant variable cost. The architecture contains it through allowances (section 7.10), caching of deterministic tasks, cheaper eval-approved models for high-volume steps (explanations), text-first voice (push-to-talk rather than full-duplex), and per-plan cost alarms. Infrastructure cost grows roughly linearly with API and worker tasks; the database is the main step-cost item (compute tier upgrades).

### 12.5 Evolving the modular monolith

Modules are extracted **only** when a trigger is met, not by default:

| Candidate | Trigger for extraction | Path |
|---|---|---|
| AI and speech workers | Already a separate process; extract as a separate deployable when the AI release cadence or scaling diverges from the API (for example self-hosted ASR on GPUs) | Move `ai` and `speech` tasks to their own image; the gateway becomes an internal HTTP service with the same interfaces |
| Analytics ingestion | Event volume above about 2,000 per second or Postgres write pressure | Send events to Kinesis Data Firehose → S3 → Athena; keep the `/v1/events` contract |
| Billing | Regulatory or team-ownership reasons (separate PCI scope is not expected, because no card data is held) | Extract with its schema; events already go through the outbox |
| Sponsor portal | Large B2B or B2G contracts needing isolated SLAs or data residency | Separate service and read model fed by events |

### 12.6 Multi-region (R2 onward)

- **EU data plane** when marketing to EU residents (X-NFR-10): a separate Supabase project and AWS stack in Frankfurt (eu-central-1) for EU-resident accounts, with the user's home region chosen at sign-up and stored in the JWT. Shared, non-personal content is replicated from the India content master.
- **Disaster recovery for India:** at MVP, backups and infrastructure-as-code allow a rebuild in another region within the RTO. Warm standby in Hyderabad (ap-south-2) is an R2 option if the availability target rises to 99.9% and Supabase supports the region.

---

## 13. Sequence diagrams

### 13.1 Sign-up with phone OTP and consent (ACC-FR-01, 03)

```mermaid
sequenceDiagram
    autonumber
    participant App as Mobile or web client
    participant Auth as Supabase Auth
    participant Hook as Send-SMS hook (API)
    participant SMS as SMS provider (DLT)
    participant API as DeutschAI API
    participant DB as Postgres

    App->>Auth: signInWithOtp(phone)
    Auth->>Hook: send SMS request (signed hook payload)
    Hook->>Hook: verify hook signature, rate limit per number and IP
    Hook->>SMS: send OTP via DLT template
    SMS-->>App: SMS with code
    App->>Auth: verifyOtp(phone, code)
    Auth-->>App: access token (JWT) + refresh token
    App->>API: GET /v1/me (Bearer JWT)
    API->>API: verify JWT with JWKS
    API->>DB: create identity.profiles if missing
    API-->>App: 200 profile, consent_status = required
    App->>App: show 18+ confirmation and notice in UI language
    App->>API: POST /v1/me/consents (age_18_plus, notice_version, toggles)
    API->>DB: insert consents (append-only) + audit + outbox event
    API-->>App: 201 consents recorded
    Note over App,API: Learning endpoints return 403 consent_required until this step completes
```

### 13.2 Writing feedback pipeline (WRT-FR-01 to 09)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as API (writing)
    participant BIL as billing (in-process)
    participant DB as Postgres
    participant Q as Redis (broker, pub/sub)
    participant W as Worker (ai-interactive)
    participant GW as AI gateway
    participant LLM as Providers (OpenAI or Gemini)

    C->>API: POST /v1/writing/submissions (Idempotency-Key)
    API->>BIL: check allowance writing_corrections
    BIL-->>API: ok, remaining 41
    API->>DB: insert submission, version, ai.jobs(queued), outbox
    API->>Q: enqueue job id
    API-->>C: 202 job id + events_url
    C->>API: GET /v1/ai-jobs/{id}/events (SSE)
    API->>Q: subscribe job channel
    W->>Q: take job
    W->>DB: job running
    W->>GW: run writing.extract_edits
    GW->>LLM: structured request (minimal edits)
    LLM-->>GW: EditList JSON
    GW->>GW: validate schema, moderation, trace
    W->>Q: publish partial edits
    Q-->>API: partial
    API-->>C: event partial (edits)
    W->>GW: run writing.explain_edits (retrieved grammar topics, learner L1)
    GW->>LLM: explanations request
    LLM-->>GW: explanations
    W->>GW: run writing.verify_explanations
    GW->>LLM: verification request (other model family)
    LLM-->>GW: verdicts
    alt verdict inconsistent or unsure
        W->>DB: hide item, add to ai.reports review queue
    end
    W->>DB: corrections, rubric scores, error_events, usage ledger, job completed, outbox
    W->>Q: publish completed
    Q-->>API: completed
    API-->>C: event completed (result_url, practice_estimate label)
```

### 13.3 Speaking attempt with confidence gate (SPK-FR-02 to 05)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as API (speech)
    participant S3 as S3 recordings
    participant W as Worker
    participant ASR as Speech-to-text vendor
    participant GW as AI gateway
    participant DB as Postgres

    C->>API: POST /v1/speaking/attempts (task ref)
    API->>DB: allowance check, insert recording row (expires_at = now + 30 days)
    API-->>C: attempt id + presigned PUT URL (5 min, max 5 MB)
    C->>S3: PUT audio (m4a or webm)
    C->>API: POST /v1/speaking/attempts/{id}/complete
    API->>S3: HEAD object (exists, size, type)
    API->>DB: ai.jobs queued
    API-->>C: 202 job id (SSE events)
    W->>S3: GET audio
    W->>W: transcode to 16 kHz mono
    W->>GW: speech.transcribe_de
    GW->>ASR: transcribe with word timestamps and confidences
    ASR-->>GW: transcript + word confidences
    alt overall or key-segment confidence below threshold
        W-->>C: event needs_confirmation (transcript, low-confidence words marked)
        C->>API: POST confirm-transcript (edited or re-record)
    end
    W->>GW: speaking.assess (transcript, blueprint task, level)
    GW-->>W: task completion, grammar, vocabulary (structured)
    W->>W: compute fluency metrics from timestamps
    W->>W: apply fairness flag for L1 group (suppress scores if gated)
    W->>DB: feedback, usage ledger (audio seconds), job completed
    W-->>C: event completed (feedback, practice_estimate label)
```

### 13.4 Tutor chat turn (TUT-FR-01 to 09)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as API (tutor)
    participant GW as AI gateway
    participant BIL as billing
    participant PG as Postgres + pgvector
    participant LLM as Provider (streaming)

    C->>API: POST /v1/tutor/sessions/{id}/messages (SSE)
    API->>BIL: allowance check (free-tier message cap or voice seconds)
    API->>GW: tutor.chat(session, message, ctx)
    GW->>GW: input moderation and injection checks
    GW->>PG: learner context (level, route, top errors) + retrieve approved grammar passages
    GW->>LLM: stream request (system policy, level, L1, scaffolding rules)
    loop tokens
        LLM-->>GW: token chunk
        GW-->>API: chunk
        API-->>C: event token
    end
    GW->>GW: output moderation, level check, answer-leak check
    alt check fails
        API-->>C: event replace (safe fallback message)
    end
    GW->>PG: ai.calls + usage ledger
    API->>PG: tutor.messages (with prompt and model versions)
    API-->>C: event done (usage, grounding topics)
```

### 13.5 Offline lesson and sync (X-NFR-04)

```mermaid
sequenceDiagram
    autonumber
    participant U as Learner
    participant M as Mobile app
    participant L as SQLite (outbox, content)
    participant API as API (practice)
    participant DB as Postgres

    Note over M,L: Unit pack downloaded earlier and verified (sha256 + signed manifest)
    U->>M: complete drills offline
    M->>L: write progress events (UUIDv7 ids) to outbox
    M->>M: update local mastery and SRS view optimistically
    Note over M: Connection restored
    M->>API: POST /v1/sync/events (batch of up to 200, Idempotency-Key)
    API->>DB: insert sync_events ON CONFLICT DO NOTHING
    API->>DB: apply events (monotonic completions, SRS recompute), outbox events
    API-->>M: accepted, duplicates, rejected, server_cursor
    M->>L: remove acknowledged events
    M->>API: GET /v1/sync/state?since=cursor
    API-->>M: changes from other devices, due SRS items
    M->>L: merge server state
```

### 13.6 Purchases and entitlements (SUB-FR-03, 04, 06)

```mermaid
sequenceDiagram
    autonumber
    participant W as Web client
    participant M as Android app
    participant API as API (billing)
    participant RZ as Razorpay
    participant RC as RevenueCat
    participant GP as Google Play Billing
    participant DB as Postgres

    rect rgb(240, 240, 240)
    Note over W,RZ: Web purchase (UPI, card, net banking)
    W->>API: POST /v1/billing/web/checkout (plan, Idempotency-Key)
    API->>RZ: create order or subscription
    API-->>W: checkout parameters
    W->>RZ: hosted checkout (UPI AutoPay mandate for subscriptions)
    RZ-->>API: webhook payment.captured or subscription.activated (HMAC signed)
    API->>DB: store payment_event raw, then grant entitlement idempotently
    end

    rect rgb(230, 240, 250)
    Note over M,RC: Android in-app purchase
    M->>RC: purchase(package) via react-native-purchases
    RC->>GP: Play Billing flow
    GP-->>RC: purchase token
    RC-->>API: webhook INITIAL_PURCHASE (app_user_id = DeutschAI user id)
    API->>RC: GET subscriber (confirm state)
    API->>DB: payment_event + entitlement (source = play)
    end

    W->>API: GET /v1/me/entitlements
    API-->>W: one entitlement view whatever the channel
    Note over API,DB: Daily reconciliation compares Razorpay and RevenueCat state with entitlements
```

### 13.7 Content publish with two-person review (CMS-FR-04 to 07)

```mermaid
sequenceDiagram
    autonumber
    participant E as Editor (admin app)
    participant R as Reviewer (admin app)
    participant API as API (content)
    participant DB as Postgres
    participant W as Worker (media)
    participant S3 as S3 + CloudFront
    participant AIW as Worker (ai-batch)

    E->>API: POST /v1/admin/content/items/{id}/versions (draft)
    E->>API: POST .../versions/{v}/submit-for-review
    API->>API: validate tags, required translations, blueprint fit
    R->>API: POST .../versions/{v}/approve (aal2)
    API->>API: reject if reviewer is the author or lacks the exam qualification
    API->>DB: version approved, scheduled or published, audit, outbox content.published
    DB-->>W: event content.published
    W->>S3: transcode media variants, build and sign affected packs, upload
    W->>S3: invalidate manifest paths
    DB-->>AIW: event content.published
    AIW->>DB: re-embed approved text into ai.embeddings (pgvector)
    Note over E,S3: Learners see the change within 10 minutes (CMS-NFR-01)
```

### 13.8 Account deletion with undo window (ACC-FR-07)

```mermaid
sequenceDiagram
    autonumber
    participant U as Learner
    participant API as API (identity)
    participant DB as Postgres
    participant B as Beat (scheduler)
    participant W as Worker (compliance)
    participant S3 as S3
    participant LF as Langfuse
    participant SA as Supabase Auth admin API

    U->>API: POST /v1/me/deletion (confirm)
    API->>DB: deletion_requests (execute_after = now + 7 days), profile soft-deleted, sessions revoked
    API-->>U: 202 with undo deadline
    opt within 7 days
        U->>API: DELETE /v1/me/deletion (undo)
        API->>DB: restore profile
    end
    B->>W: run deletion executor (every 15 min)
    W->>DB: for each module: delete user rows (registered per-module deleters)
    W->>S3: delete user prefixes (recordings, exports)
    W->>LF: delete traces for the user's pseudonymous id
    W->>SA: delete auth user
    W->>DB: mark request completed (keep a minimal tombstone: hashed id, date)
    Note over W,DB: Payment and invoice records required by tax law are retained in a restricted table without learning data
```

### 13.9 Sponsor code redemption and consented sharing (B2B-FR-02 to 07)

```mermaid
sequenceDiagram
    autonumber
    participant L as Learner app
    participant API as API (sponsor)
    participant DB as Postgres
    participant SP as Sponsor manager (web)

    L->>API: POST /v1/sponsor/codes/redeem (code)
    API->>DB: validate code, seat available, create redemption + sponsored entitlement
    API-->>L: redeemed, sharing choice required (lists exactly what would be shared)
    L->>API: PUT /v1/me/sponsor-sharing/{sponsor_id} (on or off)
    API->>DB: share_consents row (versioned), audit
    SP->>API: GET /v1/sponsor/{id}/roster (aal2)
    API->>DB: query joined through active share_consents only
    API-->>SP: consented learners + aggregate seat counts
    L->>API: PUT /v1/me/sponsor-sharing/{sponsor_id} (off)
    API->>DB: revoke consent, invalidate sponsor read cache
    Note over SP,API: The learner disappears from named roster views within 15 minutes, in practice immediately
```

---

## 14. Requirements traceability

| PRD requirement | Architectural mechanism | Section |
|---|---|---|
| X-NFR-01 Performance (non-AI ≤ 2 s) | CDN, content packs, TanStack Query caches, p90 ≤ 300 ms server SLO, mobile performance budgets | 2.3, 4.2, 10.5 |
| X-NFR-02 AI latency | SSE streaming; `ai-interactive` queue with age-based scaling; progressive partial results; first-sentence TTS streaming | 7.5, 7.8, 13.2–13.4 |
| X-NFR-03 Availability | Multi-AZ ECS, ALB, ElastiCache replica, Supabase PITR, blue/green deploys, provider fallbacks | 10.2, 10.4, 7.4 |
| X-NFR-04 Offline | Signed content packs; SQLite/IndexedDB outbox; idempotent sync | 4.3, 4.4, 13.5 |
| X-NFR-05 Devices | Expo targets; web browser matrix in CI | 4, TECH_STACK |
| X-NFR-06 App size and data | No bundled media; audio variants; data-saver mode | 4.2, 8.4 |
| X-NFR-07 Accessibility | Radix primitives, axe in CI, platform accessibility APIs, transcripts | 2.3, 4.2 |
| X-NFR-08 Localisation | `packages/i18n` ICU messages; translations per content field | 2.3, 6.2 |
| X-NFR-09 DPDP | Consent gate, versioned consents, purges, export and deletion | 5.5, 11.3, 13.8 |
| X-NFR-11 Voice data | 30-day S3 lifecycle, consent-driven deletion, separate KMS key | 8.1 |
| X-NFR-12 Security | Section 11 controls; ASVS L2; MASVS | 11 |
| X-NFR-13 AI transparency | API-attached AI labels; `practice_estimate` label from the exams module | 7.7, 9.4 |
| X-NFR-14 Non-affiliation | Rendered from remote-config copy on every exam screen; claims copy reviewed in CMS | 2.5, 10.4 |
| X-NFR-15 AI quality gates | Evaluation harness in CI; router refuses unevaluated combinations; canaries | 7.4, 7.9 |
| X-NFR-16 AI cost | Allowance pre-checks, usage ledger, budgets, cheaper-model routing, caching | 7.10 |
| X-NFR-17 Content safety | Input and output moderation; topic boundaries | 7.7 |
| X-NFR-18 Observability | Correlation IDs, problem+json, OpenTelemetry, Sentry | 3.5, 10.5 |
| X-NFR-19 Analytics consent | First-party events, consent-aware client SDK wrapper, no ad SDKs | 9.3, TECH_STACK |
| X-NFR-20 Scalability | Capacity model, autoscaling, provider budgets, load tests | 12 |
| EXM-FR-11 Calibration rule | `exams.calibration_models` + monthly recalibration job; label switching in the API | 3.8, 6.2 |
| CMS-FR-04 Two-person review | Enforced in the content service, not only the UI | 2.5, 13.7 |
| B2B-FR-03/06/07 Consent-scoped sponsor views | Policy layer joins through `share_consents`; tests for leakage | 5.4, 13.9 |
| SUB-FR-06 Cross-channel entitlements | One `billing.entitlements` record fed by Razorpay and RevenueCat webhooks | 13.6 |

## 15. Open technical questions

| ID | Question | Owner | Needed by |
|---|---|---|---|
| OQ-T01 | Which speech-to-text vendor meets the PRD's word-error-rate and fairness targets on Indian-accented German, and which of them returns per-word confidence (PRD OQ-04)? The Stage 0 pilot recordings are the benchmark set | AI engineering | Before the speaking pipeline build |
| OQ-T02 | Which text models pass the writing and tutor gold sets at acceptable cost? (The routing table names no models until evaluations exist) | AI engineering | Before MVP feature freeze |
| OQ-T03 | Provider data terms: confirm no-training, retention settings and processing regions for each AI vendor; record in the data-processing register | Legal + engineering | Before any learner data reaches a vendor |
| OQ-T04 | Supabase plan features in the Mumbai region: PITR, read replicas, network restrictions, `pg_partman` availability, asymmetric JWT keys, custom access token hook and Send-SMS hook | Platform engineering | Week 1 of the build |
| OQ-T05 | Langfuse self-hosting effort (its v3 architecture needs ClickHouse and object storage) versus Langfuse Cloud under a data-processing agreement | Platform engineering | Before AI tracing goes live |
| OQ-T06 | Google Play billing in India: Play Billing only, or user-choice billing; impact on RevenueCat configuration and fees (PRD OQ-08) | Product + legal | Before billing build |
| OQ-T07 | Observability backend selection (Grafana Cloud, Honeycomb or another OTLP backend), based on India-region data and cost | Platform engineering | Before staging |
| OQ-T08 | Web offline scope: confirm with product that web offline covers lessons, drills and vocabulary only | Product | Before web build |
