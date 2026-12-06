import { defineConfig, devices } from "@playwright/test";

/**
 * Browser checks for the animation programme (stage 11, docs/animation/ANIMATION_ARCHITECTURE.md):
 * reduced motion, 3D fallbacks, keyboard use and memory after leaving scenes.
 *
 * The dev server runs without Supabase, so signed-in pages render without a session, and the
 * API is a fake address that every test answers from fixtures (`e2e/fixtures.ts`). Nothing
 * here needs Docker. WebGL runs on SwiftShader, the software renderer, as on a CI runner.
 */
const PORT = 3200;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    colorScheme: "light",
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--js-flags=--expose-gc"],
    },
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `pnpm exec next dev --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: {
      NEXT_PUBLIC_API_URL: "http://api.e2e.test",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
  },
});
