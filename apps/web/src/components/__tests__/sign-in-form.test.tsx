// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthEditorialPanel } from "@/components/auth/auth-editorial-panel";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { axeViolations } from "@/test/axe";

const replace = vi.fn();
const signInWithPassword = vi.fn();
const signUp = vi.fn();
let params = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  useSearchParams: () => params,
}));
vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithPassword, signUp } }),
}));
vi.mock("@/components/brand/photo-panel", () => ({
  PhotoPanel: ({ className }: { className?: string }) => (
    <div data-testid="photo-panel" className={className} />
  ),
}));

async function fill(email: string, password: string) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("SignInForm", () => {
  beforeEach(() => {
    replace.mockReset();
    signInWithPassword.mockReset();
    signUp.mockReset();
    params = new URLSearchParams();
  });

  it("validates before calling Supabase and links errors to their fields", async () => {
    const { container } = render(<SignInForm />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const email = screen.getByLabelText("Email");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription(/Enter an email address/);
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("explains wrong credentials", async () => {
    signInWithPassword.mockResolvedValue({
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    render(<SignInForm />);
    await fill("anju@example.test", "wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password don't match",
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it("turns thrown network errors into a helpful message instead of raw Failed to fetch", async () => {
    signInWithPassword.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<SignInForm />);
    await fill("anju@example.test", "right-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service");
    expect(replace).not.toHaveBeenCalled();
  });

  it("returns to the page the learner was trying to open", async () => {
    params = new URLSearchParams({ next: "/mistakes?category=case" });
    signInWithPassword.mockResolvedValue({ error: null });
    render(<SignInForm />);
    await fill(" anju@example.test ", "right-password");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/mistakes?category=case"));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "anju@example.test",
      password: "right-password",
    });
  });

  it("never redirects to another site", async () => {
    params = new URLSearchParams({ next: "https://evil.example" });
    signInWithPassword.mockResolvedValue({ error: null });
    render(<SignInForm />);
    await fill("anju@example.test", "right-password");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
  });
});

describe("SignUpForm", () => {
  beforeEach(() => {
    replace.mockReset();
    signUp.mockReset();
    params = new URLSearchParams();
  });

  it("shows the chosen landing-page route and live password strength feedback", async () => {
    params = new URLSearchParams({ route: "nursing" });
    const { container } = render(<SignUpForm />);
    expect(screen.getByText("Nursing recognition")).toBeInTheDocument();
    expect(screen.getByText("Target B2")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Password"), "Stark1234!Pass");
    expect(screen.getByText("Strong password.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("offers a direct sign-in link when the email already exists", async () => {
    signUp.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    });
    render(<SignUpForm />);
    await userEvent.type(screen.getByLabelText("Email"), "anju@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("An account with this email already exists");
    expect(screen.getByRole("link", { name: "Sign in instead" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });
});

describe("AuthEditorialPanel", () => {
  it("cycles through German phrases interactively with zero accessibility violations", async () => {
    const { container } = render(<AuthEditorialPanel />);
    expect(screen.getByText("Termin")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next word" }));
    expect(screen.getByText("Anerkennung")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
