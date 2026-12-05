import { describe, expect, it } from "vitest";

import { daysUntil, formatRelative, relativeEnglish } from "./format.ts";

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

describe("relativeEnglish (engines without Intl.RelativeTimeFormat, like Hermes)", () => {
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  it.each([
    [-3, "hour"],
    [-1, "hour"],
    [-1, "minute"],
    [-1, "day"],
    [1, "day"],
    [0, "day"],
    [5, "day"],
    [-1, "week"],
    [1, "month"],
    [-2, "year"],
  ] as const)("%i %s matches Intl", (value, unit) => {
    expect(relativeEnglish(value, unit)).toBe(rtf.format(value, unit));
  });
});
