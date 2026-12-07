import { z } from "zod";

/**
 * Environment configuration. NEXT_PUBLIC_* values are inlined into the browser bundle at
 * build time, so each one must be read with its full literal name (see readPublicEnv).
 */
const publicSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
});

const serverSchema = z.object({
  APP_ENV: z.enum(["local", "test", "staging", "production"]).default("local"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  LOG_FORMAT: z.enum(["json", "pretty"]).default("json"),
  // Server-side calls can use a private address (for example the Docker service name).
  API_INTERNAL_URL: z.url().optional(),
});

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

export interface PublicEnv {
  apiUrl: string;
  supabase: SupabaseConfig | null;
}

export interface ServerEnv extends PublicEnv {
  appEnv: z.infer<typeof serverSchema>["APP_ENV"];
  logLevel: z.infer<typeof serverSchema>["LOG_LEVEL"];
  logFormat: z.infer<typeof serverSchema>["LOG_FORMAT"];
  apiInternalUrl: string;
}

const empty = (value: string | undefined) => (value === "" ? undefined : value);

export function readPublicEnv(
  source: Record<string, string | undefined> = {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
): PublicEnv {
  const parsed = publicSchema.parse({
    NEXT_PUBLIC_API_URL: empty(source.NEXT_PUBLIC_API_URL),
    NEXT_PUBLIC_SUPABASE_URL: empty(source.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: empty(
      source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || source.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  });
  const supabase =
    parsed.NEXT_PUBLIC_SUPABASE_URL && parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      ? {
          url: parsed.NEXT_PUBLIC_SUPABASE_URL,
          publishableKey: parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        }
      : null;
  return { apiUrl: parsed.NEXT_PUBLIC_API_URL, supabase };
}

export function readServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const publicEnv = readPublicEnv(source);
  const parsed = serverSchema.parse({
    APP_ENV: empty(source.APP_ENV),
    LOG_LEVEL: empty(source.LOG_LEVEL),
    LOG_FORMAT: empty(source.LOG_FORMAT),
    API_INTERNAL_URL: empty(source.API_INTERNAL_URL),
  });
  return {
    ...publicEnv,
    appEnv: parsed.APP_ENV,
    logLevel: parsed.LOG_LEVEL,
    logFormat: parsed.LOG_FORMAT,
    apiInternalUrl: parsed.API_INTERNAL_URL ?? publicEnv.apiUrl,
  };
}
