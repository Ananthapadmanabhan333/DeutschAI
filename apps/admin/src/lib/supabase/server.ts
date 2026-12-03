import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { readPublicEnv } from "../env";

/** Supabase client for Server Components and Route Handlers, or null when not configured. */
export async function createSupabaseServerClient() {
  const { supabase } = readPublicEnv();
  if (!supabase) return null;
  const cookieStore = await cookies();
  return createServerClient(supabase.url, supabase.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies; src/proxy.ts refreshes sessions instead.
        }
      },
    },
  });
}
