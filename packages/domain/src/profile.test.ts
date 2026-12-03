import { describe, expect, it } from "vitest";

import {
  emptyProfile,
  fromProfile,
  profileSchema,
  toProfileInput,
  type Profile,
} from "./profile.ts";

const valid = {
  ...emptyProfile,
  route: "nursing",
  current_level: "A2" as const,
  target_level: "B2" as const,
};

describe("profile schema", () => {
  it("requires a route", () => {
    const result = profileSchema.safeParse(emptyProfile);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["route"]);
  });

  it("rejects a target below the current level", () => {
    const result = profileSchema.safeParse({ ...valid, current_level: "B2", target_level: "A2" });
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain("target_level");
  });

  it("rejects an exam date in the past", () => {
    const result = profileSchema.safeParse({ ...valid, exam_date: "2020-01-01" });
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain("exam_date");
  });

  it("maps empty fields to null for the API and keeps the stored time zone", () => {
    const input = toProfileInput(valid, { ...fromProfileFixture(), timezone: "Europe/Berlin" });
    expect(input).toMatchObject({
      route: "nursing",
      current_level: "A2",
      target_level: "B2",
      target_exam: null,
      exam_date: null,
      display_name: null,
      timezone: "Europe/Berlin",
      ui_language: "en",
    });
  });

  it("treats 'New' as no current level", () => {
    expect(toProfileInput({ ...valid, current_level: "none" }).current_level).toBeNull();
  });

  it("round-trips a saved profile", () => {
    const saved = {
      ...fromProfileFixture(),
      route: "spouse" as const,
      target_level: "A1" as const,
    };
    expect(fromProfile(saved)).toMatchObject({
      route: "spouse",
      target_level: "A1",
      current_level: "none",
    });
  });
});

function fromProfileFixture(): Profile {
  return {
    updated_at: "2026-12-04T00:00:00Z",
    display_name: null,
    explanation_language: "en" as const,
    ui_language: "en" as const,
    route: null,
    current_level: null,
    target_level: null,
    target_exam: null,
    exam_date: null,
    daily_goal_minutes: 15,
    timezone: "Asia/Kolkata",
  };
}
