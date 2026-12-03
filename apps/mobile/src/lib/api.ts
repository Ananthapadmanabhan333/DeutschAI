import { createApiClient } from "@deutschai/api-client";

import { config } from "./config";
import { supabase } from "./supabase";

/** Typed API client that sends the signed-in user's Supabase access token, if any. */
export const api = config.apiUrl
  ? createApiClient({
      baseUrl: config.apiUrl,
      getAccessToken: async () => {
        if (!supabase) return null;
        const { data } = await supabase.auth.getSession();
        return data.session?.access_token ?? null;
      },
    })
  : null;
