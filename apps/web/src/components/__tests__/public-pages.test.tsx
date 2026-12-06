// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";

import { googleSignInEnabled } from "@/components/auth/google-button";
import { PricingPreview } from "@/components/marketing/pricing-preview";
import { RouteField } from "@/components/profile/profile-fields";
import { emptyProfile, type ProfileValues } from "@deutschai/domain";
import { axeViolations } from "@/test/axe";

/** UI phase 2: the landing page's live pricing and the onboarding goal tiles. */

const plans = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/billing", () => ({ usePlans: plans }));

const plan = (over: Record<string, unknown>) => ({
  code: "free",
  name: "Free",
  summary: "Start learning.",
  kind: "free",
  period_months: null,
  access_days: null,
  price_minor: 0,
  currency: "INR",
  gst_rate_bp: 1800,
  features: ["Daily review"],
  allowances: [],
  credits: {},
  refund_days: 0,
  price_approved: true,
  ...over,
});

describe("PricingPreview", () => {
  it("shows the catalogue's plans without add-ons, amount and period apart", async () => {
    plans.mockReturnValue({
      isPending: false,
      isError: false,
      data: [
        plan({}),
        plan({
          code: "exam_prep_monthly",
          name: "Exam Prep Monthly",
          kind: "subscription",
          period_months: 1,
          price_minor: 69_900,
          price_approved: false,
        }),
        plan({ code: "tutor_minutes", name: "Tutor minutes", kind: "addon", price_minor: 9_900 }),
      ],
    });
    const { container } = render(<PricingPreview />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    const monthly = screen.getByRole("article", { name: "Exam Prep Monthly" });
    expect(within(monthly).getByText("₹699")).toBeInTheDocument();
    expect(within(monthly).getByText("a month")).toBeInTheDocument();
    expect(screen.queryByText("Tutor minutes")).not.toBeInTheDocument();
    expect(screen.getByText(/aren't final yet/)).toBeInTheDocument();
    expect(within(monthly).getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/sign-up",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("says when the plans can't be loaded and offers to try again", () => {
    plans.mockReturnValue({
      isPending: false,
      isError: true,
      error: new Error("Network error"),
      refetch: vi.fn(),
    });
    render(<PricingPreview />);
    expect(screen.getByText("Plans didn't load")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

function Goals() {
  const form = useForm<ProfileValues>({ defaultValues: { ...emptyProfile, route: "" } });
  return (
    <FormProvider {...form}>
      <RouteField />
    </FormProvider>
  );
}

describe("Onboarding goal tiles", () => {
  it("are a radio group that marks the chosen goal", async () => {
    const { container } = render(<Goals />);
    const nursing = screen.getByRole("radio", { name: /Nursing recognition/ });
    await userEvent.click(nursing);
    expect(nursing).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(8);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("Google sign-in", () => {
  it("is off unless NEXT_PUBLIC_GOOGLE_SIGN_IN is true", () => {
    expect(googleSignInEnabled).toBe(false);
  });
});
