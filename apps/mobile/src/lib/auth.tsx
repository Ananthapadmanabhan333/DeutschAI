import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";

import { supabase } from "./supabase";

interface AuthState {
  /** False until the stored session has been read. */
  ready: boolean;
  session: Session | null;
  signOut: (scope?: "local" | "global") => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Tracks the Supabase session and clears cached data when the user changes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "SIGNED_OUT" || event === "SIGNED_IN") queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const signOut = useCallback(async (scope: "local" | "global" = "local") => {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signOut({ scope });
    return { error: error ? "Couldn't sign out. Check your connection and try again." : null };
  }, []);

  return <AuthContext value={{ ready, session, signOut }}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const auth = use(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
