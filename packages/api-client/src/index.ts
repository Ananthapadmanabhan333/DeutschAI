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

/** An API error carrying the server's problem details, so screens can branch on `code`. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId: string | null;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
    this.status = problem.status;
    this.code = problem.code;
    this.correlationId = problem.correlation_id;
  }
}

/** Unwraps an openapi-fetch result: returns the data or throws an ApiError. */
export async function unwrap<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await request;
  } catch {
    throw new ApiError({
      type: "about:blank",
      title: "Can't reach DeutschAI. Check your connection and try again.",
      status: 0,
      code: "network_error",
      correlation_id: null,
    });
  }
  const { data, error, response } = result;
  if (error !== undefined || !response.ok) {
    if (isProblemDetails(error)) throw new ApiError(error);
    throw new ApiError({
      type: "about:blank",
      title: "Something went wrong. Try again.",
      status: response.status,
      code: "http_error",
      correlation_id: response.headers.get("x-request-id"),
    });
  }
  return data as T;
}

export { EventParser, postEventStream } from "./sse";
export type { PostEventStreamOptions, ServerEvent } from "./sse";
