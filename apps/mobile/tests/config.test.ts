import { readConfig } from "@/lib/config";

describe("readConfig", () => {
  it("reports a missing API URL instead of failing silently", () => {
    const config = readConfig({});
    expect(config.apiUrl).toBeNull();
    expect(config.problems).toContain("EXPO_PUBLIC_API_URL is missing or not a valid http(s) URL.");
  });

  it("accepts valid URLs and trims trailing slashes", () => {
    const config = readConfig({
      EXPO_PUBLIC_API_URL: "http://10.0.2.2:8000/",
      EXPO_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
    });
    expect(config).toEqual({
      apiUrl: "http://10.0.2.2:8000",
      supabase: { url: "https://abc.supabase.co", publishableKey: "sb_publishable_123" },
      problems: [],
    });
  });

  it("flags a half-configured Supabase setup", () => {
    const config = readConfig({
      EXPO_PUBLIC_API_URL: "http://localhost:8000",
      EXPO_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
    });
    expect(config.supabase).toBeNull();
    expect(config.problems).toHaveLength(1);
  });

  it("rejects non-http URLs", () => {
    expect(readConfig({ EXPO_PUBLIC_API_URL: "ftp://example.com" }).apiUrl).toBeNull();
  });
});
