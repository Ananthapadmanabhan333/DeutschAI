import createClient, { type Middleware } from "openapi-fetch";

import type { paths } from "./schema";

export type { components, paths } from "./schema";

/** RFC 9457 problem details returned by the API for every error. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: string;
  correlation_id: string | null;
  detail?: string;
  errors?: { loc: (string | number)[]; msg: string; type: string }[];
}

export function isProblemDetails(value: unknown): value is ProblemDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ProblemDetails).code === "string" &&
    typeof (value as ProblemDetails).status === "number"
  );
}

type MaybePromise<T> = T | Promise<T>;

export interface ApiClientOptions {
  baseUrl: string;
  /** Returns the Supabase access token for the signed-in user, if any. */
  getAccessToken?: () => MaybePromise<string | null | undefined>;
  /** Creates the X-Request-ID sent with each request (for log correlation). */
  createRequestId?: () => string;
  fetch?: typeof globalThis.fetch;
}

function defaultRequestId(): string | undefined {
  return globalThis.crypto?.randomUUID?.();
}

export function createApiClient(options: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl: options.baseUrl.replace(/\/+$/, ""),
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  const headers: Middleware = {
    async onRequest({ request }) {
      const requestId = (options.createRequestId ?? defaultRequestId)();
      if (requestId && !request.headers.has("X-Request-ID")) {
        request.headers.set("X-Request-ID", requestId);
      }
      const token = await options.getAccessToken?.();
      if (token) request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  };
  client.use(headers);
  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;

export type ReadinessState = "ok" | "degraded" | "unreachable";

export interface Readiness {
  state: ReadinessState;
  /** Per-dependency results from /health/ready, for example { postgres: "ok", redis: "ok" }. */
  checks: Record<string, string>;
  /** HTTP status, or null if the API could not be reached at all. */
  httpStatus: number | null;
}

/** Calls /health/ready and classifies the result. Never throws. */
export async function getReadiness(api: ApiClient): Promise<Readiness> {
  try {
    const { data, error, response } = await api.GET("/health/ready");
    if (data) return { state: "ok", checks: data.checks, httpStatus: response.status };
    if (response.status === 503 && error && "checks" in error) {
      return { state: "degraded", checks: error.checks, httpStatus: 503 };
    }
    return { state: "unreachable", checks: {}, httpStatus: response.status };
  } catch {
    return { state: "unreachable", checks: {}, httpStatus: null };
  }
}
