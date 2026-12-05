// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeleteAccount } from "@/components/account/delete-account";
import type { DeletionPreview } from "@/lib/api/account";
import { axeViolations } from "@/test/axe";

/** Deleting the account from Settings (docs/SECURITY.md): says what happens, needs the typed
 * word, then signs out and leaves. */

const base: DeletionPreview = {
  plan_name: "Exam prep",
  access_until: "2027-03-01T00:00:00Z",
  renewal_cancelled: true,
  store_manage_url: null,
  invoices_kept: 2,
  can_delete: true,
  blocked_reason: null,
};
const preview = {
  data: base as DeletionPreview | undefined,
  isPending: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};
const remove = { mutateAsync: vi.fn(), isPending: false };
vi.mock("@/lib/api/account", () => ({
  useDeletionPreview: () => preview,
  useDeleteAccount: () => remove,
}));
const signOut = vi.fn(() => Promise.resolve({ error: null }));
vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({ auth: { signOut } }),
}));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh: vi.fn() }) }));
const clear = vi.fn();
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ clear }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

async function openDialog() {
  render(<DeleteAccount />);
  await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
  return screen.getByRole("dialog");
}

describe("delete account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    preview.data = base;
    remove.mutateAsync.mockResolvedValue(undefined);
  });

  it("says what happens and needs the word before deleting", async () => {
    const dialog = await openDialog();
    expect(await axeViolations(dialog)).toEqual([]);
    expect(dialog).toHaveTextContent("Exam prep plan stops renewing");
    expect(dialog).toHaveTextContent("1 March 2027");
    expect(dialog).toHaveTextContent("Your invoices are kept");
    const button = screen.getByRole("button", { name: "Delete my account" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "delet");
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "e");
    expect(button).toBeEnabled();
    await userEvent.click(button);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(remove.mutateAsync).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(clear).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Your account has been deleted.");
  });

  it("stays signed in and says why when deleting fails", async () => {
    remove.mutateAsync.mockRejectedValue(new Error("We couldn't delete your account just now"));
    await openDialog();
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("We couldn't delete your account just now"),
    );
    expect(signOut).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends a Google Play subscriber to the store first", async () => {
    preview.data = {
      ...base,
      renewal_cancelled: false,
      can_delete: false,
      blocked_reason: "manage_in_store",
      store_manage_url: "https://play.google.com/store/account/subscriptions?package=x",
    };
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent("Cancel your plan in Google Play first");
    expect(screen.getByRole("link", { name: "Open Google Play subscriptions" })).toHaveAttribute(
      "href",
      "https://play.google.com/store/account/subscriptions?package=x",
    );
    expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
    expect(await axeViolations(dialog)).toEqual([]);
  });
});
