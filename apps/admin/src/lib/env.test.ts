import { describe, expect, it } from "vitest";

import { readPublicEnv, readServerEnv } from "./env";

describe("readPublicEnv", () => {
  it("requires a valid API URL", () => {
    expect(() => readPublicEnv({ NEXT_PUBLIC_API_URL: "not a url" })).toThrow();
    expect(() => readPublicEnv({})).toThrow();
  });

  it("enables Supabase only when both URL and key are set", () => {
    expect(readPublicEnv({ NEXT_PUBLIC_API_URL: "http://localhost:8000" }).supabase).toBeNull();
    expect(
      readPublicEnv({
        NEXT_PUBLIC_API_URL: "http://localhost:8000",
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      }).supabase,
    ).toBeNull();
    expect(
      readPublicEnv({
        NEXT_PUBLIC_API_URL: "http://localhost:8000",
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
      }).supabase,
    ).toEqual({ url: "https://abc.supabase.co", publishableKey: "sb_publishable_123" });
  });
});

describe("readServerEnv", () => {
  it("applies defaults and falls back to the public API URL", () => {
    const env = readServerEnv({ NEXT_PUBLIC_API_URL: "http://localhost:8000" });
    expect(env).toMatchObject({
      appEnv: "local",
      logLevel: "info",
      logFormat: "json",
      apiInternalUrl: "http://localhost:8000",
    });
  });

  it("uses the internal API URL for server-side calls when given", () => {
    const env = readServerEnv({
      NEXT_PUBLIC_API_URL: "http://localhost:8000",
      API_INTERNAL_URL: "http://api:8000",
      APP_ENV: "staging",
    });
    expect(env.apiInternalUrl).toBe("http://api:8000");
    expect(env.appEnv).toBe("staging");
  });

  it("rejects unknown environments", () => {
    expect(() =>
      readServerEnv({ NEXT_PUBLIC_API_URL: "http://localhost:8000", APP_ENV: "prod" }),
    ).toThrow();
  });
});
