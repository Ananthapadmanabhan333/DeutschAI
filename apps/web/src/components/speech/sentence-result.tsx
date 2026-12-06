"use client";

import type { SpeechAttempt } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const STATUS_TEXT = {
  clear: "heard clearly",
  unsure: "the recogniser wasn't sure: not counted",
  different: "heard as another word",
  missing: "not heard",
} as const;

/** How each word of the sentence was heard, with clarity and speed. */
export function SentenceResult({ attempt }: { attempt: SpeechAttempt }) {
  const words = attempt.words ?? [];
  const problems = words.filter((w) => w.status === "different" || w.status === "missing");
  return (
    <div className="space-y-4">
      {attempt.outcome === "scored" ? (
        <p className="text-lg">
          <span className="text-3xl font-semibold tabular-nums">{attempt.clarity_percent}%</span> of
          the words were heard clearly
        </p>
      ) : (
        <p role="status" className="rounded-2xl border border-warning/40 bg-warning/5 px-5 py-4">
          {attempt.hint ?? "Please record the sentence again."}
        </p>
      )}
      <p lang="de" className="flex flex-wrap gap-x-1.5 gap-y-2 text-lg leading-relaxed">
        {words.map((w, i) => (
          <span
            key={i}
            title={
              STATUS_TEXT[w.status] + (w.heard && w.status !== "clear" ? ` (“${w.heard}”)` : "")
            }
            className={cn(
              "rounded px-1",
              w.status === "clear" && "bg-success/10",
              w.status === "unsure" && "border-b-2 border-dotted border-muted-foreground",
              w.status === "different" && "bg-destructive/10 text-destructive",
              w.status === "missing" && "bg-destructive/10 text-destructive line-through",
            )}
          >
            {w.word}
            <span className="sr-only">: {STATUS_TEXT[w.status]}</span>
          </span>
        ))}
      </p>
      {problems.length > 0 && (
        <ul className="space-y-1 text-sm">
          {problems.map((w, i) => (
            <li key={i}>
              <span lang="de" className="font-medium">
                {w.word}
              </span>
              {w.status === "different" ? (
                <>
                  {" "}
                  was heard as{" "}
                  <span lang="de" className="font-medium">
                    {w.heard}
                  </span>
                  . Listen to the model and compare the sounds.
                </>
              ) : (
                " wasn't heard. Say every word clearly."
              )}
            </li>
          ))}
        </ul>
      )}
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <div>
          <dt className="inline">The recogniser heard: </dt>
          <dd lang="de" className="inline">
            “{attempt.transcript || "nothing"}”
          </dd>
        </div>
        {attempt.fluency.words_per_minute !== null && (
          <div>
            <dt className="inline">Speed: </dt>
            <dd className="inline">{attempt.fluency.words_per_minute} words per minute</dd>
          </div>
        )}
        {attempt.fluency.pauses > 0 && (
          <div>
            <dt className="inline">Pauses of 0.7 s or more: </dt>
            <dd className="inline">{attempt.fluency.pauses}</dd>
          </div>
        )}
      </dl>
      {attempt.outcome === "scored" && attempt.hint && (
        <p className="text-sm text-warning">{attempt.hint}</p>
      )}
      <p className="text-xs text-muted-foreground">{attempt.note}</p>
    </div>
  );
}
