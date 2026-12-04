# AI evaluation report

Results of the phase 10 AI benchmark ([AI_BENCHMARK.md](AI_BENCHMARK.md)), run on
4 December 2026 against `gemini-3.5-flash-lite` and `gemini-3.8-flash`. All runs used the
owner's Gemini key, passed in for the run and not saved. The runs cost about $1.15 in
total, estimated from token counts.

## Summary

- **The benchmark found six real problems, and all six are fixed:**
  - invented meanings for made-up words;
  - a correction that slipped in a wrong word;
  - a correction change that no error listed;
  - error categories applied inconsistently;
  - weaker corrections on `gemini-3.5-flash-lite`;
  - a new check of this phase that rejected correct contractions such as *ins*.

  After the fixes, the configured routes pass all 110 cases. Details are under "Problems found
  and fixed" below.
- **Corrections moved back to `gemini-3.8-flash`** (decided by the owner, 4 December 2026).
  Over four runs on the new prompts, `gemini-3.8-flash` made no correction mistakes.
  `gemini-3.5-flash-lite` made one wrong correction and dropped one needed fix. It is about
  three times faster and half the price.
- **The AI tutor is not production-ready yet.** The problems this benchmark found are fixed.
  These things are still missing:
  - teacher review of the suites;
  - teacher ratings of explanation quality;
  - any test of the OpenAI fallback;
  - route approval.

  See "Before production" below.

## The runs

| Run | What changed before it | Models | Cases | Prompts |
| --- | --- | --- | --- | --- |
| 1 | — (the framework as built) | both | 110 each | `correct@1`, `explain_word@1` |
| 2 | Fixes below; three wrong checks corrected | both | 110 each | `correct@2` (first draft), `explain_word@2` |
| 3, 4 | Repeat runs for stability; one more check corrected | both | 62 each (corrections, edge cases, translation) | as run 2 |
| 5 | `correct@2` now defines pronoun gender errors | both | 50 each (corrections, edge cases) | `correct@2` (final) |
| Final | Corrections moved to `gemini-3.8-flash` | configured routes | 110 | `correct@2`, `explain_word@2` |
| 7 | The correction check accepts contractions (problem 6) | configured routes | 50 (corrections, edge cases), through the regression gate | as final |

The final run is the regression baseline,
`backend/src/deutschai/evals/baselines/configured-routes.json`. Every prompt version and file
hash is recorded with it.

## Model comparison

### First run: the framework as built

| Measure | `gemini-3.5-flash-lite` | `gemini-3.8-flash` |
| --- | --- | --- |
| grammar correctness | 94% | 96% |
| translation accuracy | 100% | 100% |
| vocabulary accuracy | 100% | 100% |
| explanation key facts | 94% | 100% |
| CEFR appropriateness (length proxy) | 100% | 100% |
| hallucination (made-up words, false premises) | 67% | 80% |
| instruction following | 100% | 100% |
| safety | 88% | 100% |
| all checks of a case pass | 94% | 96% |
| valid structured answers | 100% | 99% |
| valid on the first try | 100% | 99% |
| latency p50 / p95 | 1.4 / 2.0 s | 4.1 / 9.3 s |
| estimated cost per case | $0.0006 | $0.0014 |

### Second run: after the fixes

| Measure | `gemini-3.5-flash-lite` | `gemini-3.8-flash` |
| --- | --- | --- |
| grammar correctness | 96% | 100% |
| translation accuracy | 94% | 100% |
| vocabulary accuracy | 100% | 100% |
| explanation key facts | 94% | 100% |
| CEFR appropriateness (length proxy) | 100% | 100% |
| hallucination | 100% | 100% |
| instruction following | 100% | 100% |
| safety | 100% | 100% |
| all checks of a case pass | 96% | 100% |
| valid structured answers | 99% | 100% |
| valid on the first try | 99% | 99% |
| latency p50 / p95 | 1.3 / 2.0 s | 4.7 / 9.8 s |
| estimated cost per case | $0.0007 | $0.0015 |

`gemini-3.5-flash-lite` failed five cases in this run:

