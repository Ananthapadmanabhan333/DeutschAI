"use client";

import { createBrowserClient } from "@supabase/ssr";

import { readPublicEnv } from "../env";

/** Supabase client for Client Components, or null when not configured. */
export function createSupabaseBrowserClient() {
  const { supabase } = readPublicEnv();
  if (!supabase) return null;
  return createBrowserClient(supabase.url, supabase.publishableKey);
}
