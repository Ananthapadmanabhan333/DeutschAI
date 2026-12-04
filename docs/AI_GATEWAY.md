# AI gateway

The AI service layer: how DeutschAI calls language models, and the controls around every call.
It implements [ADR-009](ARCHITECTURE_DECISIONS.md) and section 7 of
[SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) for text models. Speech, moderation and
embeddings get their interfaces when the features that need them are built.

## Contents

- [The rule](#the-rule)
- [How a call works](#how-a-call-works)
- [Providers](#providers)
- [Models, prices and cost](#models-prices-and-cost)
- [Tasks and routes](#tasks-and-routes)
- [Prompts and versioning](#prompts-and-versioning)
- [Structured output](#structured-output)
- [Limits, retries, timeouts and fallback](#limits-retries-timeouts-and-fallback)
- [Privacy](#privacy)
- [Logging and the call ledger](#logging-and-the-call-ledger)
- [Keys stay on the server](#keys-stay-on-the-server)
- [Admin endpoints and the command-line check](#admin-endpoints-and-the-command-line-check)
- [Adding a task](#adding-a-task)
- [Tests](#tests)
- [What is not built yet](#what-is-not-built-yet)

## The rule

Feature modules (the tutor, writing, speaking) never call a provider SDK. They call the gateway:

```python
from deutschai.modules.ai import AI, CallContext

result = await ai.run(
    "writing.explain_edit",                       # a task from config/tasks.yaml
    {"level": "A2", "language": "en", "text": learner_text},
    CallContext(feature="writing", user_id=user.user_id, request_id=current_request_id()),
)
result.output   # a validated Pydantic object (or result.text for free-text tasks)
```

The gateway owns providers, models, prompts, limits, cost and logging. The feature module owns
the teaching: which task to run, with what input, and what to do with the answer. Only
`deutschai/modules/ai/providers/` imports the `openai` and `google-genai` SDKs.

## How a call works

```mermaid
flowchart TB
    feature["Feature module<br/>run(task, variables, ctx)"] --> limits{"Limits<br/>global spend today<br/>learner rate per minute<br/>learner spend today"}
    limits -->|over| refuse["429 / 503 problem response"]
    limits --> prompt["Render the task's prompt version<br/>(learner text only in the user message)"]
    prompt --> privacy["Strip emails, phones, IBANs, card numbers<br/>flag likely prompt injection"]
    privacy --> route["Route 1 … n (from tasks.yaml)"]
    route --> breaker{"Circuit<br/>open?"}
    breaker -->|yes| next["Next route"]
    breaker -->|no| call["Provider call<br/>with timeout"]
    call -->|transient error| retry["Retry with backoff<br/>(per-route attempts)"]
    retry --> call
    call -->|invalid JSON| repair["One repair request<br/>with the validation error"]
    repair --> call
    call -->|still failing| next
    next --> breaker
    call -->|valid answer| done["TaskResult: output, usage,<br/>estimated cost, provider, prompt version"]
    call -.->|every attempt| ledger[("ai.calls<br/>metadata only")]
```

## Providers

| Provider | Adapter | SDK | Structured output | Notes |
| --- | --- | --- | --- | --- |
| Google Gemini | `providers/gemini_provider.py` | `google-genai` | `response_json_schema` | Thinking tokens counted as output; thought summaries are never returned as answer text |
| OpenAI | `providers/openai_provider.py` | `openai` | Chat Completions `json_schema` with `strict: true` | Sent with `store: false` and a pseudonymous `safety_identifier` |

Both adapters turn the SDK's own retries off, because the gateway decides when to retry and
when to fall back. Errors are normalised to one set:

| Kind | Meaning | Gateway reaction |
| --- | --- | --- |
| `rate_limited` | the provider returned 429 | retry with backoff (honouring `Retry-After`), then fall back |
| `timeout` | no answer in time | retry, then fall back |
| `provider_down` | 5xx or the connection failed | retry, then fall back; counts towards the circuit breaker |
| `auth` | missing, invalid or out-of-quota key | fall back |
| `bad_request` | the provider rejected our request | fall back (another provider may accept it) |
| `invalid_output` | not valid JSON, or not matching the schema | one repair request, then fall back |
| `truncated` | stopped at `max_output_tokens` | fall back |
| `content_blocked` | a safety filter refused the request or answer | **stop**: a learner gets `422 ai_content_blocked`; the text is not tried on other providers |

## Models, prices and cost

`modules/ai/config/models.yaml` lists every model a route may use, with prices copied from the
providers' official pricing pages (USD per million tokens, standard paid tier):

| Provider | Model | Input | Output | Cached input | Read on |
| --- | --- | --- | --- | --- | --- |
| Gemini | `gemini-3.5-flash-lite` | $0.30 | $2.50 | $0.03 | 4 Dec 2026 |
| Gemini | `gemini-3.8-flash` | $0.75, from 1 Jan 2027 $1.50 | $3.75, from 1 Jan 2027 $7.50 | $0.075 → $0.15 | 4 Dec 2026 |
| OpenAI | `gpt-6-luna` | $0.10 | $0.50 | $0.01 | 4 Dec 2026 |
| OpenAI | `gpt-6.1-terra` | $1.00 | $5.00 | $0.05 | 4 Dec 2026 |

- Each price has a start date, so announced changes (like Gemini 3.8 Flash on 1 January 2027)
  are entered in advance and applied on the right day.
- Cost = (input − cached) × input price + cached × cached price + output × output price.
  Output includes thinking tokens, which both providers bill as output.
- A route to a model with no price is a startup error: nothing runs without cost tracking.
- **These costs are estimates.** They come from the price table, not from provider invoices,
  and are labelled `estimated_cost_usd` everywhere until reconciliation exists.

## Tasks and routes

`modules/ai/config/tasks.yaml` maps each task to a prompt version, an output model and an
ordered list of routes:

```yaml
system.connectivity_check:
  prompt: system/connectivity_check@1
  output: ConnectivityCheck
  max_output_tokens: 400
  routes:
    - { provider: gemini, model: gemini-3.5-flash-lite, timeout_s: 20, attempts: 2, reasoning: minimal, approved_by: null }
    - { provider: openai, model: gpt-6-luna, timeout_s: 20, attempts: 2, reasoning: minimal, approved_by: null }
```

- **`approved_by`** names the evaluation run that approved this model for this task and prompt
  version. Production refuses unapproved routes; `DEUTSCHAI_AI_ALLOW_UNAPPROVED_ROUTES=true` is
  a startup error there. **No route is approved yet:** the evaluation framework is phase 10.
- `attempts` is the number of tries on a route for transient errors. `temperature` is sent only
  if a route sets it (some reasoning models accept only their default). `reasoning` sets the
  thinking effort (`minimal` to `high`).
- A model may list `reasoning_levels` in `models.yaml`: the thinking levels it accepts,
  found by live calls. The catalogue refuses a route whose `reasoning` isn't among them, so a
  mismatch fails at startup instead of on every call. `gemini-3.8-flash` rejects `minimal`.
- `history` (default 0) is the number of earlier conversation turns a task accepts, and
  `max_history_chars` caps their length.
- Tasks: `system.connectivity_check` (structured) and `system.stream_check` (streamed) are
  technical checks. The tutor's seven tasks (`tutor.correct`, `tutor.explain_grammar`,
  `tutor.translate`, `tutor.explain_word`, `tutor.build_sentence`, `tutor.exercises`, and
  the streamed `tutor.converse`) are described in [TUTOR.md](TUTOR.md).
- **Speech output.** A task with a `voice` (`speech.synthesize`) returns audio instead of text:
  the adapter sends the prompt's system text as a style annotation and the user text as the
  words to say, and an answer without audio counts as invalid (retried, then the next route).
  Gemini's 3.8 TTS models are priced per audio token (25 per second) in `models.yaml`.
  `speaking.evaluate` gives feedback on spoken answers. Both are described in
  [SPEAKING.md](SPEAKING.md). Speech recognition is not a gateway task: it runs on the server
  behind the `SpeechRecognizer` interface in `modules/ai/speech.py`.

### Conversation history

`run()` and `stream()` take `history`: earlier turns, oldest first, for tasks that declare
`history`. The rendered prompt becomes the newest user turn. The gateway:

- keeps the newest turns that fit the task's limits;
- merges consecutive turns of one role;
- drops leading assistant turns, so history starts with the learner;
- drops a trailing learner turn that never got an answer;
- redacts learner turns like any other learner text.

Passing history to a task that doesn't declare it is an error. History never enters the
system prompt.

## Prompts and versioning

Prompts live in `modules/ai/prompts/<id>/v<version>.yaml`:

```yaml
id: system/connectivity_check
version: 1
description: …
system: |            # instructions; may only use trusted variables
  …
user: |              # the request; learner text goes here, inside tags
  <noun>$noun</noun>
variables:
  noun: { description: A German noun, trusted: false, max_length: 60 }
examples:
  - variables: { noun: Haus }
changelog: First version.
```

- **A published version is never edited.** A change is a new file (`v2.yaml`), and `tasks.yaml`
  chooses the version. Each call records the version and a 16-character hash of the file, so
  any answer can be traced to the exact text that produced it.
- `$name` placeholders (Python `string.Template`): no code runs, a missing variable is an
  error, and a `$` inside a value is inserted literally.
- **Untrusted variables (learner text) can't be used in the system prompt**: the loader refuses
  such a file. They go into the user message, inside tags the prompt tells the model to treat
  as data.
- Every variable has a length limit, checked before any call (`422 ai_invalid_input`).
- Every declared variable must be used and every placeholder declared. Every prompt has
  examples, and a test renders them all.

## Structured output

Output models live in `modules/ai/outputs.py`. They are closed (`extra="forbid"`), with every
field required. The same JSON schema then works for OpenAI's strict mode and for Gemini.

The answer is parsed and validated with Pydantic. If it fails, the gateway sends one repair
request: the original conversation, the invalid answer, and the validation errors. If that
also fails, it moves to the next route. A JSON answer wrapped in a code fence is accepted.

Output models can also compare the answer with what the model was sent. The gateway passes
the prompt's variables, after redaction, as Pydantic validation context (`inputs`); they are
never recorded. `Correction` uses this to reject words that no listed error explains
([AI_EVALUATION_REPORT.md](AI_EVALUATION_REPORT.md)). Without the context, a stored answer
validates as before.

## Limits, retries, timeouts and fallback

| Control | Default | Setting | When exceeded |
| --- | --- | --- | --- |
| Learner requests per minute | 20 | `DEUTSCHAI_AI_USER_REQUESTS_PER_MINUTE` | `429 ai_rate_limited` with `retry_after_seconds` |
| Learner estimated spend per UTC day | $0.50 | `DEUTSCHAI_AI_USER_DAILY_BUDGET_USD` | `429 ai_daily_limit_reached` |
| Whole-service estimated spend per UTC day | $50 | `DEUTSCHAI_AI_GLOBAL_DAILY_BUDGET_USD` (0 turns AI off) | `503 ai_paused` |
| Circuit breaker | opens after 5 consecutive failures, for 60 s | `DEUTSCHAI_AI_BREAKER_FAILURES`, `…_OPEN_SECONDS` | the route is skipped (recorded as `circuit_open`) |
| Per-call timeout | per route (`timeout_s`) | `tasks.yaml` | `timeout`; the gateway's own backstop is 2 s later |
| Retries | per route (`attempts`) | `tasks.yaml` | exponential backoff from 0.5 s with jitter, or `Retry-After`, at most 10 s |

- Spend is checked against the Postgres call ledger, the source of truth. Rate limits and
  breakers live in Redis; if Redis is flushed they simply start again.
- These are safety limits, not plan allowances. Plans and AI credits come with monetisation
  (phase 17), which will hook into the same pre-check.
- **Streaming** falls back only before the first text reaches the learner. After that, a failure
  ends the stream with `502 ai_stream_interrupted` rather than continuing silently with another
  model.
- When every route fails the learner gets `503 ai_unavailable`, and the last error is logged.

## Privacy

Before any text leaves for a provider:

- **Contact and payment details are replaced:** email addresses, phone numbers (international
  and German formats), IBANs and card numbers (checked with the Luhn checksum) become
  `[email]`, `[phone]`, `[iban]`, `[card number]`. Dates, postcodes, prices and years are left
  alone (tested). The number of replacements is recorded, not the values.
- **Prompt-injection heuristics** ("ignore all previous instructions", "Ignoriere alle vorherigen
  Anweisungen", "you are now …") flag the call (`injection_suspected`). They don't block, because
  learners legitimately write such words; the defence is that learner text is only data
  inside tags in the user message.
- **Pseudonymous user IDs:** providers get `HMAC(DEUTSCHAI_AI_PSEUDONYM_KEY, provider:user_id)`,
  different for each provider and irreversible without our key. Staging and production refuse to
  start without the key.
- **No content on provider servers where we can choose:** OpenAI calls use `store: false`.
  Gemini's paid tier states content is not used to improve Google's products; the free tier
  states it is, so **real learners need a paid-tier key**.
- **No text in our logs or ledger:** see below.

## Logging and the call ledger

Every provider attempt becomes one row in `ai.calls` (migration `0004_ai_gateway`). A row holds:

- who and what for: user (set to null if the account is deleted), request ID, feature and task;
- which prompt and route: prompt ID, version and hash, provider, model, route position, attempt
  number, and whether the route was approved;
- what happened: status and a short error message (no learner text);
- tokens: input, output, reasoning and cached;
- estimated cost, latency and the provider's request ID;
- privacy flags: the number of redactions and whether injection was suspected.

**No prompt, learner text or model answer is stored.** A test checks that a ledger row
contains neither the input nor the answer. The table has deny-all row-level security like every
other table.

The same metadata is logged as one `ai.call` structured log line per attempt. Writing the ledger
can never turn a delivered answer into an error: a failed write is logged and the answer
still goes out.

## Keys stay on the server

- Keys are read only from `DEUTSCHAI_GEMINI_API_KEY` and `DEUTSCHAI_OPENAI_API_KEY`, by
  `build_providers()` in the backend. A provider without a key is not used, and the feature
  says it is unavailable (`503 ai_not_configured`).
- No endpoint returns a key; the admin task list shows only `key_configured: true/false`.
- `tests/unit/test_ai_keys_stay_on_server.py` fails the build if:
  - any `NEXT_PUBLIC_*`, `EXPO_PUBLIC_*` or `VITE_*` variable mentions an AI provider;
  - a web, admin, mobile or shared package depends on a provider SDK;
  - anything shaped like an OpenAI or Google key appears in client sources, env files or the
    built bundles (`.next/static`, `apps/mobile/dist`);
  - the value of a key configured on the machine running the test appears in any of them.

  It was checked against a planted fake key and a public env variable, and caught both.

## Admin endpoints and the command-line check

| Endpoint | Permission | Who has it | Returns |
| --- | --- | --- | --- |
| `GET /v1/admin/ai/usage?days&group_by=task\|model\|day\|feature\|status` | `ai:read_usage` | admin, finance | calls, successes, failures, tokens, estimated cost, average latency |
| `GET /v1/admin/ai/tasks` | `ai:manage` | admin | tasks, prompt versions and hashes, routes with approval, key presence, circuit state and today's price |
| `POST /v1/admin/ai/check` | `ai:manage` | admin | calls each route once with "Haus" and reports the answer, latency and cost |

From a terminal, without the API or a database:

```powershell
cd backend
uv run --env-file .env python -m deutschai.modules.ai.check
```

## Adding a task

1. Write the prompt: `modules/ai/prompts/<area>/<name>/v1.yaml`, with learner text only in the
   user message and examples for every case you care about.
2. If the answer is structured, add a closed output model to `outputs.py` and register it.
3. Add the task to `tasks.yaml` with routes to priced models (`approved_by: null` until it is
   evaluated).
4. Call `ai.run(...)` or `ai.stream(...)` from the feature module, with a `CallContext` naming
   the feature.
5. Test the feature against scripted providers. Add a live check to `tests/providers` if the
   task depends on a provider behaviour.

## Tests

| Suite | What it covers | Command |
| --- | --- | --- |
| `tests/unit/test_ai_config.py` | the shipped configuration loads; every route is priced; cost on price-change dates and with cached tokens; prompt rules (untrusted text kept out of system prompts, declared variables, length limits, file location, hash) | `pnpm backend:test` |
| `tests/unit/test_ai_privacy.py` | redaction of each data type; ordinary German with numbers untouched; injection flags and false positives; pseudonyms | same |
| `tests/unit/test_ai_adapters.py` | both adapters against recorded HTTP responses: request mapping, structured output, usage (with thinking and cached tokens), streaming, error normalisation, blocked and truncated answers | same |
| `tests/unit/test_ai_gateway.py` | retries and backoff, repair, fallback, safety-block stop, timeouts, circuit breaker, rate and spend limits, approval rule, privacy before sending, nothing sent for invalid input, streaming fallback and interruption, no text in the ledger | same |
| `tests/unit/test_ai_keys_stay_on_server.py` | keys never reach a client | same |
| `tests/integration/test_ai_gateway.py` | admin permissions; a provider check through the API into the Postgres ledger; usage report; Redis rate limits and breakers | `pnpm backend:test:integration` |
| `tests/providers/test_live_providers.py` | **real APIs**: structured German answers (Haus, Zeitung, Tisch), streaming, usage and cost, unknown-model and wrong-key errors; one run per provider with a key; skipped, not faked, without keys. Gemini passed live on 4 December 2026; OpenAI not yet run | `pnpm backend:test:providers` |

## What is not built yet

- **Evaluation gates.** Nothing is approved, so production refuses every route until phase 10
  records approved evaluation runs.
- **Plan allowances and AI credits** (phase 17); today's limits are safety caps.
- **Response caching** for deterministic tasks (section 7.10 of the architecture). It will be
  added when the first cacheable teaching task exists.
- **Moderation, embeddings and retrieval** interfaces. Speech recognition and speech output
  exist since phase 11 ([SPEAKING.md](SPEAKING.md)); OpenAI speech is not built.
- **Langfuse / OpenTelemetry tracing.** Structured logs and the ledger cover traceability for
  now.
- **Canary releases** of prompt versions.
