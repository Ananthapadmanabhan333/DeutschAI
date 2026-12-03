import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

import { config } from "./config";
import { secureStorage } from "./secure-storage";

/** Supabase client with the session kept in secure storage, or null when not configured. */
export const supabase: SupabaseClient | null = config.supabase
  ? createClient(config.supabase.url, config.supabase.publishableKey, {
      auth: {
        storage: Platform.OS === "web" ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        // PKCE: email links come back to the app with a one-time code (see reset-password).
        flowType: "pkce",
      },
    })
  : null;

// Refresh tokens only while the app is in the foreground (Supabase's React Native guidance).
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
