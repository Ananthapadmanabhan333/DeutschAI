import { describe, expect, it } from "vitest";

import { navFor } from "@/components/admin-shell";
import type { Me } from "./admin-api";
import { mfaStep } from "./mfa";
import { ROLE_NAMES } from "./ops-api";

function me(permissions: string[]): Me {
  return { permissions, roles: [] } as unknown as Me;
}

describe("mfaStep", () => {
  it.each([
    [false, "aal1", false, "tools"],
    [true, "aal2", true, "tools"],
    [true, "aal1", true, "verify"],
    [true, "aal1", false, "enrol"],
    [true, null, false, "enrol"],
  ] as const)("required %s, level %s, factor %s → %s", (required, level, factor, step) => {
    expect(mfaStep(required, level, factor)).toBe(step);
  });
});

describe("navigation by permission", () => {
  const labels = (permissions: string[]) => navFor(me(permissions)).map((n) => n.label);

  it("shows support only their tools", () => {
    expect(
      labels(["users:read", "users:export", "billing:read", "billing:manage", "exams:results"]),
    ).toEqual(["Exam results", "Users and support", "Plans and prices", "Refunds"]);
  });

  it("shows finance billing and AI cost", () => {
    expect(labels(["billing:read", "billing:manage", "plans:manage", "ai:read_usage"])).toEqual([
      "AI usage",
      "Plans and prices",
      "Refunds",
    ]);
  });

  it("shows AI-quality reviewers the report queue and usage", () => {
    expect(labels(["quality:review", "ai:read_usage"])).toEqual(["AI reports", "AI usage"]);
  });

  it("shows administrators settings and the audit log", () => {
    const all = labels([
      "content:read_all",
      "users:read",
      "quality:review",
      "ai:read_usage",
      "config:manage",
      "audit:read",
      "exams:checkpoints",
      "exams:results",
    ]);
    expect(all).toContain("Settings");
    expect(all).toContain("Audit log");
    expect(all[0]).toBe("Review queue");
  });

  it("names every role", () => {
    expect(Object.keys(ROLE_NAMES)).toHaveLength(8);
  });

  it("shows product analysts the dashboards and AI usage", () => {
    expect(labels(["analytics:read", "ai:read_usage"])).toEqual(["Analytics", "AI usage"]);
  });
});
