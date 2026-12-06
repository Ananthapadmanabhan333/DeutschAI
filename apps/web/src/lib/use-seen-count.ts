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

/**
 * Whether ``value`` has grown since this device last showed it for ``key`` (a level-up since
 * the last visit). False the first time. Remembers the new value.
 */
export function useSeenRise(key: string, value: number): boolean {
  const [rose] = useState(() => {
    const seen = readSeen(key);
    return seen !== null && seen < value;
  });
  useEffect(() => {
    writeSeen(key, value);
  }, [key, value]);
  return rose;
}

/**
 * True the first time this device shows `key`, then remembered: for an entrance that should
 * play once (the exam countdown counting its days), not on every visit.
 */
export function useFirstView(key: string): boolean {
  const [first] = useState(() => readSeen(key) === null);
  useEffect(() => {
    writeSeen(key, 1);
  }, [key]);
  return first;
}
