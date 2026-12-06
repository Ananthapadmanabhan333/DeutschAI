"use client";

import { useEffect, useRef, useState } from "react";

import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** How many bars the waveform shows, and how often (in frames) a new bar enters. */
const BARS = 28;
const FRAMES_PER_BAR = 3;
/** Under reduced motion the level bar changes at most this often, in steps of a tenth. */
const STILL_INTERVAL_MS = 300;

/** The loudness of one frame of samples, 0 to 1 (doubled, so normal speech fills most of it). */
export function levelOf(samples: Float32Array): number {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  return Math.min(1, max * 2);
}

/** Draws the bars, newest on the right, centred on the middle line. */
export function drawBars(
  context: CanvasRenderingContext2D,
  levels: readonly number[],
  { width, height, color, loud }: { width: number; height: number; color: string; loud: string },
): void {
  context.clearRect(0, 0, width, height);
  const step = width / BARS;
  const barWidth = Math.max(1, step * 0.55);
  const offset = BARS - levels.length;
  levels.forEach((level, i) => {
    const h = Math.max(barWidth, level * height);
    context.fillStyle = level > 0.9 ? loud : color;
    context.beginPath();
    context.roundRect((offset + i) * step + (step - barWidth) / 2, (height - h) / 2, barWidth, h, [
      barWidth / 2,
    ]);
    context.fill();
  });
}

/**
 * The microphone's live level while recording, drawn on a small canvas from an analyser on
 * the stream that is already being recorded. It never asks for the microphone itself: without
 * an analyser it draws nothing. The drawing loop stops when the analyser goes (recording
 * stopped) or the component unmounts.
 *
 * The picture is hidden from screen readers; ``label`` is its text equivalent. Under reduced
 * motion there is no moving waveform, only a level bar that changes in steps a few times a
 * second, so the learner can still see that the microphone hears them.
 */
export function LiveWaveform({
  analyser,
  label = "Listening…",
  className,
}: {
  analyser: AnalyserNode | null;
  label?: string;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still] = useState(prefersReducedMotion);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!analyser) return;
    const samples = new Float32Array(analyser.fftSize);

    if (still) {
      const read = () => {
        analyser.getFloatTimeDomainData(samples);
        setLevel(Math.round(levelOf(samples) * 10) / 10);
      };
      read();
      const timer = setInterval(read, STILL_INTERVAL_MS);
      return () => clearInterval(timer);
    }

    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const ratio = globalThis.devicePixelRatio || 1;
    const width = element.clientWidth * ratio;
    const height = element.clientHeight * ratio;
    element.width = width;
    element.height = height;
    const style = getComputedStyle(element);
    const colors = {
      color: style.color,
      loud: style.getPropertyValue("--color-warning").trim() || style.color,
    };
    const levels: number[] = [];
    let frame = 0;
    let count = 0;
    let loudest = 0;
    const draw = () => {
      analyser.getFloatTimeDomainData(samples);
      loudest = Math.max(loudest, levelOf(samples));
      if (++count % FRAMES_PER_BAR === 0) {
        levels.push(loudest);
        if (levels.length > BARS) levels.shift();
        loudest = 0;
        drawBars(context, levels, { width, height, ...colors });
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, width, height);
    };
  }, [analyser, still]);

  return (
    <span className={cn("inline-flex items-center", className)} data-waveform>
      <span className="sr-only">{label}</span>
      {still ? (
        <span className="block h-2 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span
            className={cn("block h-full rounded-full bg-primary", level > 0.9 && "bg-warning")}
            style={{ width: `${Math.round(level * 100)}%` }}
            data-level={level}
          />
        </span>
      ) : (
        <canvas ref={canvas} className="h-7 w-28 text-primary" aria-hidden />
      )}
    </span>
  );
}
