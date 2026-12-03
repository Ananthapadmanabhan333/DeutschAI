import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@deutschai/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where Supabase email links land (sign-up confirmation, password recovery). Exchanges the
 * one-time code for a session cookie, then continues to `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));
  const supabase = await createSupabaseServerClient();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/sign-in?error=link_invalid", origin));
}
