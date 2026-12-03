"use client";

import { useQuery } from "@tanstack/react-query";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/** The signed-in Supabase user (for the email address, which the API does not store). */
export function useAuthUser() {
  return useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return null;
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
    staleTime: 5 * 60_000,
  });
}
