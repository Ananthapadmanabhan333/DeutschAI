import { screen, userEvent } from "@testing-library/react-native";

import SignInScreen from "@/app/(auth)/sign-in";
import WelcomeScreen from "@/app/index";

import { renderWithProviders } from "./render";

const mockPush = jest.fn();
const mockSignIn = jest.fn();

jest.mock("expo-router", () => {
  const { Pressable } = jest.requireActual("react-native");
  return {
    useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
    Link: ({ children }: { children: React.ReactElement }) => children,
    Pressable,
  };
});
jest.mock("@/lib/config", () => ({
  config: { apiUrl: "http://api.test", supabase: { url: "x", publishableKey: "y" }, problems: [] },
}));
jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { signInWithPassword: (...args: unknown[]) => mockSignIn(...args) } },
}));

describe("WelcomeScreen", () => {
  beforeEach(() => mockPush.mockReset());

  it("shows the level a route needs and starts sign-up with it", async () => {
    const user = userEvent.setup();
    await renderWithProviders(<WelcomeScreen />);
    expect(screen.getByText("Most applicants need B2.")).toBeTruthy();
    await user.press(screen.getByRole("radio", { name: "Spouse or family visa" }));
    expect(screen.getByRole("radio", { name: "Spouse or family visa" })).toBeChecked();
    expect(screen.getByText("Most applicants need A1.")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Start with this goal" }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/sign-up", params: { route: "spouse" } });
  });
});

describe("SignInScreen", () => {
  beforeEach(() => mockSignIn.mockReset());

  it("validates before calling Supabase", async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SignInScreen />);
    await user.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter an email address like name@example.com.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("explains wrong credentials", async () => {
    mockSignIn.mockResolvedValue({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    const user = userEvent.setup();
    await renderWithProviders(<SignInScreen />);
    await user.type(screen.getByLabelText("Email"), "anju@example.test");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(/don't match/)).toBeTruthy();
    expect(mockSignIn).toHaveBeenCalledWith({
      email: "anju@example.test",
      password: "wrong-password",
    });
  });
});
