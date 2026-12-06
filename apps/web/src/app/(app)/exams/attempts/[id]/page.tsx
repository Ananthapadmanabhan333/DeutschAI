"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ClockIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import { ExamNotice, Notes } from "@/components/exams/exam-notice";
import { countdown } from "@/components/exams/labels";
import { type Answers, PartView } from "@/components/exams/part-view";
import { ResultView } from "@/components/exams/result-view";
import {
  type ExamAttempt,
  type ExamBlock,
  abandonExamAttempt,
  examKeys,
  saveExamAnswers,
  startExamBlock,
  submitExamBlock,
  useExamAttempt,
} from "@/lib/api/queries";

/** The number of each part's first item, counting through its module like an exam paper. */
function firstNumbers(block: ExamBlock): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of block.modules) {
    let next = 1;
    for (const p of m.parts) {
      out[p.key] = next;
      next += p.items.length;
    }
  }
  return out;
}

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const attempt = useExamAttempt(id);
  const queryClient = useQueryClient();
  const setAttempt = useCallback(
    (a: ExamAttempt) => {
      queryClient.setQueryData(examKeys.attempt(a.id), a);
      void queryClient.invalidateQueries({ queryKey: ["exams"], refetchType: "none" });
    },
    [queryClient],
  );
  // A result that arrives while this page is open (the learner handed in the last part here)
  // is shown with its transition; one opened later is shown still.
  const status = attempt.data?.status;
  const [lastStatus, setLastStatus] = useState(status);
  const [finishedHere, setFinishedHere] = useState(false);
  if (status !== lastStatus) {
    setLastStatus(status);
    if (lastStatus === "in_progress" && status === "completed") setFinishedHere(true);
  }

  if (attempt.isPending) return <Skeleton className="h-96" />;
  if (attempt.isError)
    return <ErrorState error={attempt.error} onRetry={() => void attempt.refetch()} />;
  const a = attempt.data;
  const current = a.blocks.find((b) => b.status !== "submitted");
  const title =
    a.mode === "mock" ? `Mock exam: ${a.paper_title}` : `Practice: ${a.blocks[0]?.title}`;

  return (
    <>
      <Link
        href={`/exams/papers/${a.paper_id}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> {a.paper_title}
      </Link>
      <PageHeader
        title={title}
        description={`${a.short_name} format. ${a.mode === "mock" ? "Timed, in the exam's order." : "Untimed; check your answers when you are ready."}`}
      />
      <ExamNotice className="mb-6 max-w-prose" />
      {a.mode === "mock" && a.blocks.length > 1 && (
        <ol className="mb-8 flex flex-wrap gap-2 text-sm" aria-label="Parts of this mock">
          {a.blocks.map((b) => (
            <li
              key={b.key}
              aria-current={b.key === current?.key ? "step" : undefined}
              className={`rounded-full border px-3 py-1 ${b.key === current?.key ? "border-primary font-medium" : b.status === "submitted" ? "text-muted-foreground" : ""}`}
            >
              {b.title}
              {b.status === "submitted" ? " ✓" : ""}
            </li>
          ))}
        </ol>
      )}
      {a.status === "abandoned" ? (
        <p>You ended this mock early. Nothing more is scored.</p>
      ) : a.status === "completed" ? (
        <div className="space-y-10">
          <ResultView attempt={a} onAttempt={setAttempt} fresh={finishedHere} />
          <section aria-labelledby="review-heading" className="space-y-4">
            <h2 id="review-heading" className="text-2xl font-semibold">
              Your answers
            </h2>
            {a.blocks.map((b) => (
              <details key={b.key} className="rounded-lg border p-4" open={a.blocks.length === 1}>
                <summary className="cursor-pointer font-semibold">{b.title}</summary>
                <div className="mt-4 space-y-8">
                  {b.modules.flatMap((m) =>
                    m.parts.map((p) => (
                      <PartView
                        key={`${m.key}.${p.key}`}
                        firstNumber={firstNumbers(b)[p.key]}
                        attemptId={a.id}
                        part={p}
                        editable={false}
                        answers={{}}
                        onAnswer={() => undefined}
                        text={p.writing?.text ?? ""}
                        onText={() => undefined}
                        onAttempt={setAttempt}
                      />
                    )),
                  )}
                </div>
              </details>
            ))}
          </section>
        </div>
      ) : current ? (
        current.status === "not_started" ? (
          <BlockIntro attempt={a} block={current} onAttempt={setAttempt} />
        ) : (
          <BlockRunner
            key={current.key}
            attempt={a}
            block={current}
            receivedAt={attempt.dataUpdatedAt}
            onAttempt={setAttempt}
          />
        )
      ) : null}
      {a.status === "in_progress" && a.mode === "mock" && (
        <EndMock attempt={a} onAttempt={setAttempt} />
      )}
    </>
  );
}

function BlockIntro({
  attempt,
  block,
  onAttempt,
}: {
  attempt: ExamAttempt;
  block: ExamBlock;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const [busy, setBusy] = useState(false);
  const parts = block.modules.flatMap((m) => m.parts);
  return (
    <section
      aria-labelledby="intro-heading"
      className="max-w-prose space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <h2 id="intro-heading" className="text-2xl font-semibold">
        {block.title}: {block.minutes} minutes
      </h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="font-medium">{p.title}:</span> {p.description}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        The clock starts when you press Start and doesn&apos;t stop if you leave the page. Your
        answers are saved as you go.
      </p>
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            onAttempt(await startExamBlock(attempt.id, block.key));
          } catch (e) {
            toast.error(errorMessage(e));
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner label="Starting" /> : <ClockIcon aria-hidden />}
        Start {block.title}
      </Button>
    </section>
  );
}

/** Seconds left on the server's clock. ``receivedAt`` is when the attempt (with the server's
 * time) arrived, so the deadline is moved onto the device clock once and a wrong device time
 * doesn't change it. ``onExpire`` runs once the time is up. */
function useRemaining(
  deadline: string | null | undefined,
  serverNow: string,
  receivedAt: number,
  onExpire: () => void,
) {
  const [left, setLeft] = useState<number | null>(null);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (!deadline) return;
    const endsAt = Date.parse(deadline) - (Date.parse(serverNow) - receivedAt);
    const tick = () => {
      const seconds = (endsAt - Date.now()) / 1000;
      setLeft(seconds);
      if (seconds <= 0) expire.current();
    };
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [deadline, serverNow, receivedAt]);
  return deadline ? left : null;
}

function BlockRunner({
  attempt,
  block,
  receivedAt,
  onAttempt,
}: {
  attempt: ExamAttempt;
  block: ExamBlock;
  receivedAt: number;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const parts = block.modules.flatMap((m) => m.parts);
  const numbers = firstNumbers(block);
  const [answers, setAnswers] = useState<Answers>({});
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(parts.filter((p) => p.writing).map((p) => [p.key, p.writing?.text ?? ""])),
  );
  const pending = useRef<{ answers: Answers; texts: Record<string, string> }>({
    answers: {},
    texts: {},
  });
  const [saved, setSaved] = useState<"saved" | "saving" | "unsaved" | "error">("saved");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const handedIn = useRef(false);
  const practice = attempt.mode === "practice";

  const flush = useCallback(async () => {
    const batch = pending.current;
    if (Object.keys(batch.answers).length === 0 && Object.keys(batch.texts).length === 0) return;
    pending.current = { answers: {}, texts: {} };
    setSaved("saving");
    try {
      await saveExamAnswers(attempt.id, block.key, batch);
      setSaved("saved");
    } catch {
      pending.current = {
        answers: { ...batch.answers, ...pending.current.answers },
        texts: { ...batch.texts, ...pending.current.texts },
      };
      setSaved("error");
    }
  }, [attempt.id, block.key]);

  useEffect(() => {
    if (saved !== "unsaved") return;
    const timer = window.setTimeout(() => void flush(), 800);
    return () => window.clearTimeout(timer);
  }, [saved, answers, texts, flush]);

  const handIn = useCallback(async () => {
    if (handedIn.current) return;
    handedIn.current = true;
    setSubmitting(true);
    try {
      await flush();
      onAttempt(await submitExamBlock(attempt.id, block.key));
    } catch (e) {
      handedIn.current = false;
      toast.error(errorMessage(e));
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }, [attempt.id, block.key, flush, onAttempt]);

  // Time is up: hand in what was saved. The server would close the part anyway.
  const left = useRemaining(block.deadline_at, attempt.server_now, receivedAt, () => {
    void handIn();
  });

  const warn = left !== null && left <= 300;
  return (
    <div className="space-y-8">
      <div className="sticky top-0 z-10 -mx-2 flex flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-2 py-3 backdrop-blur">
        <h2 className="text-lg font-semibold">{block.title}</h2>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted-foreground" aria-live="polite">
            {saved === "saving"
              ? "Saving…"
              : saved === "error"
                ? "Not saved: check your connection"
                : saved === "unsaved"
                  ? "Unsaved changes"
                  : "Saved"}
          </span>
          {left !== null && (
            <span
              className={`flex items-center gap-1.5 font-semibold tabular-nums ${warn ? "text-destructive" : ""}`}
              role="timer"
              aria-label={`Time left: ${countdown(left)}`}
            >
              <ClockIcon className="size-4" aria-hidden />
              {countdown(left)}
            </span>
          )}
        </div>
        {left !== null &&
          (left <= 300 && left > 295 ? (
            <span className="sr-only" role="alert">
              Five minutes left.
            </span>
          ) : left <= 60 && left > 55 ? (
            <span className="sr-only" role="alert">
              One minute left.
            </span>
          ) : null)}
      </div>
      {parts.map((p) => (
        <PartView
          key={p.key}
          firstNumber={numbers[p.key]}
          attemptId={attempt.id}
          part={p}
          editable={!submitting}
          answers={answers}
          onAnswer={(item, response) => {
            setAnswers((all) => ({ ...all, [item]: response }));
            pending.current.answers[item] = response;
            setSaved("unsaved");
          }}
          text={texts[p.key] ?? ""}
          onText={(text) => {
            setTexts((all) => ({ ...all, [p.key]: text }));
            pending.current.texts[p.key] = text;
            setSaved("unsaved");
          }}
          onAttempt={onAttempt}
        />
      ))}
      <div className="flex flex-wrap items-center gap-3 border-t pt-6">
        {confirming ? (
          <>
            <span className="text-sm">
              {practice
                ? "Check your answers now?"
                : `Hand in ${block.title}? You can't change it afterwards.`}
            </span>
            <Button type="button" onClick={() => void handIn()} disabled={submitting}>
              {submitting && <Spinner label="Handing in" />}
              {practice ? "Yes, check them" : "Yes, hand it in"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
          </>
        ) : (
          <Button type="button" onClick={() => setConfirming(true)} disabled={submitting}>
            {submitting && <Spinner label="Handing in" />}
            {practice ? "Check my answers" : `Hand in ${block.title}`}
          </Button>
        )}
        {submitting && parts.some((p) => p.writing) && (
          <span className="text-sm text-muted-foreground" role="status">
            Scoring your text takes a few seconds…
          </span>
        )}
      </div>
      <Notes notes={attempt.notes.slice(1)} title="About this paper" />
    </div>
  );
}

function EndMock({
  attempt,
  onAttempt,
}: {
  attempt: ExamAttempt;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const [sure, setSure] = useState(false);
  return (
    <div className="mt-12 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
      {sure ? (
        <>
          <span>End the mock now? Parts not handed in are not scored.</span>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={async () => {
              try {
                onAttempt(await abandonExamAttempt(attempt.id));
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            End the mock
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSure(false)}>
            Keep going
          </Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="ghost" onClick={() => setSure(true)}>
          End this mock early
        </Button>
      )}
    </div>
  );
}
