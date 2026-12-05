"use client";

/**
 * Error tracking in the browser (docs/LAUNCH.md), off unless NEXT_PUBLIC_SENTRY_DSN is set.
 * The SDK is loaded only then, in its own chunk, so pages without it don't pay for it.
 * Reports never include what learners typed: no request bodies, no query strings, no form
 * values, no console output, and no user identity.
 */

import type { ErrorEvent, Breadcrumb } from "@sentry/browser";

type Sentry = typeof import("@sentry/browser");

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const ENVIRONMENT = process.env.NEXT_PUBLIC_APP_ENV ?? "local";
const RELEASE = process.env.NEXT_PUBLIC_APP_VERSION;

let loading: Promise<Sentry | null> | null = null;
const DROPPED_HEADERS = new Set(["authorization", "cookie"]);

export function withoutQuery(url: string): string {
  return url.split(/[?#]/)[0] ?? url;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    if (event.request.headers) {
      event.request.headers = Object.fromEntries(
        Object.entries(event.request.headers).filter(
          ([name]) => !DROPPED_HEADERS.has(name.toLowerCase()),
        ),
      );
    }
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

/** Loads and starts the SDK once, when a DSN is configured. */
export function startErrorTracking(): Promise<Sentry | null> {
  if (!DSN || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("@sentry/browser").then((sentry) => {
    sentry.init({
      dsn: DSN,
      environment: ENVIRONMENT,
      release: RELEASE,
      // Collect as little as possible at the source; the scrubbers remove anything left.
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        genAI: { inputs: false, outputs: false },
        stackFrameVariables: false,
      },
      tracesSampleRate: 0,
      beforeSend: scrubEvent,
      beforeBreadcrumb: scrubBreadcrumb,
    });
    return sentry;
  });
  return loading;
}

/** Reports an error caught by an error boundary. */
export function reportError(error: unknown) {
  void startErrorTracking().then((sentry) => sentry?.captureException(error));
}
