"use client";

import { Button } from "@deutschai/ui/button";
import { errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { AwardIcon, CheckCircle2Icon, CircleDashedIcon, XCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { type ExamAttempt, rescoreExamAttempt } from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import { enterDelay } from "@/lib/motion";
import { useCountUp } from "@/lib/use-count-up";
import { cn } from "@/lib/utils";

import { Notes } from "./exam-notice";
import { LABEL_NAMES, points } from "./labels";

const PART_STATUS: Record<string, string> = {
  scored: "",
  not_answered: "not answered",
  too_short: "too short to assess",
  no_speech: "nothing clear was heard",
  unavailable: "not scored yet",
  pending: "not done",
};

/** A module's percentage: counts up from zero when the result has just arrived. */
function Percent({ value, fresh }: { value: number; fresh: boolean }) {
  const shown = useCountUp(value, { from: fresh ? 0 : value });
  return <>{`${shown}%`}</>;
}

/** The result of a mock or practice: per module and part, the pass rules that could be
 * decided, and every note about what the scores mean.
 *
 * With ``fresh`` (the learner handed in the last part on this page) the result arrives: each
 * module's percentage counts up while its bar fills, and when every pass rule was met, one
 * quiet mark of success appears with the level-up tone (only if sound is on). A result opened
 * later is shown still. */
export function ResultView({
  attempt,
  onAttempt,
  fresh = false,
}: {
  attempt: ExamAttempt;
  onAttempt: (a: ExamAttempt) => void;
  fresh?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const result = attempt.result!;
  const passedAll = result.pass_rules.length > 0 && result.pass_rules.every((rule) => rule.passed);
  const celebrate = fresh && passedAll;
  const cued = useRef(false);
  useEffect(() => {
    if (!celebrate || cued.current) return;
    cued.current = true;
    playCue("levelUp");
  }, [celebrate]);
  const titles = new Map(
    attempt.blocks.flatMap((b) =>
      b.modules.flatMap((m) => m.parts.map((p) => [`${m.key}.${p.key}`, `${m.title} ${p.title}`])),
    ),
  );
  const unavailable = Object.values(result.modules).some((m) =>
    Object.values(m.parts).some((p) => p.status === "unavailable"),
  );

  async function rescore() {
    setBusy(true);
    try {
      onAttempt(await rescoreExamAttempt(attempt.id));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="result-heading" className="space-y-6">
      <div className="space-y-1">
        <h2 id="result-heading" className="text-2xl font-semibold">
          {attempt.mode === "mock" ? "Your mock result" : "Your practice result"}
        </h2>
        <p className="text-sm font-medium text-muted-foreground">{LABEL_NAMES[result.label]}</p>
        {celebrate && (
          <p
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-success/50 bg-success/10 px-3 py-1 text-sm font-medium text-success motion-safe:animate-enter"
            // After the bars have filled: the mark is the last thing to arrive.
            style={{ animationDelay: "600ms" }}
            data-celebration
          >
            <AwardIcon className="size-4" aria-hidden />
            Above every pass mark in this paper
          </p>
        )}
      </div>
      {result.pass_rules.length > 0 && (
        <ul className="space-y-2">
          {result.pass_rules.map((rule) => (
            <li
              key={rule.title}
              className={cn(
                "flex flex-wrap items-center gap-3 rounded-lg border p-4",
                rule.passed ? "border-success/50" : "border-destructive/40",
              )}
            >
              {rule.passed ? (
                <CheckCircle2Icon className="size-5 text-success" aria-hidden />
              ) : (
                <XCircleIcon className="size-5 text-destructive" aria-hidden />
              )}
              <span className="font-semibold">{rule.title}:</span>
              <span className="tabular-nums">
                {rule.percent}% (pass mark {rule.min_percent}%)
              </span>
              <span className="text-sm text-muted-foreground">
                {rule.passed
                  ? "Above the pass mark in this practice paper."
                  : "Below the pass mark in this practice paper."}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {Object.entries(result.modules).map(([key, m], index) => (
          <div key={key} className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-semibold">{m.title}</h3>
              <span className="text-xl font-semibold tabular-nums">
                {m.complete ? <Percent value={m.percent} fresh={fresh} /> : "…"}
              </span>
            </div>
            {m.complete && (
              <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                <div
                  className={cn(
                    "h-full origin-left rounded-full bg-primary",
                    fresh && "motion-safe:animate-fill-bar",
                  )}
                  style={{ width: `${m.percent}%`, ...(fresh ? enterDelay(index) : {}) }}
                  data-fill
                />
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {points(m.points)} of {points(m.max)} points
              {m.complete ? "" : " so far: a part still needs its score"}
            </p>
            <ul className="space-y-1 text-sm">
              {Object.entries(m.parts).map(([partKey, p]) => (
                <li key={partKey} className="flex justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    {p.status === "unavailable" && (
                      <CircleDashedIcon className="size-3.5 text-warning" aria-hidden />
                    )}
                    {titles.get(`${key}.${partKey}`) ?? partKey}
                    {PART_STATUS[p.status] ? (
                      <span className="text-muted-foreground">({PART_STATUS[p.status]})</span>
                    ) : null}
                  </span>
                  <span className="tabular-nums">
                    {points(p.points)} / {points(p.max)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {unavailable && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm">
          <span>A writing text couldn&apos;t be scored when you handed it in.</span>
          <Button type="button" size="sm" onClick={() => void rescore()} disabled={busy}>
            {busy && <Spinner label="Scoring" />}
            Score again
          </Button>
        </div>
      )}
      <Notes notes={result.notes} />
    </section>
  );
}