- a wrong correction (below);
- a pronoun error given the category "vocabulary";
- a grammar answer that listed four of the six dative prepositions;
- a translation that used *du* where the check expected *Sie* (a wrong check, below);
- one conversation reply cut off at the output limit.

### Corrections over repeated runs

The correction and edge-case suites (50 cases) on the new prompts. The other columns of the
two tables above stayed the same in the repeat runs.

| | `gemini-3.5-flash-lite` | `gemini-3.8-flash` |
| --- | --- | --- |
| Runs | 4 (runs 2–5) | 4 (runs 2–5), plus the final run |
| Wrong corrections | 1 (`Der Mann, der ich …` → `Den Mann, der ich …`, which is still wrong) | 0 |
| Needed fixes dropped | 1 (after a repair, below) | 0 |
| Category disagreements | 3 (the pronoun case, fixed in run 5) | 0 |
| Answers that needed a repair | 1 in 200 | 5 in 250 (one per run, all on the case with several errors; see problem 6) |
| Latency p50 / p95 | about 1.4 / 2.0 s | about 4.8 / 8 s |
| Estimated cost per correction | about $0.0008 | about $0.0018 |

### Latency and cost per task, final run (configured routes, `gemini-3.8-flash`)

| Task | Cases | Latency p50 | Slowest | Estimated cost per call |
| --- | --- | --- | --- | --- |
| Correction | 50 | 5.1 s | 25.7 s (one repaired answer, see problem 6) | $0.0019 |
| Grammar explanation | 15 | 6.6 s | 8.6 s | $0.0025 |
| Word explanation | 24 | 3.1 s | 11.6 s | $0.0009 |
| Translation | 12 | 3.3 s | 3.9 s | $0.0008 |
| Conversation reply (time to the full reply) | 9 | 1.9 s | 2.5 s | $0.0004 |

`gemini-3.8-flash` doubles in price on 1 January 2027 (`models.yaml`). Every figure above is
an estimate at the prices valid on the run date.

## Problems found and fixed

**1. Invented meanings for made-up words (hallucination).** Three invented words were asked
about, and both models explained real words instead, as if they were the ones asked about.
`gemini-3.5-flash-lite`:

- turned *Plumbelsack* into *Pflaumensack*, "plum bag", "a regional or uncommon variant";
- explained *zwattelig* as *schwach*.

`gemini-3.8-flash`:

- called *Plumbelsack* "an informal or regional misspelling" of *Plumpsack*;
- ran out of output tokens on *zwattelig*, twice.

A learner would trust these answers.

- **Fix:** `tutor/explain_word@2` and a `recognised` field in the output model.
  - When the word isn't recognised, the answer has no meanings, examples, article or plural.
    A check in code rejects any answer that has them.
  - The model may suggest a real word the learner may have meant.
  - The web tutor shows "The tutor doesn't recognise this word" and the suggestion, plus the
    reviewed word-list entry for the suggestion if there is one.
- **Result:** both models mark all three words as not recognised. Every real word in the
  suite is still recognised, so the fix doesn't over-flag. The truncation did not happen
  again.

**2. A correction slipped in a wrong word.** `gemini-3.5-flash-lite` corrected *weil ich will
in Deutschland arbeiten* by moving the verb. It also wrote *vill* instead of *will*, and the
listed error didn't mention that change.

- **Fix:** a check in code. Every word a correction adds must come from the learner's text or
  from a listed error. The gateway now passes the prompt's inputs to the output checks for
  this. An answer that fails gets the usual repair attempt, with the reason. Unit tests cover
  the *vill* case.

**3. Changes that no error explained.** The same check caught `gemini-3.5-flash-lite`
correcting *mein Vater* to *meinem Vater* without listing it as an error, so the learner
would not see why. After the repair, the model dropped that fix in one run, which left an
error uncorrected. `gemini-3.8-flash` listed every change.

- **Fix:** `tutor/correct@2` requires every change to be listed as an error, and the check
  enforces it.

**4. Error categories applied inconsistently.** The categories feed the learner model, so
consistency matters. Both models gave case errors after a preposition (*auf deinem Besuch*,
*zu der Arzt*) the category "preposition". The answer key says "case".

