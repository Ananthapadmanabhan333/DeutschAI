// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInForm } from "@/components/auth/sign-in-form";
import { axeViolations } from "@/test/axe";

const replace = vi.fn();
const signInWithPassword = vi.fn();
let params = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh: vi.fn() }),
  useSearchParams: () => params,
}));
vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithPassword } }),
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

  it("returns to the page the learner was trying to open", async () => {
    params = new URLSearchParams({ next: "/mistakes?category=case" });
    signInWithPassword.mockResolvedValue({ error: null });
    render(<SignInForm />);
    await fill("anju@example.test", "right-password");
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
