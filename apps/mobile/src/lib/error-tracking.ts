/**
 * Crash and error reporting with Sentry (docs/LAUNCH.md), off unless EXPO_PUBLIC_SENTRY_DSN is
 * set. Release sessions give the crash-free rate for the launch gate (≥ 99.5%). Reports never
 * include what learners typed or said: no request bodies, query strings, console output,
 * input events or user identity. The SDK is loaded only when a DSN is set.
 */

import type { Breadcrumb, ErrorEvent } from "@sentry/react-native";

import { APP_VERSION } from "./app-version";

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

export function withoutQuery(url: string): string {
  return url.split(/[?#]/)[0] ?? url;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    delete event.request.headers;
    if (event.request.url) event.request.url = withoutQuery(event.request.url);
  }
  delete event.user;
  return event;
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === "console" || crumb.category?.startsWith("ui.input")) return null;
  const data = crumb.data;
  if (data) {
    for (const key of ["url", "from", "to"]) {
      if (typeof data[key] === "string") data[key] = withoutQuery(data[key]);
    }
  }
  return crumb;
}

let started = false;

/** Starts reporting once, when a DSN is configured; returns whether it is on. */
export function startErrorTracking(): boolean {
  if (!DSN) return false;
  if (started) return true;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? "development" : (process.env.EXPO_PUBLIC_APP_ENV ?? "production"),
    release: `deutschai-mobile@${APP_VERSION}`,
    // No personal data from the SDK (its v10 default, set explicitly); the scrubbers remove
    // anything left.
    sendDefaultPii: false,
    tracesSampleRate: 0,
    enableAutoSessionTracking: true,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  });
  started = true;
  return true;
}
