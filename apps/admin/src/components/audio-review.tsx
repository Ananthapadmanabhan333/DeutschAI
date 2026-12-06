"use client";

import { Button } from "@deutschai/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { PlayIcon } from "lucide-react";
import { useRef } from "react";

import { useList, type AudioAsset } from "@/lib/admin-api";

export interface Segment {
  start_ms: number;
  end_ms: number;
  text: string;
}

/** 83_400 ms -> "1:23.4" (tenths, so sentence boundaries can be checked by ear). */
export function clock(ms: number): string {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return `${minutes}:${seconds}`;
}

/** Segments as editable lines: "0.0 2.4 Guten Tag!" (start and end in seconds, then the text). */
export function segmentsToText(segments: Segment[]): string {
  return segments
    .map((s) => `${(s.start_ms / 1000).toFixed(2)} ${(s.end_ms / 1000).toFixed(2)} ${s.text}`)
    .join("\n");
}

const LINE = /^(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)\s+(.+)$/;

/** Reads the lines back; returns the line number of the first one that isn't "start end text". */
export function parseSegments(text: string): { segments: Segment[] } | { badLine: number } {
  const segments: Segment[] = [];
  const lines = text.split("\n");
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line) continue;
    const match = LINE.exec(line);
    if (!match) return { badLine: i + 1 };
    const seconds = (v: string) => Math.round(Number(v.replace(",", ".")) * 1000);
    segments.push({ start_ms: seconds(match[1]!), end_ms: seconds(match[2]!), text: match[3]! });
  }
  return { segments };
}

/**
 * The recording with a play button per timed sentence, so a reviewer can check that each
 * sentence starts and ends where the transcript says.
 */
export function RecordingCheck({
  src,
  title,
  segments,
}: {
  src: string;
  title: string;
  segments: Segment[];
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number | null>(null);

  // Checked every frame: timeupdate fires only about every 250 ms, too coarse to stop
  // at a sentence boundary.
  function watch() {
    const el = audio.current;
    if (!el || stopAt.current === null) return;
    if (el.currentTime >= stopAt.current) {
      el.pause();
      return;
    }
    requestAnimationFrame(watch);
  }

  function play(segment: Segment) {
    const el = audio.current;
    if (!el) return;
    el.currentTime = segment.start_ms / 1000;
    stopAt.current = segment.end_ms / 1000;
    void el.play().then(() => requestAnimationFrame(watch));
  }

  return (
    <div className="space-y-3">
      <audio
        ref={audio}
        src={src}
        controls
        preload="metadata"
        aria-label={`Recording: ${title}`}
        className="w-full"
        onPause={() => {
          stopAt.current = null;
        }}
      />
      {segments.length > 0 && (
        <ol
          className="divide-y rounded-2xl border bg-card shadow-card"
          aria-label="Timed sentences"
        >
          {segments.map((s, i) => (
            <li key={i} className="flex items-center gap-3 px-3 py-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`Play sentence ${i + 1}: ${s.text}`}
                onClick={() => play(s)}
              >
                <PlayIcon aria-hidden />
              </Button>
              <span className="w-28 shrink-0 text-sm tabular-nums text-muted-foreground">
                {clock(s.start_ms)}–{clock(s.end_ms)}
              </span>
              <span lang="de" className="min-w-0 flex-1">
                {s.text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Chooses a recording; scripts without a file are listed but marked, since they can't play. */
export function RecordingSelect({
  id,
  value,
  onChange,
  className = "w-full sm:w-96",
}: {
  id: string;
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const recordings = useList<AudioAsset>("audio");
  const items = [...(recordings.data?.items ?? [])].sort(
    (a, b) => a.cefr_level.localeCompare(b.cefr_level) || a.title.localeCompare(b.title),
  );
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className={className}>
        <SelectValue
          placeholder={items.length ? "Choose a recording" : "Upload a recording first"}
        />
      </SelectTrigger>
      <SelectContent>
        {items.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.cefr_level} {r.title}
            {r.has_file ? "" : " (script, not recorded yet)"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
