// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { RouteChooser } from "@/components/marketing/route-chooser";
import { axeViolations } from "@/test/axe";

describe("RouteChooser", () => {
  it("shows the level each route needs and carries the choice to sign-up", async () => {
    const { container } = render(<RouteChooser />);
    expect(screen.getByText("Most applicants need B2.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start with this goal" })).toHaveAttribute(
      "href",
      "/sign-up?route=nursing",
    );

    await userEvent.click(screen.getByLabelText("Spouse or family visa"));
    expect(screen.getByRole("radio", { name: "Spouse or family visa" })).toBeChecked();
    expect(screen.getByText("Most applicants need A1.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start with this goal" })).toHaveAttribute(
      "href",
      "/sign-up?route=spouse",
    );

    await userEvent.click(screen.getByLabelText("Skilled worker"));
    expect(screen.getByText("No fixed level.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
