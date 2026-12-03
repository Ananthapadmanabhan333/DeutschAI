import { ApiError } from "@deutschai/api-client";
import { screen, userEvent } from "@testing-library/react-native";
import { BookOpen } from "lucide-react-native";

import { Button } from "@/components/ui/button";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { ConfirmDialog } from "@/components/ui/dialog";
import { LevelLadder } from "@/components/ui/level-ladder";
import { EmptyView, ErrorView } from "@/components/ui/states";
import { TextField } from "@/components/ui/text-field";

import { renderWithProviders, withProviders } from "./render";

describe("Button", () => {
  it("is a labelled button that reports busy and disabled states", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderWithProviders(<Button label="Save changes" onPress={onPress} />);
    await user.press(screen.getByRole("button", { name: "Save changes" }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await screen.rerender(withProviders(<Button label="Save changes" onPress={onPress} loading />));
    const busy = screen.getByRole("button", { name: "Save changes" });
    expect(busy).toBeBusy();
    expect(busy).toBeDisabled();
    await user.press(busy);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("TextField", () => {
  it("is named by its label and reads its error as a hint", async () => {
    await renderWithProviders(<TextField label="Email" error="Enter an email address." />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveProp("accessibilityHint", "Enter an email address.");
    expect(screen.getByText("Enter an email address.")).toBeTruthy();
  });

  it("shows and hides a password", async () => {
    const user = userEvent.setup();
    await renderWithProviders(<TextField label="Password" password />);
    expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
    await user.press(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", false);
    expect(screen.getByRole("button", { name: "Hide password" })).toBeTruthy();
  });
});

describe("ChoiceItem", () => {
  it("is a radio with a checked state", async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    await renderWithProviders(
      <ChoiceGroup label="Appearance">
        <ChoiceItem title="Light" selected onSelect={jest.fn()} />
        <ChoiceItem title="Dark" selected={false} onSelect={onSelect} />
      </ChoiceGroup>,
    );
    expect(screen.getByLabelText("Appearance")).toHaveProp("accessibilityRole", "radiogroup");
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Dark" })).not.toBeChecked();
    await user.press(screen.getByRole("radio", { name: "Dark" }));
    expect(onSelect).toHaveBeenCalled();
  });
});

describe("LevelLadder", () => {
  it("describes the levels for screen readers", async () => {
    await renderWithProviders(<LevelLadder current="A2" target="B2" />);
    expect(screen.getByLabelText("Current level A2, target level B2")).toBeTruthy();
  });
});

describe("states", () => {
  it("error view shows the message and reference, and retries", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    const error = new ApiError({
      type: "t",
      title: "Service unavailable",
      status: 503,
      code: "unavailable",
      correlation_id: "req-9",
    });
    await renderWithProviders(<ErrorView error={error} onRetry={onRetry} />);
    expect(screen.getByText("Service unavailable")).toBeTruthy();
    expect(screen.getByText("Reference: req-9")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("empty view says what will appear and offers an action", async () => {
    await renderWithProviders(
      <EmptyView
        icon={BookOpen}
        title="No courses yet"
        description="They appear when published."
        action={<Button label="Browse" />}
      />,
    );
    expect(screen.getByText("No courses yet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Browse" })).toBeTruthy();
  });
});

describe("ConfirmDialog", () => {
  it("confirms or cancels", async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const user = userEvent.setup();
    await renderWithProviders(
      <ConfirmDialog
        open
        title="Sign out of all devices?"
        description="You'll be signed out everywhere."
        confirmLabel="Sign out everywhere"
        destructive
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole("header", { name: "Sign out of all devices?" })).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Sign out everywhere" }));
    expect(onConfirm).toHaveBeenCalled();
    await user.press(screen.getAllByRole("button", { name: "Cancel" })[0]!);
    expect(onCancel).toHaveBeenCalled();
  });
});
