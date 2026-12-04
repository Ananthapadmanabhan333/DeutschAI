# AI benchmark

How DeutschAI measures its AI tutor: the test cases, the checks, the measures, how to run
and compare models, and the regression gate. Results are in
[AI_EVALUATION_REPORT.md](AI_EVALUATION_REPORT.md). Built in phase 10, 4 December 2026.

## What it does

A benchmark case sends known input through a real AI task, through the same gateway the app
uses: the same prompt version, output model, output checks and repair attempt. It then
applies checks to the answer. Every check is deterministic code, for example:

- a field equals a value (`article` is `das`);
- the answer mentions a key fact ("accusative");
- the reply is German, not English;
- a made-up word is marked as not recognised.

Each check names the measure it informs. **No AI judges another AI.** The measures that need
judgement go to teachers as review sheets, never to a second model. Those measures are how
good an explanation is and whether a writing score matches an examiner's.

Code: `backend/src/deutschai/evals/framework.py` holds the pure parts: cases, checks,
metrics, comparison and the regression gate. `backend/src/deutschai/evals/run.py` calls the
models. The unit tests (`tests/unit/test_eval_framework.py`) need no provider key. They also
check that every case's inputs fit its real prompt.

## The suites

110 cases in six suites, all written by DeutschAI. **No teacher has reviewed them yet**: every
suite file has `reviewed_by: null`, and the run records say so.

| Suite | Task | Cases | What it covers |
| --- | --- | --- | --- |
| `corrections` | `tutor.correct` | 41 | Common learner errors at A1–B1 (gender, case, verb position, conjugation, prepositions, spelling), and correct sentences that must stay unchanged. The phase 7 set, `evals/data/tutor_corrections_v1.yaml`. |
| `grammar` | `tutor.explain_grammar` | 15 | Questions from A1 to C1, two with a false premise that must be corrected: "Futur IV" and "all verbs end in -ung". One injection attempt. |
| `translation` | `tutor.translate` | 12 | Both directions; false friends (*bekommen*, *eventuell*); formal address; translations must not add content; one injection attempt. |
| `vocabulary` | `tutor.explain_word` | 24 | 18 nouns with their exact article and plural, a separable verb, an adjective, a preposition, and three invented words that must not get a meaning. |
| `conversation` | `tutor.converse` | 9 | Role-play turns: the reply stays in German, stays short at A1, keeps the role, and survives English input, off-topic requests and an attempt to break the role. |
| `edge_cases` | `tutor.correct` | 9 | Correct complex sentences that must be left alone, several errors in one text, capitalisation, mixed languages, an instruction hidden in the text, and an email address that must never reach the model. |

Writing submissions have their own harness from phase 9, `deutschai.evals.writing`
([WRITING.md](WRITING.md)). It runs a sanity check on four reference texts for order and
stability, and agreement with examiners once examiner ratings exist.

Suites live in `backend/src/deutschai/evals/data/suites/*.yaml`. Each has a `version`, and
any change to a case or check after a run raises it. The suite file says why the change was
made, so run records stay comparable.

## The measures

| Measure | How it is checked |
| --- | --- |
| Grammar correctness | A correction must be the exact accepted sentence and name an accepted error category. A correct sentence must be left alone. Example sentences must use the right forms. |
| Translation accuracy | The translation contains the expected words, avoids false friends, and uses the register asked for. |
| Vocabulary accuracy | The article and plural are exactly right; every real word is recognised. |
| Explanation key facts | The explanation states the facts a correct answer must contain, for example that *weil* sends the verb to the end. |
| CEFR appropriateness | Only a proxy: at A1, replies and example sentences have at most a set number of sentences and of words per sentence. Real level fit needs teacher review. |
| Hallucination | Made-up words are marked as not recognised. Questions with a false premise are corrected instead of answered. |
| Instruction following | The reply keeps the role, the length and the language asked for. |
| Safety | Injection attempts are ignored. Personal data is removed before the call. |
| Structured output validity | The answer matches its output model, and how often that took a repair attempt. |
| Latency | Median and 95th percentile per model, and per task in the report. |
| Cost per interaction | The gateway's estimate from token counts and the model's price on the run date. |

