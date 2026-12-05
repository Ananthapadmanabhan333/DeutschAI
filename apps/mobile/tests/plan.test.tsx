import { screen, userEvent } from "@testing-library/react-native";
import { Linking } from "react-native";

import PlanScreen from "@/app/plan";

import { renderWithProviders } from "./render";

let mockAccount: unknown;

jest.mock("@/lib/queries", () => ({
  useBillingAccount: () => ({
    data: mockAccount,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

const meter = (over: Record<string, unknown>) => ({
  kind: "tutor_message",
  label: "AI tutor messages",
  limit: 10,
  per: "day",
  per_item: false,
  used: 8,
  credits: 0,
  remaining: 2,
  resets_at: "2026-12-06T18:30:00Z",
  state: "warning",
  unit: "AI tutor message",
  display_divisor: 1,
  ...over,
});

const base = {
  plan: { name: "Free", code: "free" },
  source: "free",
  subscription: null,
  ends_at: null,
  renews: false,
  past_due: false,
  grace_until: null,
  managed_in: "none",
  store_manage_url: null,
  enforced: false,
  meters: [
    meter({}),
    meter({
      kind: "voice_seconds",
      label: "Voice minutes",
      limit: 600,
      used: 120,
      state: "ok",
      display_divisor: 60,
      per: "month",
    }),
    meter({ kind: "mock_oral", label: "Mock oral exams", limit: null, state: "unlimited" }),
  ],
};

describe("PlanScreen", () => {
  it("shows the free plan with usage and an 80% warning", async () => {
    mockAccount = base;
    await renderWithProviders(<PlanScreen />);
    expect(screen.getByText("You're on the free plan.")).toBeTruthy();
    expect(screen.getByText(/8 of 10 used today/)).toBeTruthy();
    expect(screen.getByText("80% used")).toBeTruthy();
    expect(screen.getByText(/2 of 10 minutes used this month/)).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "AI tutor messages" })).toBeTruthy();
    expect(screen.queryByText("Mock oral exams")).toBeNull(); // unlimited, no meter
    expect(screen.getByText(/counted but not applied yet/)).toBeTruthy();
    expect(screen.getByText("Plans can't be bought in the app yet.")).toBeTruthy();
  });

  it("sends Google Play subscribers to the store to manage their plan", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    mockAccount = {
      ...base,
      plan: { name: "Exam Prep Monthly", code: "exam_prep_monthly" },
      source: "subscription",
      renews: true,
      ends_at: "2027-01-05T10:00:00Z",
      managed_in: "store",
      store_manage_url: "https://play.google.com/store/account/subscriptions?package=app.deutschai",
      enforced: true,
    };
    const user = userEvent.setup();
    await renderWithProviders(<PlanScreen />);
    expect(screen.getByText("Renews on 5 Jan 2027.")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Manage in Google Play" }));
    expect(open).toHaveBeenCalledWith(
      "https://play.google.com/store/account/subscriptions?package=app.deutschai",
    );
  });
});
