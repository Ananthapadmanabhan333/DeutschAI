"use client";

import { Button } from "@deutschai/ui/button";
import { MicIcon, RotateCcwIcon, SquareIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { RECORDER_ERRORS, useRecorder } from "./use-recorder";

function clock(seconds: number) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Press to record, press again to stop; then listen to the take and send it, or record again.
 * ``onSubmit`` receives the recording; ``busy`` disables the controls while it is checked.
 * With ``autoSubmit`` the take is sent as soon as recording stops (short sentences: a learner
 * in the phase 11 check recorded but never pressed the separate send button).
 */
export function Recorder({
  maxSeconds,
  onSubmit,
  busy = false,
  submitLabel = "Check my recording",
  label = "Record",
  autoSubmit = false,
}: {
  maxSeconds: number;
  onSubmit: (recording: Blob) => void;
  busy?: boolean;
  submitLabel?: string;
  label?: string;
  autoSubmit?: boolean;
}) {
  const r = useRecorder({ maxSeconds, onTake: autoSubmit ? onSubmit : undefined });
  const recording = r.state === "recording";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border bg-card px-3 py-2.5 shadow-card">
        {recording ? (
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="rounded-full px-5"
            onClick={r.stop}
          >
            <SquareIcon aria-hidden />
            Stop
          </Button>
        ) : (
          <Button
            type="button"
            variant={r.take ? "outline" : "default"}
            size="lg"
            className="rounded-full px-5"
            disabled={busy || r.state === "starting"}
            onClick={() => {
              r.reset();
              void r.start();
            }}
          >
            {r.take ? <RotateCcwIcon aria-hidden /> : <MicIcon aria-hidden />}
            {r.take ? "Record again" : label}
          </Button>
        )}
        {(recording || r.take) && (
          <span className="text-sm tabular-nums text-muted-foreground" aria-live="off">
            {clock(r.elapsed)} / {clock(maxSeconds)}
          </span>
        )}
        {recording && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="size-2 animate-pulse rounded-full bg-destructive" aria-hidden />
            Recording
            <span
              className="h-2 w-24 overflow-hidden rounded-full bg-muted"
              role="meter"
              aria-label="Microphone level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(r.level * 100)}
            >
              <span
                className={cn(
                  "block h-full rounded-full bg-primary transition-[width] duration-75",
                  r.level > 0.9 && "bg-warning",
                )}
                style={{ width: `${Math.round(r.level * 100)}%` }}
              />
            </span>
          </span>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {recording ? "Recording started." : r.state === "done" ? "Recording stopped." : ""}
      </p>
      {r.error && (
        <p role="alert" className="text-sm text-destructive">
          {RECORDER_ERRORS[r.error]}
        </p>
      )}
      {r.take && !recording && (
        <div className="flex flex-wrap items-center gap-3">
          <audio controls src={r.take.url} className="h-9 max-w-full" aria-label="Your recording" />
          {!autoSubmit && (
            <Button type="button" disabled={busy} onClick={() => onSubmit(r.take!.blob)}>
              {submitLabel}
            </Button>
          )}
        </div>
      )}
      {r.take && !recording && !autoSubmit && !busy && (
        <p className="text-sm text-muted-foreground">
          Not sent yet. Listen back if you like, then press “{submitLabel}”.
        </p>
      )}
      {r.take?.quiet && !recording && (
        <p className="text-sm text-warning">
          This recording is very quiet. Speak closer to the microphone, or check that the right
          microphone is selected.
        </p>
      )}
    </div>
  );
}
