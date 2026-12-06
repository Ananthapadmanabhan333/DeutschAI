"use client";

import { Button } from "@deutschai/ui/button";
import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";

import { readPublicEnv } from "@/lib/env";
import { cn } from "@/lib/utils";

export const SPEEDS = [0.75, 0.9, 1, 1.25] as const;

/** An audio link from the API (a signed path) as a full URL. */
export function mediaUrl(path: string): string {
  return path.startsWith("http") ? path : `${readPublicEnv().apiUrl.replace(/\/+$/, "")}${path}`;
}

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export interface PlayerHandle {
  /** Plays from a position (milliseconds), optionally stopping at another. */
  playFrom: (startMs: number, endMs?: number) => void;
}

export interface ProgressEvent {
  positionMs: number;
  durationMs: number;
  rate: number;
  started: boolean;
  ended: boolean;
}

/**
 * A player for a recording or a clip of one: play and pause, seek, speed (the pitch stays the
 * same) and restart. ``onTime`` reports the position for transcript highlighting;
 * ``onProgress`` reports listening progress when a play starts, every few seconds, and at
 * the end.
 */
export function AudioPlayer({
  src,
  label,
  startMs = 0,
  endMs,
  durationMs,
  onTime,
  onProgress,
  ref,
  compact = false,
}: {
  src: string;
  label: string;
  startMs?: number;
  endMs?: number;
  durationMs?: number;
  onTime?: (ms: number) => void;
  onProgress?: (event: ProgressEvent) => void;
  ref?: React.Ref<PlayerHandle>;
  compact?: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number | null>(endMs ?? null);
  const lastReport = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(startMs);
  const [total, setTotal] = useState(durationMs ?? 0);
  const [rate, setRate] = useState(1);
  const [error, setError] = useState(false);
  const clipEnd = endMs ?? total;
  const clipLength = Math.max(clipEnd - startMs, 0);

  function report(extra: Partial<ProgressEvent> = {}) {
    if (!onProgress || !total) return;
    onProgress({
      positionMs: Math.round((audio.current?.currentTime ?? 0) * 1000),
      durationMs: Math.round(total),
      rate,
      started: false,
      ended: false,
      ...extra,
    });
  }

  /** Pauses at the clip or sentence end; true when it stopped. */
  function stopIfDone(el: HTMLAudioElement): boolean {
    if (stopAt.current === null || el.currentTime * 1000 < stopAt.current) return false;
    el.pause();
    if (stopAt.current >= clipEnd - 50) report({ ended: endMs === undefined });
    stopAt.current = endMs ?? null;
    return true;
  }

  // timeupdate fires only about every 250 ms: too late to stop before the next word, so the
  // end is also checked every frame while playing.
  function watch() {
    const el = audio.current;
    if (!el || el.paused || stopAt.current === null || stopIfDone(el)) return;
    requestAnimationFrame(watch);
  }

  function play(fromMs?: number, untilMs?: number) {
    const el = audio.current;
    if (!el) return;
    if (fromMs !== undefined) el.currentTime = fromMs / 1000;
    else if (el.currentTime * 1000 >= (stopAt.current ?? total) - 50 || el.ended) {
      el.currentTime = startMs / 1000;
    }
    stopAt.current = untilMs ?? endMs ?? null;
    el.playbackRate = rate;
    const fromStart = el.currentTime * 1000 <= startMs + 200;
    void el.play().then(
      () => {
        if (fromStart) report({ started: true });
        requestAnimationFrame(watch);
      },
      () => setError(true),
    );
  }

  useImperativeHandle(ref, () => ({ playFrom: (s, e) => play(s, e) }));

  useEffect(() => {
    const el = audio.current;
    if (el) el.playbackRate = rate;
  }, [rate]);

  return (
    <div className={cn("space-y-2", !compact && "rounded-lg border bg-card p-3")}>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        aria-label={label}
        onLoadedMetadata={(e) => {
          const ms = e.currentTarget.duration * 1000;
          if (Number.isFinite(ms) && ms > 0) setTotal(Math.round(ms));
          if (startMs) e.currentTarget.currentTime = startMs / 1000;
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setError(true)}
        onTimeUpdate={(e) => {
          const ms = e.currentTarget.currentTime * 1000;
          setPosition(ms);
          onTime?.(ms);
          if (stopIfDone(e.currentTarget)) return;
          if (Date.now() - lastReport.current > 5000) {
            lastReport.current = Date.now();
            report();
          }
        }}
        onEnded={() => {
          setPlaying(false);
          report({ ended: true, positionMs: Math.round(total) });
        }}
      />
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          !compact && "rounded-3xl border bg-card px-3 py-2.5 shadow-card",
        )}
      >
        <Button
          type="button"
          size={compact ? "sm" : "icon-lg"}
          variant={compact ? "outline" : "default"}
          className={cn(!compact && "size-12 rounded-full [&_svg]:size-5")}
          aria-label={playing ? `Pause: ${label}` : `Play: ${label}`}
          onClick={() => (playing ? audio.current?.pause() : play())}
        >
          {playing ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
          {compact && (playing ? "Pause" : "Listen")}
        </Button>
        {!compact && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Play from the start: ${label}`}
            onClick={() => play(startMs)}
          >
            <RotateCcwIcon aria-hidden />
          </Button>
        )}
        {!compact && clipLength > 0 && (
          <input
            type="range"
            aria-label="Position"
            min={startMs}
            max={clipEnd}
            step={100}
            value={Math.min(Math.max(position, startMs), clipEnd)}
            onChange={(e) => {
              const el = audio.current;
              if (el) el.currentTime = Number(e.target.value) / 1000;
            }}
            className="h-2 min-w-32 flex-1 accent-primary"
          />
        )}
        {!compact && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {clock(position - startMs)} / {clock(clipLength)}
          </span>
        )}
        <label className="ml-auto flex items-center gap-1.5 text-sm text-muted-foreground">
          <span>Speed</span>
          <select
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="h-8 rounded-md border bg-background px-1.5 text-foreground"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          The recording didn&apos;t play. Reload the page to get a fresh link and try again.
        </p>
      )}
    </div>
  );
}
