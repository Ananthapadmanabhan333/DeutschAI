"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { readPublicEnv } from "../env";

let browserClient: SupabaseClient | null | undefined;

/** The browser's Supabase client (one per tab), or null when Supabase is not configured. */
export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (browserClient !== undefined) return browserClient;
  const { supabase } = readPublicEnv();
  browserClient = supabase ? createBrowserClient(supabase.url, supabase.publishableKey) : null;
  return browserClient;
}
