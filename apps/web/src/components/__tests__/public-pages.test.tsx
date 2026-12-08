// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";

import { googleSignInEnabled } from "@/components/auth/google-button";
import { PricingPreview } from "@/components/marketing/pricing-preview";
import { RouteField } from "@/components/profile/profile-fields";
import { emptyProfile, type ProfileValues } from "@deutschai/domain";
import { axeViolations } from "@/test/axe";

/** UI phase 2: the landing page's free open-access preview and the onboarding goal tiles. */

describe("PricingPreview", () => {
  it("shows 100% free open access with no paid tiers and passes accessibility checks", async () => {
    const { container } = render(<PricingPreview />);
    const card = screen.getByRole("article", { name: "Free Forever" });
    expect(within(card).getByText("Free")).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /Create free account/ })).toHaveAttribute(
      "href",
      "/sign-up",
    );
    expect(await axeViolations(container)).toEqual([]);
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
