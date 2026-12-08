import { screen } from "@testing-library/react-native";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

import PlanScreen from "@/app/plan";

import { renderWithProviders } from "./render";

describe("PlanScreen", () => {
  it("shows 100% free open access with no paid tiers or store billing prompts", async () => {
    await renderWithProviders(<PlanScreen />);
    expect(screen.getByText("100% Free Access")).toBeTruthy();
    expect(
      screen.getByText(/completely free\. Every course, AI tutor session/),
    ).toBeTruthy();
    expect(screen.queryByText(/Manage in Google Play/)).toBeNull();
    expect(screen.getByText("Open Learning Map")).toBeTruthy();
  });
});
