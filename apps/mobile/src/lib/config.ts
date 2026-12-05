/**
 * Build-time configuration. Expo inlines EXPO_PUBLIC_* variables into the bundle, so each
 * must be read with its full literal name. Never put secrets in EXPO_PUBLIC_* variables.
 */

export interface MobileConfig {
  apiUrl: string | null;
  /** The web app, for pages the phone opens in the browser (the legal pages). Optional. */
  webUrl: string | null;
  supabase: { url: string; publishableKey: string } | null;
  /** Human-readable problems, shown on the status screen instead of failing silently. */
  problems: string[];
}

function validUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? value.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

export function readConfig(
  source: Record<string, string | undefined> = {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    EXPO_PUBLIC_WEB_URL: process.env.EXPO_PUBLIC_WEB_URL,
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
  release = typeof __DEV__ !== "undefined" ? !__DEV__ : false,
): MobileConfig {
  const problems: string[] = [];
  let apiUrl = validUrl(source.EXPO_PUBLIC_API_URL);
  if (!apiUrl) problems.push("EXPO_PUBLIC_API_URL is missing or not a valid http(s) URL.");
  // Release builds talk to the API only over HTTPS (docs/SECURITY.md, MASVS-NETWORK).
  if (release && apiUrl?.startsWith("http:")) {
    problems.push("EXPO_PUBLIC_API_URL must use https in a release build.");
    apiUrl = null;
  }

  const supabaseUrl = validUrl(source.EXPO_PUBLIC_SUPABASE_URL);
  const key = source.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || null;
  let supabase: MobileConfig["supabase"] = null;
  if (supabaseUrl && key) {
    supabase = { url: supabaseUrl, publishableKey: key };
  } else if (source.EXPO_PUBLIC_SUPABASE_URL || key) {
    problems.push(
      "Supabase needs both EXPO_PUBLIC_SUPABASE_URL (a valid URL) and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  let webUrl = validUrl(source.EXPO_PUBLIC_WEB_URL);
  if (release && webUrl?.startsWith("http:")) webUrl = null;
  return { apiUrl, webUrl, supabase, problems };
}

export const config = readConfig();
