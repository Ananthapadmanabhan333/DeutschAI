"use client";

import type { SpeechAttempt } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import { ReportButton } from "@/components/tutor/report-button";

const POINT_LABEL = { covered: "Covered", partly: "Partly", missing: "Missing" } as const;

/** A spoken answer: the transcript (unclear words marked), fluency and the AI feedback. */
export function TaskResult({ attempt }: { attempt: SpeechAttempt }) {
  const unsure = new Set(attempt.unsure_words.map((w) => w.toLowerCase()));
  const f = attempt.feedback;
  return (
    <div className="space-y-8">
      {attempt.outcome !== "scored" && (
        <p role="status" className="rounded-md border border-warning/40 bg-warning/5 px-4 py-3">
          {attempt.hint ?? "Please record your answer again."}
        </p>
      )}
      <section aria-labelledby="transcript-heading" className="space-y-2">
        <h2 id="transcript-heading" className="text-lg font-semibold">
          What the recogniser heard
        </h2>
        <p lang="de" className="rounded-2xl border bg-card px-5 py-4 shadow-card leading-relaxed">
          {attempt.transcript
            ? attempt.transcript.split(/(\s+)/).map((part, i) => {
                const bare = part.replace(/[^\p{L}\p{N}'’-]/gu, "").toLowerCase();
                return unsure.has(bare) ? (
                  <span
                    key={i}
                    className="border-b-2 border-dotted border-muted-foreground text-muted-foreground"
                    title="The recogniser wasn't sure of this word"
                  >
                    {part}
                  </span>
                ) : (
                  part
                );
              })
            : "Nothing was heard."}
        </p>
        <p className="text-xs text-muted-foreground">
          Words with a dotted line were unclear to the recogniser; they are never counted as your
          mistakes. Speech recognition can also miss small grammar errors, such as a wrong article,
          because it tends to hear correct German.
        </p>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div>
            <dt className="inline text-muted-foreground">Words: </dt>
            <dd className="inline">{attempt.fluency.words}</dd>
          </div>
          {attempt.fluency.words_per_minute !== null && (
            <div>
              <dt className="inline text-muted-foreground">Speed: </dt>
              <dd className="inline">{attempt.fluency.words_per_minute} words per minute</dd>
            </div>
          )}
          <div>
            <dt className="inline text-muted-foreground">Pauses of 0.7 s or more: </dt>
            <dd className="inline">
              {attempt.fluency.pauses}
              {attempt.fluency.pauses > 0 &&
                ` (longest ${attempt.fluency.longest_pause_seconds.toFixed(1)} s)`}
            </dd>
          </div>
        </dl>
      </section>

      {attempt.feedback_status === "unavailable" && (
        <p role="status" className="text-sm text-muted-foreground">
          Feedback on this answer isn&apos;t available right now. Your transcript is saved; record
          the answer again later to get feedback.
        </p>
      )}

      {f && (
        <>
          <section aria-labelledby="summary-heading" className="space-y-3">
            <h2 id="summary-heading" className="text-lg font-semibold">
              Feedback
            </h2>
            <p>{f.summary}</p>
            <ul className="space-y-2">
              {f.content_points.map((p, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span
                    className={cn(
                      "w-16 shrink-0 font-medium",
                      p.status === "covered" && "text-success",
                      p.status === "partly" && "text-warning",
                      p.status === "missing" && "text-destructive",
                    )}
                  >
                    {POINT_LABEL[p.status]}
                  </span>
                  <span>
                    <span lang="de" className="font-medium">
                      {p.point}
                    </span>
                    : {p.note}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {f.corrections.length > 0 && (
            <section aria-labelledby="corrections-heading" className="space-y-3">
              <h2 id="corrections-heading" className="text-lg font-semibold">
                Corrections
              </h2>
              <ul className="space-y-3">
                {f.corrections.map((c, i) => (
                  <li
                    key={i}
                    className="space-y-1 rounded-2xl border bg-card px-5 py-4 shadow-card"
                  >
                    <p lang="de">
                      <del className="text-destructive">{c.wrong}</del> →{" "}
                      <ins className="font-medium text-success no-underline">{c.right}</ins>
                    </p>
                    <p className="text-sm text-muted-foreground">{c.explanation}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            {f.strengths.length > 0 && (
              <section aria-labelledby="strengths-heading" className="space-y-2">
                <h2 id="strengths-heading" className="text-base font-semibold">
                  What went well
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {f.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
            {f.improvements.length > 0 && (
              <section aria-labelledby="improve-heading" className="space-y-2">
                <h2 id="improve-heading" className="text-base font-semibold">
                  What to work on
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {f.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
            {f.vocabulary.length > 0 && (
              <section aria-labelledby="vocabulary-heading" className="space-y-2">
                <h2 id="vocabulary-heading" className="text-base font-semibold">
                  Words and phrases
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {f.vocabulary.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section aria-labelledby="better-heading" className="space-y-2">
            <h2 id="better-heading" className="text-lg font-semibold">
              A natural answer
            </h2>
            <p lang="de" className="rounded-2xl bg-secondary/60 px-5 py-4 leading-relaxed">
              {f.better_version}
            </p>
          </section>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-xs text-muted-foreground">
              Feedback written by AI ({attempt.feedback_model}) from the transcript. It can be
              wrong.
            </p>
            <ReportButton feature="speaking" sourceId={attempt.id} />
          </div>
        </>
      )}
    </div>
  );
}
