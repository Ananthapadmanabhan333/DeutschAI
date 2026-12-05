import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";

import DeleteAccountScreen from "@/app/delete-account";

import { renderWithProviders } from "./render";

/** Me → Delete account (docs/SECURITY.md): says what happens, needs the typed word, then
 * clears the phone and signs out. */

const base = {
  plan_name: "Exam prep",
  access_until: "2027-03-01T00:00:00Z",
  renewal_cancelled: true,
  store_manage_url: null as string | null,
  invoices_kept: 1,
  can_delete: true,
  blocked_reason: null as string | null,
};
let mockPreview = base;
const mockDelete = jest.fn();
const mockSignOut = jest.fn(() => Promise.resolve({ error: null }));
const mockRemoveChapters = jest.fn((_id: string) => undefined);
const mockClearOutbox = jest.fn((_id: string) => undefined);
const mockUpdateSettings = jest.fn((_change: unknown) => undefined);

jest.mock("@/lib/account", () => ({
  useDeletionPreview: () => ({
    data: mockPreview,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useDeleteAccount: () => ({ mutateAsync: mockDelete, isPending: false, error: null }),
}));
jest.mock("@/lib/auth", () => ({
  useAuth: () => ({ session: { user: { id: "u1" } }, signOut: mockSignOut }),
}));
jest.mock("@/lib/offline/downloads", () => ({
  removeAllChapters: (id: string) => mockRemoveChapters(id),
}));
jest.mock("@/lib/offline/outbox", () => ({ clearOutbox: (id: string) => mockClearOutbox(id) }));
jest.mock("@/lib/app-settings", () => ({
  updateSettings: (change: unknown) => mockUpdateSettings(change),
}));

describe("DeleteAccountScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPreview = base;
    mockDelete.mockResolvedValue(undefined);
  });

  it("says what happens, needs the word, then clears the phone and signs out", async () => {
    await renderWithProviders(<DeleteAccountScreen />);
    expect(screen.getByText(/Exam prep plan stops renewing/)).toBeOnTheScreen();
    expect(screen.getByText(/1 March 2027/)).toBeOnTheScreen();
    expect(screen.getByText(/Your invoice is kept/)).toBeOnTheScreen();
    const button = screen.getByRole("button", { name: "Delete my account" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "delete");
    expect(button).toBeEnabled();
    await userEvent.press(button);
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith("local"));
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockRemoveChapters).toHaveBeenCalledWith("u1");
    expect(mockClearOutbox).toHaveBeenCalledWith("u1");
    expect(mockUpdateSettings).toHaveBeenCalledWith({ pushOptIn: false });
  });

  it("keeps everything when the deletion fails", async () => {
    mockDelete.mockRejectedValue(new Error("We couldn't delete your account just now"));
    await renderWithProviders(<DeleteAccountScreen />);
    await userEvent.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await userEvent.press(screen.getByRole("button", { name: "Delete my account" }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockRemoveChapters).not.toHaveBeenCalled();
  });

  it("sends a Google Play subscriber to the store first", async () => {
    mockPreview = {
      ...base,
      can_delete: false,
      blocked_reason: "manage_in_store",
      store_manage_url: "https://play.google.com/store/account/subscriptions?package=x",
    };
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderWithProviders(<DeleteAccountScreen />);
    expect(screen.getByText("Cancel your plan in Google Play first")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
    await userEvent.press(screen.getByRole("button", { name: "Open Google Play subscriptions" }));
    expect(open).toHaveBeenCalledWith(
      "https://play.google.com/store/account/subscriptions?package=x",
    );
  });
});
