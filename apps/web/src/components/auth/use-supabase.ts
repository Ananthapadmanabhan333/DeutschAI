"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export const NOT_CONFIGURED =
  "Sign-in isn't set up in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";

/** The Supabase client, or throws a clear message when the app is not configured for auth. */
export function requireSupabase() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error(NOT_CONFIGURED);
  return client;
}
