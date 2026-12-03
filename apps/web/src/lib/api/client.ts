"use client";

import { createApiClient } from "@deutschai/api-client";

import { readPublicEnv } from "../env";
import { createSupabaseBrowserClient } from "../supabase/client";

export { ApiError, unwrap } from "@deutschai/api-client";

let client: ReturnType<typeof createApiClient> | undefined;

/** API client for Client Components. It sends the signed-in user's access token. */
export function browserApi() {
  client ??= createApiClient({
    baseUrl: readPublicEnv().apiUrl,
    getAccessToken: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return null;
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    },
  });
  return client;
}
