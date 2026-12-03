import "server-only";

import { createApiClient } from "@deutschai/api-client";

import { readServerEnv } from "./env";

/** API client for Server Components. Responses are never cached: status must be live. */
export function createServerApi(requestId?: string) {
  const env = readServerEnv();
  return createApiClient({
    baseUrl: env.apiInternalUrl,
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    ...(requestId ? { createRequestId: () => requestId } : {}),
  });
}
