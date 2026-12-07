import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { readPublicEnv } from "./lib/env";
import { resolveRequestId } from "./lib/request-id";
import { routeAccess } from "./lib/route-access";

/**
 * Runs before every page request:
 *  1. assigns an X-Request-ID that is passed to Server Components and echoed to the browser,
 *     so web logs and API logs can be correlated;
 *  2. refreshes the Supabase session cookie when Supabase is configured;
 *  3. sends signed-out visitors on protected pages to sign-in (keeping where they were going),
 *     and signed-in users away from the sign-in and sign-up pages.
 */
export async function proxy(request: NextRequest) {
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  const forwardHeaders = () => {
    const headers = new Headers(request.headers);
    headers.set("x-request-id", requestId);
    return headers;
  };
  let response = NextResponse.next({ request: { headers: forwardHeaders() } });

  const { supabase } = readPublicEnv();
  if (supabase) {
    const client = createServerClient(supabase.url, supabase.publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request: { headers: forwardHeaders() } });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    });
    // Validates the JWT and refreshes an expired session before any page renders.
    let signedIn = false;
    try {
      const { data } = await client.auth.getClaims();
      signedIn = Boolean(data?.claims?.sub);
    } catch {
      // Fail closed if the auth service is temporarily unreachable instead of crashing the route.
      signedIn = false;
    }
    const access = routeAccess(request.nextUrl.pathname);
    if (access === "protected" && !signedIn) {
      const url = request.nextUrl.clone();
      url.pathname = "/sign-in";
      url.search = "";
      url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
      return redirectWithCookies(url, response, requestId);
    }
    if (access === "signed-out-only" && signedIn) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return redirectWithCookies(url, response, requestId);
    }
  }

  response.headers.set("x-request-id", requestId);
  return response;
}

/** A redirect that keeps any refreshed session cookies from the pass-through response. */
function redirectWithCookies(url: URL, from: NextResponse, requestId: string) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  redirect.headers.set("x-request-id", requestId);
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
