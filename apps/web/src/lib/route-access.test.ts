import { readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { APP_SECTIONS, routeAccess } from "./route-access";

describe("routeAccess", () => {
  it.each([
    ["/dashboard", "protected"],
    ["/courses", "protected"],
    ["/settings", "protected"],
    ["/onboarding", "protected"],
    ["/reset-password", "protected"],
    ["/sign-in", "signed-out-only"],
    ["/sign-up", "signed-out-only"],
    ["/forgot-password", "signed-out-only"],
    ["/", "public"],
    ["/auth/callback", "public"],
    ["/dashboarding", "public"],
  ])("%s is %s", (path, access) => {
    expect(routeAccess(path)).toBe(access);
  });

  it("protects every page of the signed-in app", () => {
    const folders = readdirSync(join(__dirname, "..", "app", "(app)"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `/${entry.name}`)
      .sort();
    expect(folders).toEqual([...APP_SECTIONS].sort());
    for (const path of ["/tutor/abc", "/speaking/sets/sound_ue", "/writing/free"]) {
      expect(routeAccess(path)).toBe("protected");
    }
  });
});
