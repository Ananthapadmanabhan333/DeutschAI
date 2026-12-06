// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import BillingPage from "@/app/(app)/account/billing/page";
import PlansPage from "@/app/(app)/plans/page";
import { ConsentPrompt, ConsentSetting } from "@/components/analytics/consent";
import { ExamTrend } from "@/components/progress/exam-trend";
import { MistakeTrends } from "@/components/progress/mistake-trends";
import { WeekCard } from "@/components/progress/week-card";
import { axeViolations } from "@/test/axe";

/** Accessibility and content of the plan, billing, consent and progress screens
 * (docs/QA_TEST_PLAN.md): no axe violations, and the facts a learner needs are on screen. */

const setConsent = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn(), useTrackOnce: vi.fn() }));

const ok = <T,>(data: T) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
const idle = { mutate: vi.fn(), isPending: false };

const plan = (code: string, kind: string, price: number, extra: object = {}) => ({
  code,
  name: code === "free" ? "Free" : "Exam Prep Annual",
  summary: "Everything for a year.",
  kind,
  period_months: kind === "subscription" ? 12 : null,
  access_days: null,
  price_minor: price,
  currency: "INR",
  gst_rate_bp: 1800,
  features: ["Every lesson from A1 to C1"],
  allowances: [
    {
      kind: "tutor_message",
      label: "AI tutor messages",
      limit: 10,
      per: "day",
      per_item: false,
      unit: "AI tutor message",
      display_divisor: 1,
    },
  ],
  credits: {},
  refund_days: 7,
  price_approved: false,
  on_google_play: false,
  ...extra,
});
const meter = {
  kind: "tutor_message",
  label: "AI tutor messages",
  limit: 10,
  per: "day",
  per_item: false,
  used: 8,
  credits: 0,
  remaining: 2,
  resets_at: "2026-12-06T00:00:00+05:30",
  state: "warning",
  unit: "AI tutor message",
  display_divisor: 1,
};
const account = {
  plan: plan("exam_prep_annual", "subscription", 499_900),
  source: "subscription",
  subscription: null,
  ends_at: "2027-12-05T10:00:00Z",
  renews: true,
  past_due: false,
  grace_until: null,
  managed_in: "web",
  store_manage_url: null,
  meters: [meter],
  enforced: false,
};

vi.mock("@/lib/api/billing", () => ({
  usePlans: () => ok([plan("free", "free", 0), plan("exam_prep_annual", "subscription", 499_900)]),
  useAccount: () => ok(account),
  useStates: () => ok([{ code: "29", name: "Karnataka" }]),
  useStartCheckout: () => idle,
  useCancelPlan: () => idle,
  useRequestRefund: () => idle,
  openInvoice: vi.fn(),
  usePayments: () =>
    ok({
      items: [
        {
          id: "p1",
          subscription_id: null,
          provider: "sandbox",
          amount_minor: 499_900,
          refunded_minor: 0,
          currency: "INR",
          status: "succeeded",
          description: "Exam Prep Annual",
          plan_code: "exam_prep_annual",
          paid_at: "2026-12-05T10:00:00Z",
          created_at: "2026-12-05T10:00:00Z",
          invoice_id: "i1",
          invoice_number: "DAI/2627/000001",
          refund_status: null,
          refund_automatic: true,
        },
      ],
    }),
}));

let consent: { granted: boolean | null } = { granted: null };
vi.mock("@/lib/api/analytics", () => ({
  useAnalyticsConsent: () => ok({ ...consent, version: 1, decided_at: null }),
  useSetAnalyticsConsent: () => ({ mutate: setConsent, isPending: false }),
  useWeeklySummary: (which: string) =>
    ok({
      week_start: "2026-11-23",
      week_end: "2026-11-29",
      which,
      minutes: 95,
      planned_minutes: 105,
      days_goal_met: 4,
      active_days: 5,
      lessons_completed: 3,
      texts_written: 1,
      speaking_tasks: 1,
      cards_reviewed: 40,
      mocks_completed: 0,
      streak: 5,
      milestones: ["First lesson"],
      mistakes: [],
      focus: "case",
      exam_days_left: 40,
    }),
}));

vi.mock("@/lib/api/queries", () => ({
  useMistakeSummary: () =>
    ok([
      { category: "case", unresolved: 3, total: 20, last_14_days: 8, previous_14_days: 3 },
      { category: "gender", unresolved: 0, total: 5, last_14_days: 1, previous_14_days: 4 },
    ]),
  useExamAttempts: () =>
    ok([
      {
        id: "a1",
        mode: "mock",
        status: "completed",
        paper_title: "Goethe A1 practice 1",
        short_name: "Goethe A1",
        modules: [],
        part_key: null,
        created_at: "2026-11-01T10:00:00Z",
        completed_at: "2026-11-01T11:00:00Z",
        percent: 52,
      },
      {
        id: "a2",
        mode: "mock",
        status: "completed",
        paper_title: "Goethe A1 practice 1",
        short_name: "Goethe A1",
        modules: [],
        part_key: null,
        created_at: "2026-11-20T10:00:00Z",
        completed_at: "2026-11-20T11:00:00Z",
        percent: 68,
      },
    ]),
}));

function view(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

describe("plans and billing", () => {
  it("states price, GST, renewal, cancellation and refunds on the paywall", async () => {
    const { container } = view(<PlansPage />);
    // The amount and the period are styled apart but read as one line.
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && el.textContent === "₹4,999 a year"),
    ).toBeTruthy();
    expect(screen.getAllByText("Price includes GST.").length).toBeGreaterThan(0);
    expect(screen.getByText(/Cancel in two taps/)).toBeTruthy();
    expect(screen.getByText(/Full refund if you ask within 7 days/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows the plan, usage with an 80% warning, and payments", async () => {
    const { container } = view(<BillingPage />);
    expect(screen.getByText("Renews on 5 Dec 2027.")).toBeTruthy();
    expect(screen.getByText("80% used")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel renewal" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Invoice DAI\/2627\/000001/ })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("usage sharing", () => {
  it("asks once and records the answer", async () => {
    consent = { granted: null };
    const user = userEvent.setup();
    const { container } = view(<ConsentPrompt />);
    expect(screen.getByRole("heading", { name: "Help improve DeutschAI?" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "No thanks" }));
    expect(setConsent).toHaveBeenCalledWith(false, expect.anything());
  });

  it("isn't asked again once answered, and can be changed in Settings", async () => {
    consent = { granted: true };
    const { container: prompt } = view(<ConsentPrompt />);
    expect(prompt.textContent).toBe("");
    const { container } = view(<ConsentSetting />);
    expect(screen.getByRole("checkbox", { name: "Share how I use the app" })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("progress", () => {
  it("shows the weeks, mistake trends and mock results accessibly", async () => {
    const { container } = view(
      <>
        <WeekCard />
        <MistakeTrends />
        <ExamTrend />
      </>,
    );
    expect(screen.getAllByText("95 of 105 planned minutes; goal met on 4 days.").length).toBe(2);
    expect(screen.getByText(/8 in the last 2 weeks, up from 3/)).toBeTruthy();
    expect(screen.getByText("From 52% to 68% over 2 mocks.")).toBeTruthy();
    expect(screen.getByText(/not official results/)).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});
