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

/** API client for Client Components. It sends the signed-in user's access token. */
export function browserApi() {
  client ??= createApiClient({ baseUrl: readPublicEnv().apiUrl, getAccessToken: accessToken });
  return client;
}

export type { ServerEvent };

/** POSTs to an endpoint that answers with server-sent events (the tutor's streamed replies). */
export function browserEventStream(
  path: string,
  body: unknown,
  onEvent: (event: ServerEvent) => void,
  signal?: AbortSignal,
) {
  return postEventStream({
    baseUrl: readPublicEnv().apiUrl,
    getAccessToken: accessToken,
    path,
    body,
    onEvent,
    signal,
  });
}
