# AI tutor

The tutor teaches German; it is not a general chatbot. Learners use it in two ways:

- **Practise a conversation.** In one of ten scenarios, the tutor plays a role and answers in
  German at the learner's level. Every learner message is checked separately, and the
  correction appears under the message.
- **Ask the tutor.** Six tools: correct a sentence, explain grammar, translate, explain a word,
  say something in German, and practise. Each tool returns a structured answer that the app
  shows as a teaching card, not as free text.

The tutor is built on the AI gateway ([AI_GATEWAY.md](AI_GATEWAY.md)). The gateway knows how to
call models. The `tutor` module decides what to ask and what to keep:

- the learner's level and explanation language;
- the scenario brief;
- the rule about graded questions;
- reviewed vocabulary shown beside AI answers;
- which messages are stored.

Status: built, tested with scripted providers, and verified live against Gemini on
4 December 2026 (phase 7):

- the live tests pass;
- the correction benchmark has run;
- a role play and two tools were used in the browser.

Not yet done:

- OpenAI has not been tried as a fallback.
- No teacher has reviewed the scenarios or the benchmark.
- No route has been approved by an evaluation, so production refuses tutor calls until
  phase 10.

## Contents

- [Capabilities](#capabilities)
- [Adapting to the learner](#adapting-to-the-learner)
- [Structured feedback](#structured-feedback)
- [Conversation practice](#conversation-practice)
- [The scaffolding rule](#the-scaffolding-rule)
- [Reviewed data before AI answers](#reviewed-data-before-ai-answers)
- [What is stored](#what-is-stored)
- [The correction benchmark](#the-correction-benchmark)
- [Web app](#web-app)
- [Tests](#tests)
- [Not built yet](#not-built-yet)

## Capabilities

Each capability is one gateway task with a versioned prompt in
`modules/ai/prompts/tutor/` and, for the tools, a closed output model in
`modules/ai/outputs.py`.

| Capability | Endpoint | Task | Output |
| --- | --- | --- | --- |
| Sentence correction | `POST /v1/ai/tutor/correct` | `tutor.correct` | `Correction` |
| Grammar explanation | `POST /v1/ai/tutor/explain-grammar` | `tutor.explain_grammar` | `GrammarExplanation` |
| Translation, both directions | `POST /v1/ai/tutor/translate` | `tutor.translate` | `Translation` |
| Vocabulary explanation | `POST /v1/ai/tutor/explain-word` | `tutor.explain_word` | `WordExplanation`, plus reviewed entries |
| Sentence construction | `POST /v1/ai/tutor/build-sentence` | `tutor.build_sentence` | `SentenceBuilding` |
| Interactive exercises (ungraded) | `POST /v1/ai/tutor/exercises` | `tutor.exercises` | `ExerciseSet` |
| Conversation | `POST /v1/ai/conversations/{id}/messages` (streamed) | `tutor.converse` | text |
| Feedback on each conversation message | (part of the stream) | `tutor.correct` | `Correction` |

Every teaching task, including corrections and the role-play replies, runs on
`gemini-3.8-flash` with thinking level `low` (the API rejects `minimal` for that model), and
falls back to OpenAI `gpt-6.1-terra`. Corrections ran on `gemini-3.5-flash-lite` from phase 7
until the phase 10 benchmark showed it makes more correction mistakes
([AI_EVALUATION_REPORT.md](AI_EVALUATION_REPORT.md)). Prompt versions in use:
`tutor/correct@2` and `tutor/explain_word@2` (phase 10), the others `@1`.

All answers are validated against their models. An answer that doesn't match gets one repair
attempt, then the next route is tried. The models also check meaning, not only shape:

- a correction marked correct cannot list errors, and one marked wrong must list at least one;
- every word a correction adds must come from the learner's text or a listed error, or be a
  contraction of words that do (*ins* for *in das*), so no change goes unexplained (phase 10);
- a word explanation says whether the word is recognised; an unrecognised word has no
  meanings, examples, article or plural, only notes and perhaps a suggestion (phase 10);
- the answer of a choice exercise must be one of its options;
- error categories are the learner error profile's nine categories.

## Adapting to the learner

Every prompt receives two trusted values from the learner's profile (`identity.public`):

- the CEFR level (A1 is assumed until the learner sets one);
- the explanation language (English, Hindi, Malayalam, Tamil or Telugu).

`GET /v1/ai/tutor/context` returns both, so the app can say what the tutor adapts to and link to
the settings. Explanations, translations of examples, and exercise instructions are in the
explanation language. German examples and conversation replies are kept to the learner's level.

Whether the models explain well in the Indian languages has not been checked yet. That needs
native speakers and is part of the benchmark phase.

## Structured feedback

A correction (`Correction`) contains:

| Field | Content |
| --- | --- |
| original | the learner's text: the request message, kept as written |
| `corrected` | the text with only the errors changed |
| `errors[]` | per error: `category`, the `wrong` words, the `right` words, an `explanation` |
| `explanation` | what to remember, in one or two sentences |
| `examples[]` | up to three correct sentences using the same rule, with translations |
| `exercises[]` | up to three practice items (instruction, question, answer) |

The app shows the learner's own sentence marked up like a teacher's pen: removed words struck
through in red, corrections in green. Screen readers hear "removed" and "added" for each
change. The word diff lives in `@deutschai/domain` (`wordDiff`), so the mobile app can use it
too.

## Conversation practice

The ten conversation modes are scenario briefs in `modules/tutor/scenarios.yaml`:

- Beginner (`beginner`)
- Daily life (`daily_life`)
- Shopping (`shopping`)
- Restaurant (`restaurant`)
- Travel (`travel`)
- University (`university`)
- Professional (`professional`)
- Job interview (`job_interview`)
- Free conversation (`free_conversation`)
- Examination practice (`exam_practice`)

Each brief is original DeutschAI material and has:

- a setting;
- the tutor's and the learner's roles;
- what the learner practises;
- useful phrases with their meanings;
- the lowest level it suits;
- a fixed opening line.

The exam scenario says that it is unofficial practice and not scored. `reviewed_by` is `null`
on every brief until a teacher has reviewed it, and the app says so.

A turn works like this:

1. The learner sends a message. The server checks ownership, the conversation's kind and the
   scaffolding rule.
2. The tutor's reply starts streaming (`tutor.converse`). The prompt includes:
   - the brief's role, goals and opening line, which are trusted;
   - the learner's level;
   - up to 20 earlier turns (8,000 characters), passed as conversation history. Learner turns
     are redacted like any other learner text.
3. Limits and the provider's first answer are checked before anything is stored. If the
   provider is down, a key is missing or a limit is reached, the request fails with a normal
   error and the conversation is unchanged.
4. The learner's message is saved. Its correction (`tutor.correct`) starts at the same time as
   the rest of the reply. Messages of one word ("Danke!") get no correction.
5. Server-sent events: `message`, many `delta`, `reply`, then `feedback` (or
   `feedback_unavailable`), then `done`. If the reply breaks off after it started, an `error`
   event is sent, no partial reply is stored, and the learner's message stays.
6. If the learner closes the page, the provider stream and the correction are cancelled.

The conversation prompt tells the tutor:

- to stay in its role and reply in one to three short sentences;
- not to correct mistakes itself, since feedback is shown separately;
- to steer back to the scenario if the learner asks for something else;
- never to ask for real personal data.

The learner's messages are only their part of the conversation. They never go into the
system prompt.

## The scaffolding rule

The tutor does not answer graded questions while the learner is answering them. This is
enforced in code (`tutor/guard.py`, `learning/public.py`), not only in prompts:

- The rule applies to graded attempts started in the last six hours that are still in
  progress. Older ones count as abandoned.
- For each question in those attempts, the server takes its learner-visible content: the gap
  sentence, the word-order tokens, or the prompt of a choice question.
- If a tool request or conversation message contains at least 80% of a question's distinct
  words (questions with three or more), the request is refused with
  `409 tutor_graded_question`. The message says to answer first; the tutor can explain the
  question after the attempt is submitted.
- Nothing is sent to a provider and nothing is stored.

Tutor practice items and exercise sets are ungraded: they give no points and don't count
towards lesson completion.

## Reviewed data before AI answers

Explaining a word also looks the word up in the published DeutschAI vocabulary (with or
without its article). Reviewed entries are stored with the answer (`verified`), and the app
shows them first.

If the model's article disagrees with the reviewed entry, the app says so and shows the
reviewed article. Reviewed content always wins over generated content.

## What is stored

Conversations and messages live in `tutor.ai_conversations` and `tutor.ai_messages`, scoped to
the learner (see [DATABASE.md](DATABASE.md#tutor)).

- **Messages.** Each message has a `kind`: `text`, `correction`, `grammar`, `translation`,
  `word`, `sentences` or `exercises`. A tool answer keeps its validated structured answer in
  `payload`. A database constraint requires a payload on every tool answer.
- **Links.** `reply_to_id` links a tool answer, or a conversation correction, to the learner
  message it answers.
- **Origin.** Assistant messages record the provider, model, prompt version and tokens. The
  scenario's opening line has no model: it is written by DeutschAI, and the API reports
  `ai_generated: false` for it.
- **Deleting.** Deleting a conversation deletes all its messages. The learner can do this from
  the tutor page.
- **When nothing is stored.** Nothing is stored when a request fails before the answer: tool
  answers are stored only after the AI call succeeds.
- **The call ledger.** `ai.calls` records every provider attempt with tokens, estimated cost
  and latency, but never text. The features are named `tutor.correct`, `tutor.conversation`,
  `tutor.conversation_feedback` and so on.

Tutor corrections are not written to the learner's mistake profile. Deciding which AI
findings become learner facts is phase 8, which must not store unfiltered AI conclusions as
verified facts.

## The correction benchmark

`deutschai/evals/data/tutor_corrections_v1.yaml` holds 41 original items:

- 30 sentences with typical A1–B1 errors, covering every error category: Perfekt auxiliary,
  conjugation, articles and case, adjective endings, verb position, prepositions, word choice
  and spelling;
- 11 correct sentences that must be left alone.

Each wrong item lists the accepted minimal corrections and the categories that describe its
error. **No qualified teacher has reviewed the items yet** (`reviewed_by: null`), so results
describe these items only.

Run it with a provider key (it costs a few cents):

```bash
uv run --directory backend --env-file .env python -m deutschai.evals.corrections
uv run --directory backend --env-file .env python -m deutschai.evals.corrections --route 1 --json report.json
```

It reports:

- the share of valid structured answers;
- errors detected (recall);
- false alarms on correct sentences;
- exact corrections (only spacing is ignored; capitals and punctuation count);
- whether the error category matches;
- latency (p50 and p95);
- estimated cost;
- the items to look at.

`--route N` measures one model, so models can be compared before a route is approved.

`--model provider:model` measures a priced model that no route uses yet. The answers that
needed a retry or repair are counted too.

### Results, 4 December 2026 (Gemini, English explanations)

| Model | Valid output | Errors detected | False alarms | Exact corrections | Category matches | Retries or repairs | Latency p50 / p95 | Estimated cost per item |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `gemini-3.8-flash`, first run | 100% | 100% | 0% | 100% | 100% | not counted yet | 5.3 / 9.0 s | $0.0016 |
| `gemini-3.8-flash`, second run | 100% | 100% | 0% | 100% | 96.7% | 0 of 41 | 5.0 / 9.8 s | $0.0017 |
| `gemini-3.5-flash-lite` | 100% | 100% | 0% | 100% | 96.7% | 0 of 41 | 1.6 / 2.0 s | $0.0008 |

Costs are estimates at the prices valid on the run date. `gemini-3.8-flash` doubles in price
on 1 January 2027.

What this shows, and what it doesn't:

- Both models fix every item and leave every correct sentence alone, so **this set is too easy
  to tell them apart**. It shows that the prompt, the output model and the scoring work end to
  end, not that corrections are good in general. Phase 10 needs harder and longer items, real
  learner texts (with a usable licence), and teacher review.
- The two category mismatches are the same kind of error: case after a preposition
  (`auf deinem Besuch`, `zu der Arzt`). The models called it `preposition`, the items say
  `case`. Both readings are defensible. A teacher should settle how the categories apply
  before the answer key is changed; it was not adjusted after seeing the results.
- Speed matters for the role play, where the correction arrives after the reply: it took 5.6 s
  on `gemini-3.8-flash` in the browser check. Corrections were therefore moved to
  `gemini-3.5-flash-lite` the same day. The benchmark measured that model with the same
  prompt and thinking level, but the browser check above was done before the switch.
- **Phase 10 update.** The harder phase 10 benchmark separated the two models: over four runs
  `gemini-3.5-flash-lite` made a wrong correction and dropped a needed fix, and
  `gemini-3.8-flash` made no mistakes. Corrections moved back to `gemini-3.8-flash`. In role
  play the correction again arrives a few seconds after the reply (reply p50 1.9 s,
  correction p50 5.1 s in the benchmark). `tutor/correct@2` defines the categories; with it,
  both models' categories for the two errors above match the answer key
  ([AI_EVALUATION_REPORT.md](AI_EVALUATION_REPORT.md)).

### Live checks in the app (4 December 2026)

With the API running on `gemini-3.8-flash`, signed in as a test learner (A2, Malayalam):

- **Role play.** In the Restaurant role play, "Ich möchte ein Kaffee mit Milch, bitte." got a
  streamed reply in role at A2. The correction appeared under the message: `ein` → `einen`,
  category case. The explanation, examples and practice were in Malayalam.
- **Word.** The word tool showed the reviewed entry for *Anmeldung* (die, A2) above the AI's
  explanation.
- **Practice.** A practice set on "Dativ nach mit" had five sound exercises, and an answer was
  checked in place.

Cost per action from the ledger:

| Action | Estimated cost |
| --- | --- |
| Conversation reply | $0.0004 |
| Its correction | $0.0020 |
| Word explanation | $0.0008 |
| Practice set | $0.0030 |

Flaw found: one exercise instruction referred to "underlined" text, which plain text can't
show. The next version of the exercises prompt should forbid references to formatting.

## Web app

- `/tutor` has:
  - the tools;
  - the scenarios, with their levels;
  - the learner's conversations, each of which can be deleted;
  - a line saying which level and language the tutor uses, with a link to the settings.
- `/tutor/ask` and `/tutor/{id}` for an "Ask the tutor" conversation show:
  - tool tabs;
  - each tool's form;
  - the answers as cards, newest first.

  Exercises can be answered and checked in place. Capitalisation mistakes are named as such,
  and no points are given.
- `/tutor/{id}` for a role play shows:
  - the streamed reply;
  - corrections under each learner message, with "Why?" for the explanation, examples and
    practice;
  - a Stop button;
  - the scenario's goals and useful phrases, which can be inserted into the message box.
- Every AI answer is labelled "AI-generated, can contain mistakes". Errors are explained in
  words that say what to do next: not available, too many requests, today's allowance used,
  or finish your exercise first.

Streaming uses `postEventStream` from `@deutschai/api-client`. It handles the token, the
request ID, problem details before the stream starts, and events split across chunks.

The mobile tutor is part of phase 14 (mobile completion). It will use the same API and the
same shared helpers.

## Tests

| Suite | What it covers |
| --- | --- |
| `tests/unit/test_tutor.py` (25) | <ul><li>conversation history in the gateway: order, merging, trimming, redaction</li><li>refusing history for tasks that don't take it</li><li>output model rules, and strict-mode schemas for every output model</li><li>every tool's task and prompt, and the ten scenario briefs rendering into the prompt</li><li>graded-question matching, summaries, the event format</li></ul> |
| `tests/unit/test_evals.py` (2) | benchmark data completeness; scoring of detection, false alarms, exact fixes, categories, latency and cost |
| `tests/integration/test_tutor_api.py` (7) | <ul><li>with Postgres and Redis: a streamed role play stores the reply and the feedback, and the prompts carry the role, level and language</li><li>an interrupted reply stores nothing</li><li>no provider means nothing stored</li><li>tools store request and answer, with reviewed vocabulary beside the word answer</li><li>conversation kind and ownership</li><li>the scaffolding rule during and after an attempt</li></ul> |
| `tests/providers/test_live_tutor.py` (4 per provider; all pass on Gemini) | <ul><li>real APIs: a clear error is corrected and categorised, and a correct sentence is left alone</li><li>every tool answers in its format</li><li>the role play streams a short reply with history</li></ul>Skipped without keys. |
| `apps/web/.../tutor.test.tsx` (6) | the marked sentence, exercises, a streamed role play with inline feedback, error wording, the tools and translation direction, and axe accessibility checks |
| `packages/api-client/src/sse.test.ts` (5), `packages/domain/src/tutor.test.ts` (6) | event-stream parsing and errors; the word diff; practice-answer checking |

## Not built yet

- **OpenAI as a fallback** has not been tested live (no OpenAI key).
- **A harder benchmark.** The current set is saturated (see the results above).
- **Teacher review** of the scenario briefs, the prompts' teaching approach and the benchmark
  items.
- **Evaluation-approved routes** (phase 10). Without them, production refuses tutor calls.
- **Learner memory and personalisation** (phase 8). This includes deciding whether tutor
  corrections feed the mistake profile.
- **Mobile tutor screens** (phase 14).
- **Moderation** of learner input beyond the provider's own safety filters, and per-plan tutor
  allowances (phase 17). Today the gateway's per-learner rate and daily spend limits apply.
- **Streaming for tool answers.** Tool answers arrive whole, after a few seconds; only role
  plays stream.
