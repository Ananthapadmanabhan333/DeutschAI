/** Shared wording for plans, prices and usage (docs/BILLING.md), the same on web and mobile.
 * Prices come from the server in paise and include GST (PRD SUB-FR-03). The paywall states
 * what a plan contains, its price, how it renews and how to cancel, in one view (SUB-FR-13). */

import { formatDate } from "./format.ts";

export type Period = "day" | "week" | "month" | "lifetime";

export interface PlanFacts {
  kind: "free" | "subscription" | "pass" | "addon";
  price_minor: number;
  period_months?: number | null;
  access_days?: number | null;
  refund_days: number;
}

export interface AllowanceFacts {
  label: string;
  limit: number;
  per: Period;
  per_item: boolean;
  unit: string;
  display_divisor: number;
}

export interface MeterFacts {
  label: string;
  limit?: number | null;
  per?: Period | null;
  per_item: boolean;
  used: number;
  credits: number;
  state: "ok" | "warning" | "exhausted" | "unlimited";
  display_divisor: number;
}

/** The calendar day of a timestamp where the learner is (not the UTC day), for formatDate. */
export function localDay(timestamp: string): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Indian digit grouping: 1,00,000 rather than 100,000. */
function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const head = s.slice(0, -3);
  const tail = s.slice(-3);
  return `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${tail}`;
}

/** "₹4,999", or "₹4,999.50" when there are paise. */
export function rupees(minor: number): string {
  const whole = Math.floor(minor / 100);
  const paise = minor % 100;
  return `₹${groupIndian(whole)}${paise ? `.${String(paise).padStart(2, "0")}` : ""}`;
}

/** The price with how often it's charged: "₹699 a month". */
export function priceLine(plan: PlanFacts): string {
  if (plan.kind === "free") return "Free";
  const price = rupees(plan.price_minor);
  if (plan.kind !== "subscription") return `${price} once`;
  const months = plan.period_months ?? 1;
  if (months === 1) return `${price} a month`;
  if (months === 12) return `${price} a year`;
  return `${price} every ${months} months`;
}

function accessLength(days: number): string {
  const months = Math.round(days / 30.4);
  return months >= 2 ? `about ${months} months (${days} days)` : `${days} days`;
}

/** Renewal, access and refund terms in plain words (SUB-FR-09, 10, 13). */
export function planTerms(plan: PlanFacts): string[] {
  if (plan.kind === "free") return ["No payment, no time limit."];
  const terms = ["Price includes GST."];
  if (plan.kind === "subscription") {
    const months = plan.period_months ?? 1;
    const every =
      months === 1 ? "every month" : months === 12 ? "every year" : `every ${months} months`;
    terms.push(
      `Renews ${every} until you cancel. We remind you before it renews.`,
      "Cancel in two taps on your Plan page; you keep access until the paid period ends.",
    );
  } else if (plan.kind === "pass") {
    terms.push(
      `One payment for ${accessLength(plan.access_days ?? 0)} of access. It never renews.`,
    );
  } else {
    terms.push("One payment. Nothing renews.");
  }
  terms.push(
    plan.refund_days > 0
      ? `Full refund if you ask within ${plan.refund_days} days of buying.`
      : "If something went wrong with a payment, ask for a refund on your Plan page.",
  );
  return terms;
}

function perText(per: Period, perItem: boolean): string {
  if (perItem) return " per exam";
  return { day: " a day", week: " a week", month: " a month", lifetime: "" }[per];
}

function amount(n: number, divisor: number): number {
  return divisor > 1 ? Math.floor(n / divisor) : n;
}

function plural(n: number, unit: string): string {
  return n === 1 ? unit : `${unit}s`;
}

/** "10 AI tutor messages a day"; "Mock oral exams: bought separately" for a zero limit. */
export function allowanceText(a: AllowanceFacts): string {
  if (a.limit === 0) return `${a.label}: bought separately`;
  const n = amount(a.limit, a.display_divisor);
  return `${n} ${plural(n, a.unit)}${perText(a.per, a.per_item)}`;
}

const WINDOW: Record<Period, string> = {
  day: "today",
  week: "this week",
  month: "this month",
  lifetime: "so far",
};

/** One meter in words: "7 of 10 used today", "Unlimited", "Bought separately". */
export function meterText(m: MeterFacts): string {
  if (m.state === "unlimited" || m.limit === null || m.limit === undefined) return "Unlimited";
  const unit = m.display_divisor > 1 ? " minutes" : "";
  const extra =
    m.credits > 0 ? ` · ${amount(m.credits, m.display_divisor)}${unit} bought left` : "";
  if (m.limit === 0)
    return m.credits > 0
      ? `${amount(m.credits, m.display_divisor)}${unit} bought left`
      : "Bought separately";
  if (m.per_item) return `${amount(m.limit, m.display_divisor)} per exam${extra}`;
  const used = amount(Math.min(m.used, m.limit), m.display_divisor);
  const limit = amount(m.limit, m.display_divisor);
  return `${used} of ${limit}${unit} used ${WINDOW[m.per ?? "lifetime"]}${extra}`;
}

/** Share of the allowance used, for a progress bar (0-100), or null when unlimited. */
export function meterPercent(m: MeterFacts): number | null {
  if (m.limit === null || m.limit === undefined || m.limit === 0 || m.per_item) return null;
  return Math.min(100, Math.round((m.used / m.limit) * 100));
}

export interface AccountFacts {
  source: "free" | "subscription" | "pass" | "grant";
  ends_at?: string | null;
  renews: boolean;
  past_due: boolean;
  grace_until?: string | null;
  managed_in: "web" | "store" | "support" | "none";
}

/** Where the learner's plan stands, in one sentence. */
export function accountLine(a: AccountFacts): string {
  const end = a.ends_at ? formatDate(localDay(a.ends_at)) : null;
  if (a.source === "free") return "You're on the free plan.";
  if (a.past_due && a.grace_until) {
    const where = a.managed_in === "store" ? "in Google Play" : "and try again";
    return `Your last payment didn't go through. You keep access until ${formatDate(localDay(a.grace_until))}: update your payment method ${where}.`;
  }
  if (a.source === "grant") return `Given by DeutschAI support until ${end}. Nothing is charged.`;
  if (a.source === "pass") return `Active until ${end}. It doesn't renew.`;
  if (a.renews) return `Renews on ${end}.`;
  return `Cancelled: you keep access until ${end}, and nothing more is charged.`;
}
