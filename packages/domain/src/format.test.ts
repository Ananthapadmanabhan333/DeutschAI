import { describe, expect, it } from "vitest";

import { daysUntil, formatRelative } from "./format.ts";

describe("daysUntil", () => {
  const today = new Date(2026, 11, 4); // 4 December 2026, local time
  it.each([
    ["2026-12-04", 0],
    ["2026-12-05", 1],
    ["2027-03-15", 101],
    ["2026-12-01", -3],
  ])("%s is %i days away", (date, days) => {
    expect(daysUntil(date, today)).toBe(days);
  });
});

describe("formatRelative", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  it.each([
    ["2026-12-04T11:59:40Z", "just now"],
    ["2026-12-04T09:00:00Z", "3 hours ago"],
    ["2026-12-03T12:00:00Z", "yesterday"],
    ["2026-12-09T12:00:00Z", "in 5 days"],
  ])("%s → %s", (iso, text) => {
    expect(formatRelative(iso, now)).toBe(text);
  });
});
