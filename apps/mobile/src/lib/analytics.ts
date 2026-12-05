import type { components } from "@deutschai/api-client";
import { AppState, Platform } from "react-native";

import { api } from "./api";
import { APP_VERSION } from "./app-version";

/**
 * Product events (docs/ANALYTICS.md), as on the web: nothing leaves the phone unless the
 * learner allowed it. Before they decide (a new learner in onboarding), events wait in memory
 * and are sent only if they then allow it; declining discards them.
 */

type AnyEvent = components["schemas"]["EventBatch"]["events"][number];
export type EventName = AnyEvent["name"];
export type EventProps<N extends EventName> = Extract<AnyEvent, { name: N }>["props"];

let consent: boolean | null = null;
let queue: AnyEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const WAITING_MAX = 100;
const VERSION = /^\d+\.\d+\.\d+$/.test(APP_VERSION) ? APP_VERSION : null;

export function setAnalyticsConsent(granted: boolean | null) {
  consent = granted;
  if (granted === false) queue = [];
  if (granted === true && queue.length) timer ??= setTimeout(() => void flush(), 1_000);
}

export function track<N extends EventName>(name: N, props: EventProps<N>) {
  if (consent === false) return;
  if (consent === null && queue.length >= WAITING_MAX) return;
  queue.push({
    name,
    props,
    platform: Platform.OS === "ios" ? "ios" : "android",
    app_version: VERSION,
    occurred_at: new Date().toISOString(),
  } as AnyEvent);
  if (consent === true) timer ??= setTimeout(() => void flush(), 5_000);
}

export async function flush() {
  timer = undefined;
  if (consent !== true || queue.length === 0 || !api) return;
  const events = queue.splice(0, 50);
  try {
    await api.POST("/v1/analytics/events", { body: { events } });
  } catch {
    // Analytics never gets in the learner's way.
  }
  if (queue.length) timer ??= setTimeout(() => void flush(), 5_000);
}

AppState.addEventListener?.("change", (state) => {
  if (state !== "active") void flush();
});
