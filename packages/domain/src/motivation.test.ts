import { describe, expect, it } from "vitest";

import { phaseText, streakLine, whenText } from "./motivation.ts";

describe("streakLine", () => {
  it.each([
    [{ status: "done_today", current: 1, longest: 1 }, "1 day in a row, today included."],
    [
      { status: "keep_going", current: 3, longest: 3 },
      "3 days in a row. Meet today's goal to make it 4.",
    ],
    [
      { status: "restart", current: 0, longest: 12 },
      "Start a new streak today. Your longest so far: 12 days.",
    ],
    [{ status: "new", current: 0, longest: 0 }, "Meet today's goal to start a streak."],
  ] as const)("%o", (streak, text) => {
    expect(streakLine(streak)).toBe(text);
  });
});

describe("phaseText and whenText", () => {
  it("describes each phase", () => {
    expect(phaseText({ days_left: 1, phase: "final_days" })).toMatch(
      /^1 day to go\. Keep it light/,
    );
    expect(phaseText({ days_left: 20, phase: "sprint" })).toMatch(/^20 days to go: exam sprint/);
    expect(phaseText({ days_left: null, phase: "preparing" })).toBeNull();
    expect(phaseText({ days_left: 5, phase: null })).toBeNull();
  });
  it("says when", () => {
    expect([whenText(0), whenText(1), whenText(9)]).toEqual(["today", "tomorrow", "in 9 days"]);
  });
});