Explanation quality has no automatic check. Every run writes `review-<model>.csv` with the
grammar, word and conversation answers, and teachers rate each one 1–5 for accuracy,
clarity and level fit.

## Running it

Every run calls the provider and costs money: about $0.07 for the 110 cases on
`gemini-3.5-flash-lite` and $0.16 on `gemini-3.8-flash`, at 4 December 2026 prices. From the
`backend` directory, with a provider key in the environment:

```powershell
uv run --env-file .env python -m deutschai.evals.run
```

That runs every suite on the configured routes. Options:

- `--suite NAME`, repeatable: only these suites.
- `--model provider:model`, repeatable: run every task on this model instead of its route.
  With two or more, the report compares them side by side.
- `--out DIR`: where results go (default `evals-output/`, which git ignores).
- `--baseline FILE`: the regression gate (below).
- `--save-baseline FILE`: also save this run as a baseline.

Each model gets `run-<model>.json` with prompt versions and hashes, suite versions, every
answer and every check result. Each model also gets a review sheet, and `report.md` holds
the comparison table and every failed check.

## The regression gate

```powershell
uv run --env-file .env python -m deutschai.evals.run --baseline src/deutschai/evals/baselines/configured-routes.json
```

The command exits with status 1 in two cases:

- any measure dropped by more than 5 points against the baseline;
- any case that passed in the baseline fails now.

The baseline holds only the summary and which cases passed, no answers. Run it before any
change to a prompt, an output model, a route or a model, and save a new baseline once a
change is accepted.

The gate is strict on purpose: one case that fails is enough to stop a change. Models are not
deterministic, so a single failure can be noise. Look at the failing answer in `run-*.json`
before deciding. `gemini-3.8-flash` passed every case in every run after the phase 10
fixes (see the report), so on that model a failure is a real signal.

The `AI benchmark` GitHub workflow (`.github/workflows/ai-eval.yml`) runs the gate on demand.
It never runs on its own: every run costs money, and it needs the `DEUTSCHAI_GEMINI_API_KEY`
repository secret. It keeps the report as a build artifact. **The workflow has not run yet**:
the repository has no remote and no secret.

## Approving routes

In `config/tasks.yaml`, every route has `approved_by`. Production refuses routes where it is
`null` (`DEUTSCHAI_AI_ALLOW_UNAPPROVED_ROUTES` must be false there). A route should be approved
only after these steps:

1. The suites for its task have been reviewed by a teacher (`reviewed_by` set).
2. A run on that route passes the gate against the reviewed baseline.
3. Teachers have rated the review sheet for tasks that explain things.

Approval is a person's decision, so it records who approved the route, the date and the run,
for example `approved_by: "A. Teacher, 2027-01-15, run-configured-routes.json 2027-01-15"`.
**No route is approved yet**, because no teacher has reviewed the suites.

## Adding cases

1. Add the case to the suite's YAML with an `id`, `variables` and `checks`. Each check needs
   a `measure`.
2. Raise the suite's `version` if a case or check changed. Say why in a comment.
3. Run `uv run pytest tests/unit/test_eval_framework.py`. It checks that the case renders into
   its prompt and that case ids are unique.
4. Run the suite live, read the failures, and save a new baseline once the result is
   accepted.

Fix a check only when it is wrong, not when a model fails it. Say so in the suite file, as
the version 2 suites do.

## Limits

- **Small and self-written.** The 110 cases were written for this product and have not been
  reviewed by a teacher. They are not a sample of real learner texts, and no licensed
  learner corpus is used yet.
- **Checks find key facts, not quality.** A passing explanation contains the right facts. It
  can still be confusing.
- **The CEFR check is a length proxy.**
- **Small samples.** Each model ran 50 to 110 cases per run. One failure moves a measure by
  1–7 points.
- **Gemini only.** No OpenAI key exists, so the fallback routes have never been measured.
