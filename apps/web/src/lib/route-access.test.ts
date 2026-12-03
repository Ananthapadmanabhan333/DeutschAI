import { describe, expect, it } from "vitest";

import { routeAccess } from "./route-access";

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
});