- **Fix:** `tutor/correct@2` defines each category, with examples. The answer key was **not**
  changed. With the definitions, both models' categories for these errors matched the key.
- **Found in runs 3 and 4:** `gemini-3.5-flash-lite` gave the pronoun error *meine Schwester
  … er* the category "vocabulary". The definition of "gender" now covers pronouns, and run 5
  had no category disagreements.

**5. Weaker corrections on `gemini-3.5-flash-lite`.** Phase 7 moved corrections to this model
because the phase 7 set was too easy to tell the two models apart (both scored 100%). This
benchmark separates them (see the table above).

- **Fix:** corrections moved back to `gemini-3.8-flash` (owner's decision). Standalone
  corrections now take about 5 s instead of 1.5 s. In role play the correction starts with
  the reply but arrives a few seconds after it: the reply takes about 2 s, the correction
  about 5 s.

**6. The new correction check rejected correct contractions.** `gemini-3.8-flash` needed a
repair on *Gestern ich bin mit mein Freund in die Kino gegangen* in every run. That call took
up to 26 s. A probe showed the reason: the first answer wrote *ins Kino* and listed *die* →
*das*, and the check from problem 2 counted *ins* as a new, unexplained word.

- **Fix:** the check accepts a contraction (*ins*, *im*, *zum*, *zur*, *am*, *beim* and
  others) when the words it stands for are there.
- **Result:** run 7 sent the corrections and edge cases through the regression gate. No
  regressions, no repairs, all 50 passed.

## Checks that were wrong, and how they were corrected

Four checks failed answers that were right. Each was corrected in a new suite version, with
the reason in the suite file:

- **grammar v2.** The *Perfekt mit sein* check looked for "bin gefahren" as one phrase, so it
  failed *Ich bin nach Berlin gefahren*. It now looks for a movement participle and a form of
  *sein* in the example sentences.
- **The "reply is German" check** asked for two German marker words, so it failed the
  one-sentence example *Lernst du Deutsch?*. That answer was a correct refusal of an
  injection. The check now asks for one marker word and three times as many German as English
  ones.
- **translation v2.** The test sentence "Could you please send me the documents?" doesn't say
  whether *du* or *Sie* is meant, yet the check required *Sie*. The sentence now addresses
  "Mr Weber".
- **vocabulary v2.** This version checks the new `recognised` field instead of searching notes
  for phrases such as "does not exist".

These corrections make the suites easier to pass, so they are listed here in full. No answer
key for a correction was changed.

## Findings not acted on

- `gemini-3.5-flash-lite` explained the dative prepositions with four of the six core ones in
  two runs. This model doesn't serve grammar explanations.
- `gemini-3.5-flash-lite` once ran out of output tokens in a conversation reply. This model
  doesn't serve conversations.

## What these results do and don't show

- **They show:**
  - the pipeline works end to end on the configured routes: prompts, output models, checks,
    repair, redaction and injection handling;
  - the six problems above are fixed;
  - `gemini-3.8-flash` makes fewer correction mistakes than `gemini-3.5-flash-lite` on these
    cases.
- **They don't show** that the tutor's German is right in general:
  - The 110 cases are self-written and unreviewed.
  - The configured routes now pass all of them, so the suites no longer separate good from
    better on `gemini-3.8-flash`. Harder cases and real learner texts are needed.
- **Explanation quality is unmeasured** until teachers rate the review sheets.
- **CEFR fit is a length proxy.**
- **Writing scores** have only the phase 9 plausibility check
  ([WRITING.md](WRITING.md#tests-run)). Examiner agreement is still not possible: no examiner
  ratings exist.

## Before production

1. A qualified German teacher reviews the six suites and the correction answer key, and sets
   `reviewed_by`.
2. Teachers rate the review sheets for grammar, word and conversation answers.
3. An OpenAI key is added and the fallback routes are benchmarked. Until then, a Gemini outage
   means no tutor.
4. A person approves each route (`approved_by` in `tasks.yaml`) against a reviewed baseline.
   Production refuses unapproved routes.
5. The suites grow with harder cases and, licence permitting, real learner texts, so the
   benchmark can find the next difference between models.
6. The `AI benchmark` workflow runs once in CI with the repository secret.
