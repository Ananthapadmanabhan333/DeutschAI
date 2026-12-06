"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, TimerIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { ConsentPanel } from "@/components/speech/consent-panel";
import { speechErrorMessage } from "@/components/speech/errors";
import { ListenButton } from "@/components/speech/listen-button";
import { Recorder } from "@/components/speech/recorder";
import {
  speechKeys,
  submitTaskAnswer,
  type SpeakingTask,
  useSpeakingTask,
  useSpeechConsent,
} from "@/lib/api/queries";

export default function SpeakingTaskPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const task = useSpeakingTask(taskId);
  const consent = useSpeechConsent();
  if (task.isPending || consent.isPending) return <PageSkeleton />;
  if (task.isError) return <ErrorState title="There is no such speaking task" error={task.error} />;
  if (consent.isError) return <ErrorState error={consent.error} />;
  const t = task.data;
  return (
    <>
      <Link
        href="/speaking"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> Speaking
      </Link>
      <PageHeader title={t.title} description={`${t.level}. ${t.instructions}`} />
      <div className="max-w-2xl space-y-8">
        <section
          aria-labelledby="task-heading"
          className="space-y-4 rounded-2xl border bg-card p-5 shadow-card"
        >
          <h2 id="task-heading" className="sr-only">
            The task
          </h2>
          <p lang="de" className="text-xl font-medium">
            {t.prompt_de}
          </p>
          <ListenButton text={t.prompt_de} label="Listen to the task" />
          <div>
            <p className="text-sm font-medium">Talk about:</p>
            <ul lang="de" className="mt-1 list-disc space-y-0.5 pl-5">
              {t.content_points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-muted-foreground">
            Speak for up to {t.max_seconds} seconds; aim for at least {t.min_words} words.
          </p>
        </section>
        {consent.data.processing ? <Answer task={t} /> : <ConsentPanel consent={consent.data} />}
        {!t.reviewed && (
          <p className="text-xs text-muted-foreground">
            This task is original DeutschAI material that a German teacher hasn&apos;t reviewed yet.
            It is practice, not an exam.
          </p>
        )}
      </div>
    </>
  );
}

function Answer({ task }: { task: SpeakingTask }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [prep, setPrep] = useState<number | null>(null);
  const submit = useMutation({
    mutationFn: (recording: Blob) => submitTaskAnswer(task.id, recording),
    onSuccess: (attempt) => {
      queryClient.setQueryData(speechKeys.attempt(attempt.id), attempt);
      void queryClient.invalidateQueries({ queryKey: speechKeys.history });
      void queryClient.invalidateQueries({ queryKey: speechKeys.progress });
      router.push(`/speaking/attempts/${attempt.id}`);
    },
  });

  useEffect(() => {
    if (prep === null || prep <= 0) return;
    const timer = setTimeout(() => setPrep((p) => (p === null ? null : p - 1)), 1000);
    return () => clearTimeout(timer);
  }, [prep]);

  return (
    <section aria-labelledby="answer-heading" className="space-y-4">
      <h2 id="answer-heading" className="text-lg font-semibold">
        Your answer
      </h2>
      {task.prep_seconds > 0 && prep === null && (
        <Button variant="outline" onClick={() => setPrep(task.prep_seconds)}>
          <TimerIcon aria-hidden /> Start {task.prep_seconds} seconds of preparation
        </Button>
      )}
      {prep !== null && prep > 0 && (
        <p className="flex items-center gap-3 text-sm" role="timer" aria-live="off">
          Preparation: <span className="text-lg font-semibold tabular-nums">{prep} s</span>
          <Button variant="ghost" size="sm" onClick={() => setPrep(0)}>
            I&apos;m ready
          </Button>
        </p>
      )}
      <Recorder
        maxSeconds={task.max_seconds}
        busy={submit.isPending}
        label="Record my answer"
        submitLabel="Get feedback"
        onSubmit={(recording) => submit.mutate(recording)}
      />
      {submit.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" /> Transcribing and checking your answer. This takes a few
          seconds…
        </p>
      )}
      {submit.isError && (
        <p role="alert" className="text-sm text-destructive">
          {speechErrorMessage(submit.error)}
        </p>
      )}
    </section>
  );
}
