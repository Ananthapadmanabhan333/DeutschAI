"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ArrowRightIcon, EyeIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { ConsentPanel } from "@/components/speech/consent-panel";
import { speechErrorMessage } from "@/components/speech/errors";
import { ListenButton } from "@/components/speech/listen-button";
import { Recorder } from "@/components/speech/recorder";
import { SentenceResult } from "@/components/speech/sentence-result";
import {
  speechKeys,
  submitSentence,
  type SentenceSet,
  type SpeechAttempt,
  useSentenceSet,
  useSpeechConsent,
} from "@/lib/api/queries";

export default function SentenceSetPage() {
  const { setId } = useParams<{ setId: string }>();
  const set = useSentenceSet(setId);
  const consent = useSpeechConsent();
  if (set.isPending || consent.isPending) return <PageSkeleton />;
  if (set.isError)
    return (
      <ErrorState
        title="There is no such set"
        error={set.error}
        onRetry={() => void set.refetch()}
      />
    );
  if (consent.isError) return <ErrorState error={consent.error} />;
  return (
    <>
      <Link
        href="/speaking"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> Speaking
      </Link>
      <PageHeader
        title={set.data.title}
        description={
          set.data.kind === "repeat"
            ? `Repeat after me, ${set.data.level}`
            : `Pronunciation, ${set.data.level}`
        }
      />
      <p className="mb-8 max-w-prose rounded-2xl border bg-card px-5 py-4 shadow-card text-sm">
        {set.data.focus}
      </p>
      {consent.data.processing ? (
        <Practice set={set.data} />
      ) : (
        <ConsentPanel consent={consent.data} />
      )}
    </>
  );
}

function Practice({ set }: { set: SentenceSet }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<number, SpeechAttempt>>({});
  const total = set.sentences.length;
  return (
    <div className="max-w-2xl space-y-6">
      <nav aria-label="Sentences" className="flex items-center justify-between gap-4">
        <Button
          variant="ghost"
          size="sm"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          <ArrowLeftIcon aria-hidden /> Previous
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          Sentence {index + 1} of {total}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={index === total - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          Next <ArrowRightIcon aria-hidden />
        </Button>
      </nav>
      <SentenceCard
        key={`${set.id}#${index}`}
        set={set}
        index={index}
        result={results[index]}
        onResult={(r) => setResults((old) => ({ ...old, [index]: r }))}
        onNext={index < total - 1 ? () => setIndex((i) => i + 1) : undefined}
      />
    </div>
  );
}

function SentenceCard({
  set,
  index,
  result,
  onResult,
  onNext,
}: {
  set: SentenceSet;
  index: number;
  result?: SpeechAttempt;
  onResult: (r: SpeechAttempt) => void;
  onNext?: () => void;
}) {
  const sentence = set.sentences[index]!;
  const queryClient = useQueryClient();
  // In repeat-after-me the sentence is heard first; the text can be shown at any time.
  const [shown, setShown] = useState(set.kind === "pronunciation");
  const check = useMutation({
    mutationFn: (recording: Blob) => submitSentence(set.id, index, recording),
    onSuccess: (attempt) => {
      onResult(attempt);
      void queryClient.invalidateQueries({ queryKey: speechKeys.history });
      void queryClient.invalidateQueries({ queryKey: speechKeys.progress });
    },
  });
  return (
    <div className="space-y-6 rounded-2xl border bg-card p-5 shadow-card">
      <div className="space-y-3">
        {shown ? (
          <p lang="de" className="text-2xl leading-snug font-medium">
            {sentence}
          </p>
        ) : (
          <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setShown(true)}>
            <EyeIcon aria-hidden /> Show the sentence
          </Button>
        )}
        <ListenButton text={sentence} label="Listen to the model" />
      </div>
      <Recorder
        maxSeconds={20}
        autoSubmit
        busy={check.isPending}
        onSubmit={(recording) => check.mutate(recording)}
      />
      {check.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" /> Listening to your recording…
        </p>
      )}
      {check.isError && (
        <p role="alert" className="text-sm text-destructive">
          {speechErrorMessage(check.error)}
        </p>
      )}
      {result && !check.isPending && (
        <div className="space-y-4 border-t pt-5">
          <SentenceResult attempt={result} />
          {onNext && (
            <Button onClick={onNext}>
              Next sentence <ArrowRightIcon aria-hidden />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
