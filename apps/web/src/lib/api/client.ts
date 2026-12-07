"use client";

import { createApiClient, postEventStream, type ServerEvent } from "@deutschai/api-client";

import { readPublicEnv } from "../env";
import { createSupabaseBrowserClient } from "../supabase/client";

export { ApiError, unwrap } from "@deutschai/api-client";

let client: ReturnType<typeof createApiClient> | undefined;

async function accessToken(): Promise<string | null> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function apiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_SAME_ORIGIN === "true" && typeof window !== "undefined") {
    return window.location.origin;
  }
  return readPublicEnv().apiUrl;
}

/** API client for Client Components. It sends the signed-in user's access token. */
export function browserApi() {
  client ??= createApiClient({ baseUrl: apiBaseUrl(), getAccessToken: accessToken });
  return client;
}

export type { ServerEvent };

/** Authenticated GET helper returning parsed JSON for endpoints outside the generated OpenAPI schema. */
export async function browserFetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = await accessToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${apiBaseUrl()}${path}`, { headers, signal });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

/** POSTs to an endpoint that answers with server-sent events (the tutor's streamed replies). */
export function browserEventStream(
  path: string,
  body: unknown,
  onEvent: (event: ServerEvent) => void,
  signal?: AbortSignal,
) {
  return postEventStream({
    baseUrl: apiBaseUrl(),
    getAccessToken: accessToken,
    path,
    body,
    onEvent,
    signal,
  });
}
