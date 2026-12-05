import { describe, expect, it } from "vitest";

import {
  accountLine,
  allowanceText,
  meterPercent,
  meterText,
  planTerms,
  priceLine,
  rupees,
} from "./billing.ts";

const monthly = {
  kind: "subscription" as const,
  price_minor: 69_900,
  period_months: 1,
  refund_days: 0,
};
const annual = { ...monthly, price_minor: 499_900, period_months: 12, refund_days: 7 };
const pass = { kind: "pass" as const, price_minor: 999_900, access_days: 183, refund_days: 7 };

describe("prices", () => {
  it("uses rupees with Indian grouping and paise only when present", () => {
    expect(rupees(69_900)).toBe("₹699");
    expect(rupees(499_900)).toBe("₹4,999");
    expect(rupees(10_000_000)).toBe("₹1,00,000");
    expect(rupees(59_237)).toBe("₹592.37");
    expect(rupees(5)).toBe("₹0.05");
  });

  it("says how often a plan is charged", () => {
    expect(priceLine(monthly)).toBe("₹699 a month");
    expect(priceLine(annual)).toBe("₹4,999 a year");
    expect(priceLine(pass)).toBe("₹9,999 once");
    expect(priceLine({ kind: "free", price_minor: 0, refund_days: 0 })).toBe("Free");
  });

  it("states GST, renewal, cancellation and refunds in one place", () => {
    expect(planTerms(annual)).toEqual([
      "Price includes GST.",
      "Renews every year until you cancel. We remind you before it renews.",
      "Cancel in two taps on your Plan page; you keep access until the paid period ends.",
      "Full refund if you ask within 7 days of buying.",
    ]);
    expect(planTerms(pass)[1]).toBe(
      "One payment for about 6 months (183 days) of access. It never renews.",
    );
    expect(planTerms(monthly)[3]).toMatch(/ask for a refund on your Plan page/);
  });
});

describe("allowances and meters", () => {
  const voice = {
    label: "Voice minutes",
    unit: "voice minute",
    display_divisor: 60,
    per_item: false,
  };
  it("describes allowances", () => {
    expect(
      allowanceText({
        label: "AI tutor messages",
        limit: 10,
        per: "day",
        per_item: false,
        unit: "AI tutor message",
        display_divisor: 1,
      }),
    ).toBe("10 AI tutor messages a day");
    expect(
      allowanceText({
        label: "Writing corrections",
        limit: 1,
        per: "week",
        per_item: false,
        unit: "writing correction",
        display_divisor: 1,
      }),
    ).toBe("1 writing correction a week");
    expect(allowanceText({ ...voice, limit: 3600, per: "month" })).toBe("60 voice minutes a month");
    expect(
      allowanceText({
        label: "Mock exam sections",
        limit: 1,
        per: "lifetime",
        per_item: true,
        unit: "mock exam section",
        display_divisor: 1,
      }),
    ).toBe("1 mock exam section per exam");
    expect(
      allowanceText({
        label: "Mock oral exams",
        limit: 0,
        per: "lifetime",
        per_item: false,
        unit: "mock oral",
        display_divisor: 1,
      }),
    ).toBe("Mock oral exams: bought separately");
  });

  it("describes usage, with bought credits", () => {
    const base = {
      label: "AI tutor messages",
      per: "day" as const,
      per_item: false,
      credits: 0,
      display_divisor: 1,
    };
    expect(meterText({ ...base, limit: 10, used: 7, state: "ok" })).toBe("7 of 10 used today");
    expect(meterText({ ...base, limit: null, used: 40, state: "unlimited" })).toBe("Unlimited");
    expect(
      meterText({ ...voice, limit: 600, per: "month", used: 600, credits: 3400, state: "ok" }),
    ).toBe("10 of 10 minutes used this month · 56 minutes bought left");
    expect(meterText({ ...base, limit: 0, per: "lifetime", used: 0, state: "exhausted" })).toBe(
      "Bought separately",
    );
    expect(meterPercent({ ...base, limit: 10, used: 8, state: "warning" })).toBe(80);
    expect(meterPercent({ ...base, limit: 10, used: 14, state: "exhausted" })).toBe(100);
    expect(meterPercent({ ...base, limit: null, used: 3, state: "unlimited" })).toBeNull();
  });
});

describe("account line", () => {
  const facts = { renews: false, past_due: false, managed_in: "web" as const };
  it("says where the plan stands", () => {
    expect(accountLine({ ...facts, source: "free", managed_in: "none" })).toBe(
      "You're on the free plan.",
    );
    expect(
      accountLine({
        ...facts,
        source: "subscription",
        renews: true,
        ends_at: "2027-01-05T10:00:00Z",
      }),
    ).toBe("Renews on 5 Jan 2027.");
    expect(
      accountLine({ ...facts, source: "subscription", ends_at: "2027-01-05T10:00:00Z" }),
    ).toMatch(/^Cancelled: you keep access until 5 Jan 2027/);
    expect(accountLine({ ...facts, source: "pass", ends_at: "2027-06-06T00:00:00Z" })).toBe(
      "Active until 6 Jun 2027. It doesn't renew.",
    );
    expect(
      accountLine({
        ...facts,
        source: "subscription",
        past_due: true,
        grace_until: "2027-01-08T00:00:00Z",
        managed_in: "store",
      }),
    ).toMatch(/until 8 Jan 2027: update your payment method in Google Play/);
  });
});
