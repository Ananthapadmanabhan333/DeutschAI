"use client";

import { authErrorMessage } from "@deutschai/domain";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export const NOT_CONFIGURED =
  "Sign-in isn't set up in this environment. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";

/** The Supabase client, or throws a clear message when the app is not configured for auth. */
export function requireSupabase() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error(NOT_CONFIGURED);
  return client;
}

/**
 * Turns any thrown error or Supabase AuthError into a plain-language message.
 * Preserves `NOT_CONFIGURED` while routing network failures ("Failed to fetch") through
 * `authErrorMessage` so learners never see raw browser exceptions.
 */
export function explainAuthError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message === NOT_CONFIGURED) return NOT_CONFIGURED;
    return authErrorMessage(error);
  }
  if (error && typeof error === "object") {
    return authErrorMessage(error as { message?: string; code?: string; status?: number });
  }
  return authErrorMessage({});
}
