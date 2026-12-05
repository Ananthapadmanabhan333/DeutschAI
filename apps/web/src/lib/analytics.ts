"use client";

import type { components } from "@deutschai/api-client";
import { useEffect, useRef } from "react";

import { browserApi } from "./api/client";

/**
 * Product events (docs/ANALYTICS.md). Nothing leaves the browser unless the learner allowed it
 * (`setAnalyticsConsent(true)`, from their saved choice). Before they have decided (a new
 * learner in onboarding), events wait in memory in this tab; they are sent only if the learner
 * then allows it, and discarded if they decline or leave. Events are typed from the API's
 * taxonomy, so only enumerated values and codes can be sent, never free text. Sending is best
 * effort: a failed batch is dropped, never retried in a loop.
 */

type AnyEvent = components["schemas"]["EventBatch"]["events"][number];
export type EventName = AnyEvent["name"];
export type EventProps<N extends EventName> = Extract<AnyEvent, { name: N }>["props"];

let consent: boolean | null = null; // null: not decided yet
let queue: AnyEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const WAITING_MAX = 100;

export function setAnalyticsConsent(granted: boolean | null) {
  consent = granted;
  if (granted === false) queue = [];
  if (granted === true && queue.length) timer ??= setTimeout(() => void flush(), 1_000);
}

export function track<N extends EventName>(name: N, props: EventProps<N>) {
  if (consent === false || typeof window === "undefined") return;
  if (consent === null && queue.length >= WAITING_MAX) return;
  queue.push({
    name,
    props,
    platform: "web",
    occurred_at: new Date().toISOString(),
  } as AnyEvent);
  if (consent === true) timer ??= setTimeout(() => void flush(), 5_000);
}

export async function flush() {
  timer = undefined;
  if (consent !== true || queue.length === 0) return;
  const events = queue.splice(0, 50);
  try {
    await browserApi().POST("/v1/analytics/events", { body: { events } });
  } catch {
    // Analytics never gets in the learner's way.
  }
  if (queue.length) timer ??= setTimeout(() => void flush(), 5_000);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
}

const FEATURES: Record<string, EventProps<"feature_opened">["feature"]> = {
  courses: "courses",
  lessons: "courses",
  grammar: "grammar",
  vocabulary: "vocabulary",
  review: "review",
  tutor: "tutor",
  writing: "writing",
  speaking: "speaking",
  listening: "listening",
  exams: "exams",
  progress: "progress",
  account: "plan",
  plans: "plan",
};

/** The feature a path belongs to, for `feature_opened`. */
export function featureOf(pathname: string): EventProps<"feature_opened">["feature"] | null {
  return FEATURES[pathname.split("/")[1] ?? ""] ?? null;
}

/** Tracks an event once when a page or card first shows (also under React's development
 * double-run of effects). */
export function useTrackOnce<N extends EventName>(name: N, props: EventProps<N>, when = true) {
  const done = useRef(false);
  useEffect(() => {
    if (!when || done.current) return;
    done.current = true;
    track(name, props);
    // Props are fixed for a page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when]);
}
