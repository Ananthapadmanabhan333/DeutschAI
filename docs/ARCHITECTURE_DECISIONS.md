# DeutschAI — Architecture Decision Records

**Companion to:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) and [TECH_STACK.md](TECH_STACK.md)
**Date:** 3 December 2026
**Default status:** all records are **Proposed**. They become **Accepted** at the architecture review that follows a "go" or "change" decision at the validation gate (5 March 2027).
**Deciders (unless stated otherwise):** CTO / principal architect, founders, security lead.

Each record follows the same format: context, decision, options considered (with complexity, cost, scalability and team familiarity), trade-offs, consequences and action items. A record is never edited after it is accepted; it is superseded by a new record that links back to it.

## Index

| ADR | Title | Area |
|---|---|---|
| [001](#adr-001-modular-monolith-backend) | Modular monolith backend in FastAPI | Backend |
| [002](#adr-002-monorepo-with-turborepo-pnpm-and-uv) | Monorepo with Turborepo, pnpm and uv | Repository |
| [003](#adr-003-supabase-for-managed-postgres-and-authentication) | Supabase for managed Postgres and authentication | Data, identity |
| [004](#adr-004-the-api-is-the-only-data-access-path) | The API is the only data access path | Data, security |
| [005](#adr-005-aws-ap-south-1-with-containers-on-ecs-fargate) | AWS ap-south-1 with containers on ECS Fargate | Hosting |
| [006](#adr-006-s3-and-cloudfront-for-media-packs-and-recordings) | S3 and CloudFront for media, packs and recordings | Storage |
| [007](#adr-007-redis-is-never-a-source-of-truth) | Redis is never a source of truth | Data |
| [008](#adr-008-celery-with-a-postgres-backed-job-record-and-transactional-outbox) | Celery with a Postgres-backed job record and transactional outbox | Backend |
| [009](#adr-009-a-thin-in-house-ai-provider-abstraction) | A thin in-house AI provider abstraction | AI |
| [010](#adr-010-writing-correction-as-a-verified-multi-step-pipeline) | Writing correction as a verified multi-step pipeline | AI |
| [011](#adr-011-speech-vendor-chosen-by-benchmark-confidence-gated-scoring) | Speech vendor chosen by benchmark; confidence-gated scoring | AI |
| [012](#adr-012-prompt-registry-evaluation-release-gate-and-langfuse) | Prompt registry, evaluation release gate and Langfuse | AI |
| [013](#adr-013-rest-with-openapi-31-a-generated-typescript-client-and-sse) | REST with OpenAPI 3.1, a generated TypeScript client and SSE | API |
| [014](#adr-014-event-based-offline-sync) | Event-based offline sync | Mobile, web |
| [015](#adr-015-razorpay-for-web-revenuecat-for-stores-one-entitlement-service) | Razorpay for web, RevenueCat for stores, one entitlement service | Billing |
| [016](#adr-016-expo-with-development-builds-expo-router-and-eas) | Expo with development builds, Expo Router and EAS | Mobile |
| [017](#adr-017-nextjs-app-router-separate-admin-app-self-hosted-containers) | Next.js App Router, separate admin app, self-hosted containers | Web |
| [018](#adr-018-terraform-and-github-actions-with-one-aws-account-per-environment) | Terraform and GitHub Actions with one AWS account per environment | Delivery |
| [019](#adr-019-opentelemetry-and-sentry-with-a-vendor-neutral-backend) | OpenTelemetry and Sentry with a vendor-neutral backend | Operations |
| [020](#adr-020-first-party-product-analytics) | First-party product analytics | Analytics |
| [021](#adr-021-pgvector-for-retrieval) | pgvector for retrieval | AI, data |
| [022](#adr-022-india-data-residency-and-ai-vendor-data-controls) | India data residency and AI vendor data controls | Compliance |
| [023](#adr-023-alembic-owns-application-schemas-expandcontract-migrations) | Alembic owns application schemas; expand–contract migrations | Data |
| [024](#adr-024-in-house-feature-flags-and-remote-config-at-mvp) | In-house feature flags and remote config at MVP | Platform |

---

## ADR-001: Modular monolith backend

**Status:** Proposed · **Date:** 2026-12-03

### Context
The PRD defines 16 product modules and a large MVP. The team at launch is small (an estimated 4–8 engineers). The brief asks for a modular monolith initially. The AI workload scales differently from the rest of the system, and some modules (AI, analytics, billing) may later need independent scaling or ownership.

### Decision
Build one FastAPI codebase (`backend/`) with 14 backend modules plus a shared `platform` kernel. Each module owns a Postgres schema, exposes a public Python service interface and publishes domain events. The same image runs as `api`, `worker` and `beat`. Module boundaries are enforced in CI with `import-linter` and schema-ownership tests.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Modular monolith (chosen)** | Low–medium | Low | Good: horizontal API scaling plus separately scaled worker queues | High | One deploy, one transaction boundary, easy refactoring, cheap to run | Needs discipline to keep boundaries; one bad deploy affects everything |
| B. Microservices from day one | High | High (more infra, on-call, network costs) | Very good per service | Medium | Independent scaling and deploys | Premature for a small team; distributed transactions; slower delivery |
| C. Unstructured monolith | Low | Low | Fair | High | Fastest start | Boundaries erode; extraction later becomes a rewrite |

### Trade-off analysis
The main scaling difference (AI work) is handled by running workers as separate ECS services from the same image, which gives most of the benefit of a separate AI service without network boundaries. Enforced module boundaries keep the option to extract later (SYSTEM_ARCHITECTURE section 12.5).

### Consequences
- Easier: cross-module transactions, refactoring, local development, a single API contract.
- Harder: preventing coupling (needs CI rules); release coordination as the team grows.
- Revisit: when a module meets an extraction trigger (section 12.5) or the team exceeds about 3 squads.

### Exceptions (phase 16)
Two cross-cutting operations read every module's tables from the shared metadata instead of
through `public.py`: deleting a user (database cascade) and the learner data export
(`ops/export.py`). Both must cover every table, including ones added later, so they can't rely on
each module remembering to expose them. The audit log hooks into the request's database session
for the same reason ([OPERATIONS.md](OPERATIONS.md)).

### Action items
1. [ ] Create the module skeletons and `import-linter` contracts in the first sprint.
2. [ ] Add the schema-ownership test to CI.
3. [ ] Write a one-page module-authoring guide.

---

## ADR-002: Monorepo with Turborepo, pnpm and uv

**Status:** Proposed · **Date:** 2026-12-03

### Context
Three TypeScript apps (learner web, admin, mobile) share types, the API client, design tokens and translations. The Python backend generates the OpenAPI contract the TypeScript apps consume. Contract drift between backend and clients is a key risk.

### Decision
A single repository: `apps/web`, `apps/admin`, `apps/mobile`, `backend/`, `packages/{api-client, logger, tsconfig}` (more shared packages such as `domain`, `design-tokens` and `i18n` are added as features need them), `infrastructure/` (Docker, Supabase CLI config, Terraform), `docs/`. TypeScript workspaces use **pnpm** with **Turborepo** for task orchestration and caching. Python uses **uv**. CI regenerates the API client from the OpenAPI schema and fails on drift.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Single monorepo (chosen)** | Medium | Low | Good up to dozens of engineers | High | Atomic changes across API and clients; shared tooling | CI must be path-aware to stay fast |
| B. Polyrepo (backend, web, mobile) | Low per repo | Low | Good | High | Independent pipelines | Contract drift; cross-repo changes are slow |
| C. Nx monorepo | Medium–high | Low | Very good | Medium | Rich generators and graph tooling | More configuration than needed now |

### Trade-off analysis
The value of atomic "API + client" changes outweighs the cost of path-aware CI. Turborepo is simpler than Nx for this size; Python stays outside the JavaScript task graph but is invoked by Turborepo tasks.

### Consequences
- Easier: contract consistency, shared design tokens and i18n, one review for end-to-end changes.
- Harder: mobile native builds need EAS-specific handling inside a monorepo (Metro configuration for workspaces).
- Revisit: if build times exceed 15 minutes on average despite caching.

### Action items
1. [ ] Set up pnpm workspaces, Turborepo remote cache and uv workspace.
2. [ ] Add the OpenAPI-drift check to CI.

---

## ADR-003: Supabase for managed Postgres and authentication

**Status:** Proposed · **Date:** 2026-12-03

### Context
The brief specifies PostgreSQL and Supabase. The product needs phone OTP (India), Google and Apple sign-in, MFA for staff, and a managed Postgres with point-in-time recovery, in an Indian region to keep primary data in India (ADR-022).

### Decision
Use **Supabase** for **managed Postgres** (application schemas, pgvector) and **Supabase Auth** (phone OTP via a Send-SMS hook to an Indian DLT-registered provider, Google, Apple, TOTP MFA, asymmetric JWT signing keys, custom access-token hook for roles). Use the Mumbai region. Do **not** use Supabase Storage, Edge Functions, Realtime or the auto-generated data APIs for application data (ADR-004, ADR-006).

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Supabase Postgres + Auth (chosen)** | Low | Medium (plan + compute + PITR add-ons) | Good: vertical compute, read replicas, pooler | Medium–high | Auth and Postgres integrated; JWT/JWKS; hooks for custom SMS and claims | Vendor-specific auth; some features vary by plan and region |
| B. AWS RDS/Aurora + Amazon Cognito | Medium–high | Medium | Very good | Medium | Everything in one AWS account | Cognito's developer experience for phone OTP and custom flows is weaker; more glue code |
| C. RDS + self-built auth | High | Medium | Good | Medium | Full control | Security-critical code to build and maintain |
| D. Supabase for everything (Storage, Realtime, data APIs) | Low at first | Medium | Medium | Medium | Fastest prototype | Business logic leaks into clients and RLS; conflicts with AI gateway and metering needs |

### Trade-off analysis
Supabase gives managed Postgres plus a credible auth system quickly. Restricting it to Postgres and Auth limits lock-in: Postgres is portable, and auth can be migrated (user export, JWT verification is standard) if needed.

### Consequences
- Easier: OTP sign-in, social logins, MFA, JWT verification via JWKS, PITR.
- Harder: transaction-mode pooling needs `asyncpg` statement caching disabled; Supabase-managed schemas must never be altered by Alembic; feature availability must be confirmed per region and plan (SYSTEM_ARCHITECTURE OQ-T04).
- Revisit: if regional features (read replicas, network restrictions) are missing in Mumbai, or if costs outgrow RDS by a wide margin at scale.

### Action items
1. [ ] Confirm Mumbai-region features and plan (OQ-T04).
2. [ ] Implement the Send-SMS hook and custom access-token hook in the API.
3. [ ] Configure asymmetric JWT keys and the JWKS cache.

---

## ADR-004: The API is the only data access path

**Status:** Proposed · **Date:** 2026-12-03

### Context
Supabase lets clients query Postgres directly through PostgREST with Row-Level Security. DeutschAI's core operations (AI metering, consent gates, two-person review, sponsor consent scoping, exam timing) need server-side logic and auditing.

### Decision
All clients use the FastAPI API only. Application schemas are not exposed through Supabase's data APIs. RLS is **enabled with deny-all policies** on every application table as defence in depth. The API connects with dedicated database roles (`app_api`, `app_migrator`, `app_readonly` for analytics).

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. API-only access, RLS deny-all (chosen)** | Medium | Low | Good | High | One place for business rules, metering, audit; simpler security review | All features need API endpoints |
| B. Direct client access with RLS policies | Low for CRUD | Low | Good | Medium | Less backend code for simple reads | Rules split between SQL policies and the API; hard to meter, audit and test |
| C. Hybrid (reads direct, writes via API) | Medium–high | Low | Good | Medium | Faster simple reads | Two security models to maintain |

### Consequences
- Easier: consistent authorisation, observability and contracts.
- Harder: slightly more backend work for simple reads.
- Revisit: never for personal data; possibly for public, non-personal content if it reduces load (CDN is preferred).

### Action items
1. [ ] Remove application schemas from Supabase's exposed schemas; add a CI check.
2. [ ] Add a migration helper that enables RLS with deny-all on every new table.

---

## ADR-005: AWS ap-south-1 with containers on ECS Fargate

**Status:** Proposed · **Date:** 2026-12-03

### Context
The brief allows AWS or an equivalent. Users are in India; primary data should stay there. The team is small and should not operate Kubernetes. Docker is required.

### Decision
Host compute in **AWS Mumbai (ap-south-1)**: **ECS Fargate** services for `api`, workers, `beat`, `web`, `admin`, Langfuse and Metabase, behind an ALB and CloudFront with AWS WAF. ElastiCache for Redis/Valkey, S3, KMS, Secrets Manager, Route 53.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. ECS Fargate (chosen)** | Low–medium | Medium | Good autoscaling per service | High | No cluster management; fits Docker; IAM per task | Less portable than Kubernetes; Fargate premium over EC2 |
| B. EKS (Kubernetes) | High | Medium–high | Very good | Medium | Portable; rich ecosystem | Operational overhead not justified at this size |
| C. Lambda / serverless for the API | Medium | Low at low traffic | Good | Medium | Scale to zero | SSE streaming, long AI calls and Celery workers fit poorly; cold starts |
| D. Another cloud (GCP Mumbai) | Medium | Similar | Good | Medium | Close to Gemini | Team and brief lean to AWS; no decisive advantage |

### Consequences
- Easier: Docker-native deploys, blue/green with CodeDeploy, per-service scaling.
- Harder: some cost premium; vendor coupling to AWS primitives (mitigated by Terraform modules and containers).
- Revisit: move steady-state workloads to EC2-backed ECS capacity providers or Savings Plans once usage is stable.

### Action items
1. [ ] Terraform modules for network, ECS services, ALB, CloudFront and WAF.
2. [ ] Blue/green deployment for the API service.

---

## ADR-006: S3 and CloudFront for media, packs and recordings

**Status:** Proposed · **Date:** 2026-12-03

### Context
The product stores reviewed lesson media, signed content packs, learner voice recordings (≤ 30 days by default, PRD X-NFR-11), exports and backups. It needs lifecycle rules, KMS keys per data class, CDN delivery and signed URLs.

### Decision
Use **S3** with separate buckets per data class, **SSE-KMS**, lifecycle rules and Block Public Access, fronted by **CloudFront** with Origin Access Control and signed URLs. Supabase Storage is not used.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. S3 + CloudFront (chosen)** | Low | Low | Very high | High | Fine-grained lifecycle and KMS per bucket; Object Lock for backups; mature CDN | AWS-specific APIs (abstracted in `platform.storage`) |
| B. Supabase Storage | Low | Low–medium | Good | Medium | Integrated with Supabase Auth | Less control over lifecycle per data class and KMS keys; data in a second provider's storage |
| C. Cloudflare R2 + CDN | Low | Low egress | Very high | Medium | Cheap egress | Another vendor; no in-VPC access for workers |

### Consequences
- Easier: retention compliance (lifecycle), cost-efficient media delivery, presigned direct uploads.
- Harder: none significant.

### Action items
1. [ ] Bucket Terraform modules with lifecycle and KMS policies.
2. [ ] `platform.storage` helper for presigned uploads with content-type and size conditions.

### Phase 12 update (4 December 2026)
Listening recordings are delivered **through the API for now**: `GET /v1/media/audio/{id}`
with an HMAC-signed, expiring link (`DEUTSCHAI_MEDIA_SIGNING_KEY`), Range requests, ETags and
`Cache-Control: private, immutable`. Links are stable for an hour so browsers can cache them.
Uploads go through the API too (multipart, 30 MB limit), because the API must decode each
file to check it and read its length. The bucket (`content-audio`) is separate from learner
recordings (`speech-audio`), as decided above. Locally both use the Supabase stack's S3
endpoint through `platform.storage`; nothing depends on Supabase-specific storage APIs.

Still to do before production: CloudFront in front of the media route (or CloudFront signed
URLs replacing the API's links), so audio traffic doesn't load the API processes, and
presigned uploads if recordings grow beyond the API's upload limit.

### Phase 13 update (4 December 2026)
Exam listening texts are content-audio recordings with `purpose = exam`, served through the same
signed links. They may use computer-generated voices (the owner's decision for exam practice,
labelled on every screen); lesson audio stays human-recorded (PRD CRS-NFR-02), and lessons can't
use exam recordings. In a running mock the API gives a recording's link only after counting the
play; because the link stays valid for hours, the play limit is a practice rule, not access
control. Exam blueprints are versioned files reviewed like code rather than database rows
edited in the CMS (PRD CMS-FR-08 asks for a blueprint editor): formats change rarely, a change
needs checking against the certifier's materials, and every attempt records the blueprint
version it was scored on. Exam papers are database content with the normal review workflow.

---

## ADR-007: Redis is never a source of truth

**Status:** Proposed · **Date:** 2026-12-03

### Context
Redis is required by the brief. It is useful for caching, rate limiting, the job broker, SSE fan-out and circuit breakers. Using it for durable state would risk data loss during failover.

### Decision
Use **ElastiCache (Redis OSS or Valkey)** with a replica and automatic failover for: cache (with TTLs), token-bucket rate limits, the Celery broker, pub/sub for SSE progress, circuit-breaker and provider-budget counters, and the JWKS cache. **Every durable fact lives in Postgres.** Cache and broker use separate logical databases; eviction is allowed only for the cache.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Redis for ephemeral roles only (chosen)** | Low | Low | High | High | Simple; failure is degradation, not data loss | Some duplication (job state in Postgres and broker) |
| B. Redis as primary store for sessions, streaks, counters | Low | Low | High | High | Very fast | Data-loss risk on failover; harder audits |
| C. No Redis (Postgres for queues, LISTEN/NOTIFY for fan-out) | Medium | Lowest | Medium | Medium | Fewer components | More Postgres load; the brief requires Redis |

### Consequences
- Easier: Redis can be flushed or failed over without business impact.
- Harder: workers must reconcile with Postgres job state (handled by sweepers).

### Action items
1. [ ] Separate cache and broker configuration; `maxmemory-policy` set per role.
2. [ ] Chaos test: Redis failover during a load test.

---

## ADR-008: Celery with a Postgres-backed job record and transactional outbox

**Status:** Proposed · **Date:** 2026-12-03

### Context
Writing and speaking feedback, transcription, content-pack builds, exports, deletion cascades and notifications must run outside the request, survive crashes and retry safely. Cross-module reactions must not be lost or duplicated.

### Decision
Use **Celery** with the Redis broker and named queues (`ai-interactive`, `ai-batch`, `media`, `default`, `compliance`), **Celery beat** for schedules, a **Postgres `jobs` record as the source of truth** for every job, and a **transactional outbox** (`platform.outbox`) for domain events. All tasks are idempotent.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Celery + Postgres job state + outbox (chosen)** | Medium | Low | Good | High (widely known) | Mature retries, routing, beat scheduling; large community | Async support is limited, so tasks bridge to async code; another process type |
| B. Async-native queues (arq, Taskiq, Dramatiq) | Low–medium | Low | Good | Medium | Natural fit for async code | Smaller ecosystems; maintenance and feature maturity vary |
| C. Postgres-backed queue (for example Procrastinate) | Low | Lowest | Medium | Medium | Transactional enqueue; one less moving part | More database load at AI-job volumes |
| D. AWS SQS + Lambda or ECS consumers | Medium | Low | Very high | Medium | Fully managed, durable | Cloud lock-in for core logic; local development is harder |

### Trade-off analysis
Celery's maturity and scheduling outweigh its weaker async story; the bridge is a small, well-tested helper. The Postgres job record removes the durability concern of a Redis broker. If queue volume or durability needs grow, swapping the broker to SQS is possible behind Celery.

### Consequences
- Easier: retries, routing, scheduling, observability of jobs.
- Harder: two places to look for job state (mitigated by treating Postgres as authoritative).
- Revisit: if Celery's async limitations cause measurable worker inefficiency at AI-job volumes, evaluate Taskiq or SQS consumers.

### Action items
1. [ ] Implement `platform.jobs` and `platform.outbox` with sweepers.
2. [ ] `run_async()` bridge with timeouts and OpenTelemetry context propagation.

---

## ADR-009: A thin in-house AI provider abstraction

**Status:** Accepted (text models built 2026-12-04; see [AI_GATEWAY.md](AI_GATEWAY.md)) · **Date:** 2026-12-03

### Context
The brief requires a Gemini/OpenAI provider abstraction. DeutschAI also needs speech-to-text with word confidences, text-to-speech, moderation, embeddings, structured outputs, streaming, per-task routing with fallbacks, metering against learner allowances, evaluation gates and full traceability.

### Decision
Build a **thin capability-based abstraction** inside the `ai` module (`TextModel`, `SpeechToText`, `TextToSpeech`, `Moderation`, `Embeddings`) with **adapters** for OpenAI (`openai` SDK), Google Gemini (`google-genai` SDK) and the chosen speech vendors. A **task router** maps each task to an eval-approved provider, model and prompt version, with fallbacks, timeouts and circuit breakers. Only the `ai` module may import vendor SDKs.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Thin in-house capability layer (chosen)** | Medium | Low | High | High | Exactly the features needed (speech confidences, metering, eval gating); no heavy dependency | We maintain adapters as vendor APIs change |
| B. LiteLLM (library or proxy) | Low–medium | Low | High | Medium | Many providers out of the box; usage tracking | Speech, confidences and eval gating still need custom code; another layer to debug |
| C. LangChain / LlamaIndex | Medium–high | Low | Medium | Medium | Rich building blocks for RAG and agents | Large abstraction surface; frequent breaking changes; harder to reason about prompts |
| D. Single vendor, no abstraction | Low | Low | Medium | High | Simplest | Violates the brief; no fallback; vendor lock-in for quality and price |

### Trade-off analysis
The gateway's value is in DeutschAI-specific behaviour (metering, gates, guardrails), which no library provides. Adapters are small (a few hundred lines each). LiteLLM may still be used **inside** an adapter later if it saves effort, without changing the interfaces.

### Consequences
- Easier: switching models per task by configuration; consistent tracing and cost data.
- Harder: keeping adapters current with vendor SDK changes (covered by contract tests against recorded responses).
- Revisit: if more than three additional providers are needed, reconsider LiteLLM inside the adapter layer.

### Action items
1. [x] Define interfaces and the normalised error model (text models; speech, moderation and embeddings with their features).
2. [x] Build OpenAI and Gemini adapters with recorded-response tests (plus live tests, skipped without keys).
3. [x] Build the task router with configuration validation and the "eval-approved only" rule (no route approved until the evaluation phase).

---

## ADR-010: Writing correction as a verified multi-step pipeline

**Status:** Proposed · **Date:** 2026-12-03 · **Deciders:** CTO, curriculum lead, AI lead

### Context
The research found that one-shot GPT-4 explained only about 60% of German learner errors correctly, while a two-step pipeline (edit extraction, then explanation) reached about 94%. LLMs also tend to over-correct. The PRD requires ≥ 90% explanation accuracy and ≤ 10% over-correction.

### Decision
Implement writing feedback as **extract minimal edits → explain each edit (grounded in reviewed grammar content, in the learner's language) → verify explanation-edit consistency (preferably with a different model family) → rubric scoring for exam tasks**, with structured outputs, deterministic post-processing against over-correction, and routing of inconsistent or uncertain items to human review.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Verified multi-step pipeline (chosen)** | Medium | Medium (3–4 calls per text) | Good (parallel explanation calls) | Medium | Evidence-backed accuracy; partial results stream early; auditable steps | More latency and cost than one call |
| B. Single prompt with JSON output | Low | Low | Good | High | Fast and cheap | Lower accuracy; over-correction harder to control |
| C. Rule-based grammar checker + LLM explanations | High | Low per call | Good | Low | Deterministic for some errors | German rule engines miss many learner errors; large build effort |

### Consequences
- Easier: meeting the accuracy gate; precise "why" for each edit; data for the root-cause engine.
- Harder: latency budget (≤ 15 s p90); cost per text (mitigated by cheaper models for explanations, caching of common explanations).

### Action items
1. [ ] Gold-set harness for the pipeline from Stage 0 pilot texts.
2. [ ] Cost and latency benchmark per step before choosing models.

---

## ADR-011: Speech vendor chosen by benchmark; confidence-gated scoring

**Status:** Proposed · **Date:** 2026-12-03 · **Deciders:** CTO, AI lead, curriculum lead

### Context
No public benchmark exists for Indian-accented German speech recognition. Accent-driven errors would unfairly penalise learners. The PRD requires ≤ 15% word error rate at A2–B1 and a fairness gap ≤ 5 points between first-language groups, and forbids counting low-confidence words as learner errors.

### Decision
Select the speech-to-text vendor **by benchmark** on the consented Stage 0 recordings (Hindi, Malayalam, Tamil and Telugu first languages), requiring **word timestamps and per-word confidence (or a documented proxy)**. Scoring is **confidence-gated**: low-confidence segments trigger repeat or transcript confirmation and are never scored. Voice at MVP is **push-to-talk**; full-duplex realtime voice is deferred to R2.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Benchmark-selected vendor + confidence gate (chosen)** | Medium | Medium | High | Medium | Evidence-based; fair to accents; vendor swappable | Benchmark effort before the build |
| B. Use the LLM vendor's default transcription | Low | Low–medium | High | High | Simplest | Unknown accuracy on Indian-accented German; may lack word confidences |
| C. Self-hosted open-source ASR (for example Whisper variants) | High | GPU cost | Medium | Low | Data stays in our VPC; tunable | GPU operations; still needs benchmarking |
| D. Realtime full-duplex voice at MVP | High | High | Medium | Low | Natural conversation | Cost and latency risk at Indian price points; harder metering |

### Consequences
- Easier: defensible fairness; switching vendors later.
- Harder: an extra confirmation step for some learners; benchmark maintenance.
- Revisit: self-hosted ASR if vendor costs or data terms become unacceptable.

### Action items
1. [ ] Benchmark harness and report by first-language group (OQ-T01).
2. [ ] Per-group feature flag to suppress scores when the fairness gate fails.


### Phase 11 update (4 December 2026)
For the first build the owner chose option C on a CPU: **faster-whisper `small`, self-hosted**,
which gives word timestamps and a per-word probability (the documented proxy for confidence).
It needs no account and keeps recordings on the server. Text-to-speech uses Gemini 3.8 Flash-Lite TTS
through the AI gateway. The confidence gate is built: words below probability 0.45, or split
or merged by the recogniser, are never counted as errors, and unclear recordings are not scored.
On 20 native-speaker clips the word error rate was 2.6%. The benchmark on consented Indian-L1
learner recordings (action item 1) has not been run, so the vendor choice stays provisional and
scores are labelled as practice estimates. See [SPEAKING.md](SPEAKING.md).
---

## ADR-012: Prompt registry, evaluation release gate and Langfuse

**Status:** Proposed · **Date:** 2026-12-03

### Context
The PRD forbids shipping any prompt or model change without passing its evaluation set (X-NFR-15) and requires tracing AI outputs for learner error reports.

### Decision
Keep prompts as **versioned templates in the repository**, registered in `content.prompt_templates` with output schemas. A **CI evaluation job** runs gold sets through the real gateway for every prompt or model change; results are stored and a passing result marks the `(task, prompt version, model)` combination **eligible**. Production routing accepts eligible combinations only, with canary rollout and automatic rollback. **Langfuse** provides tracing, datasets and evaluation scores, self-hosted in the VPC if the operational cost is acceptable (OQ-T05), otherwise Langfuse Cloud under a data-processing agreement.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Repo prompts + CI eval gate + Langfuse (chosen)** | Medium | Low–medium | Good | Medium | Reviewable prompt diffs; enforced gates; good tracing UI | Self-hosting Langfuse needs ClickHouse and object storage |
| B. Prompts edited in a UI at runtime | Low | Low | Good | Medium | Fast iteration by non-engineers | Bypasses review and gates unless heavily controlled |
| C. Custom tracing in Postgres only | Medium | Low | Medium | High | No extra component | No evaluation UI; reinventing tooling |

### Consequences
- Easier: auditability; safe model upgrades; data for every "this looks wrong" report.
- Harder: CI cost for evaluations (run only when prompts, models or gateway code change).

### Action items
1. [ ] Prompt template format and registry sync job.
2. [ ] Evaluation job in CI with threshold configuration per task.
3. [ ] Decide self-hosted vs cloud Langfuse (OQ-T05).

---

## ADR-013: REST with OpenAPI 3.1, a generated TypeScript client and SSE

**Status:** Proposed · **Date:** 2026-12-03

### Context
Three TypeScript clients consume a Python backend. Streaming is needed for tutor tokens and AI-job progress. Mobile clients stay in the field for months, so the contract must be stable and versioned.

### Decision
**REST/JSON** with FastAPI-generated **OpenAPI 3.1** as the source of truth; a **generated TypeScript client** (`openapi-typescript` + `openapi-fetch`); **RFC 9457 problem+json** errors; **SSE** for server-to-client streaming; `/v1` path versioning with `oasdiff` breaking-change checks.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. REST + OpenAPI + SSE (chosen)** | Low | Low | High; CDN-friendly | High | Language-neutral; cacheable; simple streaming | Some over-fetching on complex screens |
| B. GraphQL | Medium–high | Low | High | Medium | Flexible queries | Caching, authorisation per field and cost control are harder |
| C. tRPC | Low | Low | High | Medium | Excellent TypeScript ergonomics | TypeScript-only; backend is Python |
| D. WebSockets for streaming | Medium | Low | Medium | Medium | Bidirectional | Not needed for one-way streams; harder through proxies and on mobile networks |

### Consequences
- Easier: typed clients across apps; contract and fuzz testing.
- Harder: composite screens may need aggregate endpoints (added deliberately per screen).

### Action items
1. [ ] OpenAPI generation, client generation and drift check in CI.
2. [ ] SSE helper on the API with heartbeat events and `Last-Event-ID` resume.

---

## ADR-014: Event-based offline sync

**Status:** Accepted, partly built (phase 14, 2026-12-04) · **Date:** 2026-12-03

Built: the outbox on mobile (SQLite), idempotent batch upload (`POST /v1/sync/events`), applying
events in order through the online services with SRS scheduled from the event time, and
content as versioned chapter packs. Not built: the web outbox (IndexedDB), the cursor-based
download of server changes (devices refetch instead), multi-device tests, and the
event-type registry with JSON schemas (types live in `packages/domain/src/offline.ts` and
`learning/sync.py`). See [OFFLINE.md](OFFLINE.md).

### Context
Learners must complete downloaded lessons, drills and vocabulary reviews offline and sync within 60 s of reconnecting without losing progress (X-NFR-04). Data is mostly append-only learning events.

### Decision
Sync **events, not records**: client-generated UUIDv7 events in a local outbox (SQLite on mobile, IndexedDB on web) uploaded in idempotent batches; server-side merge with monotonic completions and SRS recomputation; a cursor-based download of server changes. Content arrives as signed, immutable packs.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Event outbox + server merge (chosen)** | Medium | Low | High | Medium | Matches the domain (append-only learning events); simple conflict rules; auditable | Custom code on three clients (shared TypeScript package) |
| B. Sync engine products (PowerSync, ElectricSQL and similar) | Medium | Medium (licence or hosting) | High | Low | Generic table sync | Exposes table structures to clients; conflicts with API-only access (ADR-004) |
| C. Record-level sync with last-writer-wins | Low | Low | High | High | Simple | Loses progress when two devices edit; wrong for SRS |

### Consequences
- Easier: no lost progress; idempotency; offline mastery updates.
- Harder: defining event types carefully and versioning them.

### Action items
1. [ ] Event-type registry in `packages/domain` with JSON schemas (types exist; schemas not yet).
2. [ ] Sync property tests: duplicate, out-of-order and resumed-attempt cases have example
   tests; generated (property) and multi-device tests do not exist yet.

---

## ADR-015: Razorpay for web, RevenueCat for stores, one entitlement service

**Status:** Accepted, built in phase 17 (2026-12-05); not yet run against live provider accounts · **Date:** 2026-12-03 · **Deciders:** CTO, founders, finance

### Context
Learners pay on the web (UPI, UPI AutoPay, cards, net banking) and in the Android app (Google Play Billing; Apple in-app purchase from R1.1). Entitlements must work across channels (SUB-FR-06), with honest renewal, cancellation and refund flows.

### Decision
**Razorpay** for web payments and subscriptions; **RevenueCat** to handle Google Play and App Store purchases, receipt validation and store webhooks; DeutschAI's **billing module owns the single entitlement record**, fed by verified webhooks and reconciled daily.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Razorpay + RevenueCat + own entitlements (chosen)** | Medium | Gateway fees + RevenueCat fee above its free tier | High | Medium | Indian payment methods; store receipt handling outsourced; one entitlement model | Two payment integrations; RevenueCat fee |
| B. Direct Play Developer API and App Store Server API integration | High | No middleware fee | High | Low | No extra vendor | Significant receipt and notification handling to build and maintain |
| C. Stripe for web | Medium | Fees | High | Medium | Strong APIs | Indian UPI and recurring-mandate coverage is weaker than Indian gateways for this audience |
| D. RevenueCat for everything including web | Low | Fees | High | Medium | One system | Indian web payment methods not covered in the same way |

### Consequences
- Easier: store compliance; cross-platform entitlements.
- Harder: reconciliation across two providers (daily job); compliance with RBI e-mandate rules handled via the gateway.
- Revisit: replace RevenueCat with direct store APIs if fees become material at scale.

### Implementation note (phase 17)
A local **sandbox gateway** was added beside the two providers: it signs its webhooks like a
gateway, so every flow (purchase, renewal, failed renewal, refund) runs end to end without
provider accounts. Production settings refuse it. See [BILLING.md](BILLING.md).

### Action items
1. [x] Entitlement state machine and webhook processors with replay tests (phase 17).
2. [ ] Confirm Play Billing vs user-choice billing in India (OQ-T06).
3. [ ] Run every flow in Razorpay test mode and through RevenueCat with Play test purchases.

---

## ADR-016: Expo with development builds, Expo Router and EAS

**Status:** Proposed · **Date:** 2026-12-03

### Context
The brief specifies React Native with Expo. The app needs audio recording, secure storage, SQLite, background downloads, push notifications and in-app purchases, and must ship small binaries for mid-range Android phones.

### Decision
Use **Expo (current SDK at project start)** with **development builds** (not Expo Go), **Expo Router**, the New Architecture as supported by the SDK, **Hermes**, and **EAS Build, Submit and Update**. Native modules: `expo-audio`, `expo-sqlite`, `expo-file-system`, `expo-secure-store`, `expo-notifications`, `react-native-purchases`.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Expo with development builds + EAS (chosen)** | Low–medium | EAS plan fees | High | High | Fast iteration; managed native config; OTA JavaScript updates | Some native libraries need config plugins |
| B. Bare React Native | Medium–high | Low | High | Medium | Full native control | More native maintenance; the brief prefers Expo |
| C. Native Kotlin and Swift apps | High | High | High | Low | Best native performance | Two codebases; slower delivery |
| D. Flutter | Medium | Low | High | Low | Strong performance | Different language; no code sharing with the web |

### Consequences
- Easier: one TypeScript codebase for Android and iOS; quick fixes via EAS Update.
- Harder: discipline on OTA updates (never changing payment flows or permissions); store policy compliance.

### Action items
1. [ ] EAS project, build profiles and update channels per environment.
2. [ ] Runtime-version policy and staged-rollout rules.

---

## ADR-017: Next.js App Router, separate admin app, self-hosted containers

**Status:** Proposed · **Date:** 2026-12-03

### Context
The learner web app needs SEO for public pages and fast interactive practice; the admin CMS is internal and security-sensitive. The brief specifies Next.js and AWS hosting.

### Decision
**Next.js App Router** for both apps, as **separate deployments** (`apps/web`, `apps/admin`), built as **standalone Docker images on ECS Fargate** behind CloudFront. The sponsor portal is a role-gated route group in the learner app.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Containers on ECS (chosen)** | Medium | Low–medium | Good | High | Same platform, region and pipeline as the backend; data stays in AWS Mumbai | Some Next.js platform features (image optimisation, ISR) need configuration |
| B. Vercel | Low | Medium–high at scale | Very good | High | Best Next.js experience; preview deployments | Another platform and data processor; server rendering location less controlled |
| C. OpenNext / SST on Lambda | Medium | Low | Good | Medium | Serverless Next.js on AWS | More moving parts; cold starts |
| D. One app for learner and admin | Low | Low | Good | High | Fewer deployments | Admin code in learner bundles; weaker isolation |

### Consequences
- Easier: one hosting model; strict admin isolation.
- Harder: preview environments need our own setup (ECS per pull request, or Vercel previews for non-production only).
- Revisit: Vercel for the marketing site alone if SEO iteration speed becomes important.

### Action items
1. [ ] Standalone build Dockerfiles; CloudFront behaviours for static assets.
2. [ ] Separate CSP and WAF rules for admin.

---

## ADR-018: Terraform and GitHub Actions with one AWS account per environment

**Status:** Proposed · **Date:** 2026-12-03

### Context
Infrastructure must be reproducible, reviewable and auditable; production must be isolated from lower environments.

### Decision
**Terraform** for all AWS infrastructure (and Supabase settings where the provider supports them); **GitHub Actions** with **OIDC federation** to AWS (no long-lived keys); **AWS Organizations** with separate accounts for production, staging, development, shared services (ECR, logging) and backups.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Terraform + GitHub Actions (chosen)** | Medium | Low | High | High | Widely known; multi-provider | State management needed |
| B. AWS CDK | Medium | Low | High | Medium | TypeScript infrastructure code | AWS-only; Supabase not covered |
| C. Pulumi | Medium | Low–medium | High | Low | General-purpose languages | Smaller team familiarity |

### Consequences
- Easier: reviewable infrastructure changes; environment parity.
- Harder: Terraform state hygiene (remote state with locking).

### Action items
1. [ ] Organization and account bootstrap; remote state.
2. [ ] Reusable modules per component.

---

## ADR-019: OpenTelemetry and Sentry with a vendor-neutral backend

**Status:** Proposed · **Date:** 2026-12-03

### Context
The PRD requires correlation IDs for every user-visible failure (X-NFR-18). The team needs traces across API, workers and AI calls, and error tracking on web and mobile.

### Decision
**OpenTelemetry** instrumentation everywhere, exported through an OpenTelemetry Collector to an OTLP-compatible backend chosen at build time (OQ-T07). **Sentry** for errors and release health on web, mobile and backend. **Langfuse** for AI-specific traces, linked by trace ID.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. OpenTelemetry + Sentry (chosen)** | Medium | Medium | High | Medium–high | Vendor-neutral telemetry; best-in-class error tracking | Two tools |
| B. Single all-in-one vendor (Datadog and similar) | Low | High | High | Medium | One pane of glass | Cost and lock-in |
| C. CloudWatch only | Low | Low | Medium | Medium | Native to AWS | Weak tracing and mobile error tracking |

### Consequences
- Easier: switching observability vendors without re-instrumenting.
- Harder: running the collector; keeping personal data out of telemetry (scrubbing processors).

### Action items
1. [ ] Collector configuration with PII scrubbing.
2. [ ] Choose the backend (OQ-T07).

---

## ADR-020: First-party product analytics

**Status:** Proposed · **Date:** 2026-12-03

### Context
The PRD requires consent-respecting analytics with no third-party advertising SDKs and no free text or audio in events (X-NFR-19, ANL-FR-06), plus KPI dashboards for the launch.

### Decision
A **first-party event pipeline**: clients batch events to `POST /v1/events` (consent-aware wrapper), the API validates them against the event registry and stores them in partitioned `analytics.events_raw`; a daily job exports Parquet to S3 for Athena or DuckDB; **Metabase** reads a read-only role (a read replica later) for KPI dashboards.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. First-party pipeline + Metabase (chosen)** | Medium | Low | Medium (extract to Firehose later) | Medium | Data stays in region; full control of consent; no ad SDKs | Less out-of-the-box funnel and retention UI |
| B. PostHog (cloud or self-hosted) | Low–medium | Medium | High | Medium | Rich product analytics, flags and experiments | Data location and processor review; self-hosting is heavy |
| C. Mixpanel or Amplitude | Low | Medium–high | High | Medium | Mature analysis | Third-party data transfer; cost |

### Consequences
- Easier: compliance and data control.
- Harder: building funnel and cohort queries (Metabase questions); revisit PostHog for experiments in R1.1.

### Action items
1. [ ] Event registry with JSON schemas in `packages/domain`.
2. [ ] Metrics dictionary implemented as Metabase models.

---

## ADR-021: pgvector for retrieval

**Status:** Proposed · **Date:** 2026-12-03

### Context
The tutor and writing explanations must be grounded in approved Grammar Academy content. The corpus is small (thousands to tens of thousands of passages) and changes when content is published.

### Decision
Store embeddings in Postgres with **pgvector** (HNSW indexes) in the `ai` schema, updated on `content.published` events; retrieval filters by level, language and content status.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. pgvector in Supabase Postgres (chosen)** | Low | Low | Adequate for this corpus size | High | Transactional with content; SQL filters; no new vendor | Shares database resources |
| B. Managed vector database (Pinecone and similar) | Low | Medium | Very high | Medium | Scales independently | Another processor; sync complexity |
| C. Self-hosted Qdrant or Weaviate | Medium | Low–medium | High | Low | Feature-rich | Operations overhead |

### Consequences
- Easier: one store; consistent filters by publish status.
- Revisit: if retrieval latency or index size affects primary database performance.

### Action items
1. [ ] Embedding job on publish; HNSW index parameters tuned on the real corpus.

---

## ADR-022: India data residency and AI vendor data controls

**Status:** Proposed · **Date:** 2026-12-03 · **Deciders:** CTO, founders, legal counsel, security lead

### Context
The DPDP Act 2023 and Rules 2025 govern learners' personal data; learner texts and recordings are sensitive; AI vendors may process data outside India. Trust is a positioning pillar ("honest by design").

### Decision
Primary data and processing in **India** (AWS ap-south-1, Supabase Mumbai). AI vendors are used only under terms that **exclude training on customer data**, with the shortest available retention, and with **minimised, pseudonymised payloads**. Recordings go to speech vendors only for transcription and only under the learner's consent. A data-processing register lists every processor, region and purpose, reviewed quarterly.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. India-primary + controlled AI transfers (chosen)** | Medium | Low | High | Medium | Compliant and trustworthy; uses best-in-class models | Depends on vendor terms; quarterly review effort |
| B. India-only processing including AI (self-hosted models in Mumbai) | High | High (GPUs) | Medium | Low | Maximum data control | Large cost and quality trade-off at MVP |
| C. No residency constraints | Low | Low | High | High | Simplest | Trust and compliance risk |

### Consequences
- Easier: credible privacy story; simpler DPDP compliance.
- Harder: vendor selection is constrained by data terms (OQ-T03).
- Revisit: if Indian regulations restrict transfers to vendor countries, or if regional AI endpoints in India become available from the chosen vendors.

### Action items
1. [ ] Data-processing register and vendor terms review before any learner data reaches a vendor.
2. [ ] PII stripping and pseudonymisation in the gateway.

---

## ADR-023: Alembic owns application schemas; expand–contract migrations

**Status:** Proposed · **Date:** 2026-12-03

### Context
Supabase offers its own migration tooling; the backend is Python with SQLAlchemy. Mixed ownership of the schema causes drift. Zero-downtime deploys require backward-compatible migrations.

### Decision
**Alembic** is the only tool that changes application schemas. Supabase-managed schemas are never modified by Alembic. Every breaking change follows **expand → migrate → contract** across at least two releases; migrations set `lock_timeout` and run as a one-off ECS task before traffic shifts.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. Alembic (chosen)** | Low | Low | High | High | Native to SQLAlchemy models; autogenerate as a starting point | Must avoid touching Supabase schemas |
| B. Supabase CLI migrations (SQL files) | Low | Low | High | Medium | Integrated with the Supabase local stack | Separate from the Python models; drift risk |
| C. Both | Medium | Low | — | — | — | Two sources of truth |

### Consequences
- Easier: one migration history aligned with the code.
- Harder: RLS and grants must be written in Alembic migrations (helpers provided).

### Action items
1. [ ] Migration helpers for RLS deny-all, grants and partition creation.
2. [ ] CI check: migrations apply cleanly on a fresh Supabase CLI stack and on a copy of staging.

---

## ADR-024: In-house feature flags and remote config at MVP

**Status:** Proposed · **Date:** 2026-12-03

### Context
The PRD requires changing plans, allowances, free-tier limits, route cards, notification copy and feature availability without app releases (CMS-FR-10), with audit and second-approver rules for price changes. Experimentation is an R1.1 need (ANL-FR-08).

### Decision
At MVP, implement **feature flags and remote config in the `platform` module**: Postgres-backed, edited in the admin CMS with audit and approvals, cached in Redis, delivered to clients via `GET /v1/config/client`. Evaluate a dedicated tool (for example GrowthBook, self-hosted) for experiments in R1.1.

### Options considered

| Option | Complexity | Cost | Scalability | Team familiarity | Pros | Cons |
|---|---|---|---|---|---|---|
| **A. In-house flags and config (chosen)** | Low | Low | Adequate | High | Same audit and approval rules as other config; no new processor | No experiment statistics |
| B. GrowthBook (self-hosted) | Medium | Low | High | Medium | Experiments with statistics | Another component before it is needed |
| C. LaunchDarkly and similar | Low | Medium–high | Very high | Medium | Mature | Cost; third-party processor |

### Consequences
- Easier: one configuration surface with approvals.
- Revisit: R1.1 experimentation needs.

### Action items
1. [ ] Flag and config schemas, admin UI, client endpoint with caching.

---

## Decisions deferred (to be recorded when taken)

| Topic | Trigger |
|---|---|
| Full-duplex realtime voice (WebRTC with ephemeral tokens) | R2 scope and unit-cost check |
| EU data plane (Frankfurt) | Marketing to EU residents (PRD X-NFR-10) |
| Extraction of the AI workers into a separate service | Triggers in SYSTEM_ARCHITECTURE section 12.5 |
| Experimentation platform | R1.1 (ANL-FR-08) |
| Observability backend vendor | OQ-T07 |
| Self-hosted vs cloud Langfuse | OQ-T05 |
