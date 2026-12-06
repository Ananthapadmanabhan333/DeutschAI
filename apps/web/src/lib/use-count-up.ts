"use client";

import { useEffect, useRef, useState } from "react";

import { durations, prefersReducedMotion } from "./motion";

/** easeOutCubic: fast at first, settling into the final value. */
function settle(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * A number that counts from its previous value to `target`: XP, minutes, statistics. A few
 * lines of requestAnimationFrame rather than an animation library, so it costs nothing on
 * first load. It jumps straight to the target under reduced motion and on the first render
 * (no count-up from zero on page load unless `from` is given).
 */
export function useCountUp(
  target: number,
  { duration = durations.progress, from }: { duration?: number; from?: number } = {},
): number {
  const [value, setValue] = useState(from ?? target);
  const shown = useRef(from ?? target);
  const instant = duration <= 0 || prefersReducedMotion();

  useEffect(() => {
    const start = shown.current;
    if (instant) {
      shown.current = target;
      return;
    }
    if (start === target) return;
    let frame = 0;
    // Timed from the first frame's own timestamp: a frame can be stamped before the moment
    // this effect ran, which made the number dip below `start` for a frame.
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const t = Math.min(1, Math.max(0, (now - began) / (duration * 1000)));
      const next = Math.round(start + (target - start) * settle(t));
      shown.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, instant]);

  return instant ? target : value;
}
