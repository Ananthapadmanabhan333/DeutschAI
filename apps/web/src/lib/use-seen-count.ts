"use client";

import { useEffect, useState } from "react";

import { useCountUp } from "./use-count-up";

const prefix = "deutschai.seen.";

function readSeen(key: string): number | null {
  try {
    const stored = globalThis.localStorage?.getItem(prefix + key);
    if (stored === null || stored === undefined) return null;
    const value = Number(stored);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function writeSeen(key: string, value: number): void {
  try {
    globalThis.localStorage?.setItem(prefix + key, String(value));
  } catch {
    // Private browsing can refuse storage; the next visit then shows the number at once.
  }
}

/**
 * A number that counts up from the value this device last showed for `key`, so a learner
 * sees what they gained since they last looked (XP on the dashboard). The first time, and
 * whenever the number has not grown, it is shown at once. Keys should name the account.
 */
export function useSeenCount(key: string, value: number): number {
  const [from] = useState(() => {
    const seen = readSeen(key);
    return seen !== null && seen < value ? seen : value;
  });
  useEffect(() => {
    writeSeen(key, value);
  }, [key, value]);
  return useCountUp(value, { from });
}
