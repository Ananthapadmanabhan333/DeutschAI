"use client";

import { Button } from "@deutschai/ui/button";
import { Spinner } from "@deutschai/ui/spinner";
import { useMutation } from "@tanstack/react-query";
import { MicIcon, PlayIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { WordCard } from "@/components/learning/word-card";
import { speechErrorMessage } from "@/components/speech/errors";
import { Recorder } from "@/components/speech/recorder";
import { SentenceResult } from "@/components/speech/sentence-result";
import {
  type LessonAudio,
  putAudioProgress,
  submitShadowing,
  useAddCards,
  useSpeechConsent,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import { AudioPlayer, mediaUrl, type PlayerHandle } from "./audio-player";

/**
 * A recording in a lesson: the player, the transcript (after listening, unless the lesson
 * shows it from the start), each sentence to replay or shadow, the recording's words, and
 * who made it.
 */
export function RecordingView({
  audio,
  transcript = "after_listening",
  instructions,
}: {
  audio: LessonAudio;
  transcript?: "after_listening" | "always";
  instructions?: string;
}) {
  const player = useRef<PlayerHandle>(null);
  const [now, setNow] = useState(0);
  const [heard, setHeard] = useState(false);
  const [shown, setShown] = useState(transcript === "always");
  const [shadowing, setShadowing] = useState<number | null>(null);
  const segments = audio.segments;
  const current = segments.findIndex((s) => now >= s.start_ms && now < s.end_ms);

  return (
    <section aria-label={`Recording: ${audio.title}`} className="space-y-4">
      {instructions && <p className="text-muted-foreground">{instructions}</p>}
      <AudioPlayer
        ref={player}
        src={mediaUrl(audio.url)}
        label={audio.title}
        durationMs={audio.duration_ms}
        onTime={setNow}
        onProgress={(e) => {
          if (e.ended) setHeard(true);
          void putAudioProgress(audio.id, {
            position_ms: e.positionMs,
            duration_ms: e.durationMs,
            rate: e.rate,
            started: e.started,
            ended: e.ended,
          }).catch(() => undefined); // progress is a convenience: playback never fails for it
        }}
      />

      {shown || heard ? (
        <ol className="space-y-2" aria-label="Transcript">
          {segments.map((segment, i) => (
            <li
              key={i}
              aria-current={i === current ? "true" : undefined}
              className={cn(
                // The sentence being played is marked; the mark moves to the next one with a
                // short cross-fade, so the eye can follow where the recording is.
                "rounded-lg border bg-card px-3 py-2 transition-colors duration-300 ease-standard",
                i === current && "border-primary bg-secondary/50",
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <p lang="de" className="min-w-0 flex-1 text-lg leading-snug">
                  {segment.text}
                </p>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Play this sentence: ${segment.text}`}
                    onClick={() => player.current?.playFrom(segment.start_ms, segment.end_ms)}
                  >
                    <PlayIcon aria-hidden /> Play
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={shadowing === i ? "secondary" : "ghost"}
                    aria-expanded={shadowing === i}
                    aria-label={`Shadow this sentence: ${segment.text}`}
                    onClick={() => setShadowing((s) => (s === i ? null : i))}
                  >
                    <MicIcon aria-hidden /> Shadow
                  </Button>
                </div>
              </div>
              {shadowing === i && <Shadow audioId={audio.id} index={i} />}
            </li>
          ))}
        </ol>
      ) : (
        <Button type="button" variant="outline" onClick={() => setShown(true)}>
          Show the transcript
        </Button>
      )}
      {!shown && !heard && (
        <p className="text-sm text-muted-foreground">
          The transcript opens when you have listened to the end. Try to understand it first.
        </p>
      )}

      {audio.vocabulary.length > 0 && <Words audio={audio} />}

      <p className="text-xs text-muted-foreground">
        {audio.attribution ?? audio.speakers.join(", ")}
        {audio.licence_url ? (
          <>
            {" "}
            (
            <a
              href={audio.licence_url}
              className="underline"
              rel="license noreferrer"
              target="_blank"
            >
              {audio.licence}
            </a>
            )
          </>
        ) : (
          ` (${audio.licence})`
        )}
        {audio.source_url && (
          <>
            {" · "}
            <a href={audio.source_url} className="underline" rel="noreferrer" target="_blank">
              Source
            </a>
          </>
        )}
      </p>
    </section>
  );
}

/** Repeat one sentence: recorded, recognised and scored like a speaking exercise. */
function Shadow({ audioId, index }: { audioId: string; index: number }) {
  const consent = useSpeechConsent();
  const check = useMutation({
    mutationFn: (recording: Blob) => submitShadowing(audioId, index, recording),
  });
  if (consent.isPending) return <Spinner className="mt-2 size-4" />;
  if (!consent.data?.processing) {
    return (
      <p className="mt-2 text-sm">
        Shadowing records your voice.{" "}
        <Link
          href="/speaking"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Allow voice processing on the Speaking page
        </Link>{" "}
        first.
      </p>
    );
  }
  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <p className="text-sm text-muted-foreground">
        Play the sentence, then repeat it at the same speed and melody.
      </p>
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
      {check.data && <SentenceResult attempt={check.data} />}
    </div>
  );
}

function Words({ audio }: { audio: LessonAudio }) {
  const add = useAddCards();
  const ids = audio.vocabulary.map((w) => w.id);
  return (
    <details className="rounded-2xl border bg-card px-5 py-4 shadow-card">
      <summary className="cursor-pointer font-medium">
        Words in this recording ({audio.vocabulary.length})
      </summary>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {audio.vocabulary.map((word) => (
          <li key={word.id}>
            <WordCard word={word} className="h-full" />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={add.isPending || add.isSuccess}
          onClick={() => add.mutate(ids)}
        >
          {add.isSuccess ? "Added to your reviews" : "Add them to my reviews"}
        </Button>
        {add.isError && (
          <span role="alert" className="text-sm text-destructive">
            The words could not be added. Try again.
          </span>
        )}
      </div>
    </details>
  );
}
