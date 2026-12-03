import { io } from "next/cache";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Shows whether the request carries a valid Supabase session. Sign-in UI is not built yet. */
export async function SessionStatus() {
  await io(); // session checks are per request and time-dependent
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <p>
        Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to enable sessions.
      </p>
    );
  }
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? (
    <p>Signed in (user ID {userId}).</p>
  ) : (
    <p>Not signed in. Sign-in screens are not built yet.</p>
  );
}
