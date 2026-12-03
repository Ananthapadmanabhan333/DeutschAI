// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookOpenIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { PasswordInput } from "@deutschai/ui/password-input";
import { LevelLadder } from "@deutschai/ui/level-ladder";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { Button } from "@deutschai/ui/button";
import { ApiError } from "@/lib/api/client";
import { axeViolations } from "@/test/axe";

describe("LevelLadder", () => {
  it("describes current and target levels for screen readers", async () => {
    const { container } = render(<LevelLadder current="A2" target="B2" alsoAccepted="B1" />);
    expect(screen.getByRole("list")).toHaveAccessibleName(
      "Current level A2, target level B2, B1 also accepted",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("says when a route has no fixed level", () => {
    render(<LevelLadder target={null} />);
    expect(screen.getByRole("list")).toHaveAccessibleName("No fixed level");
  });
});

describe("states", () => {
  it("empty state offers the next step", async () => {
    const { container } = render(
      <EmptyState
        icon={BookOpenIcon}
        title="No courses yet"
        description="They appear when published."
        action={<Button>Browse</Button>}
      />,
    );
    expect(screen.getByRole("heading", { name: "No courses yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Browse" })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("error state explains the failure, shows the reference and retries", async () => {
    const onRetry = vi.fn();
    const error = new ApiError({
      type: "about:blank",
      title: "Service unavailable",
      status: 503,
      code: "unavailable",
      correlation_id: "req-123",
    });
    const { container } = render(<ErrorState error={error} onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Service unavailable");
    expect(screen.getByText("req-123")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("spinner announces what is loading", () => {
    render(<Spinner label="Loading courses" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading courses");
  });
});

describe("PasswordInput", () => {
  it("toggles visibility with a labelled, pressed-state button", async () => {
    render(
      <label>
        Password
        <PasswordInput />
      </label>,
    );
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    await userEvent.click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
