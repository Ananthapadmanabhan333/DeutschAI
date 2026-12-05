// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import PrivacyPage from "@/app/(legal)/privacy/page";
import RefundsPage from "@/app/(legal)/refunds/page";
import TermsPage from "@/app/(legal)/terms/page";
import AiPage from "@/app/(legal)/ai/page";
import { FeedbackDialog } from "@/components/beta/feedback-dialog";
import { InviteGate } from "@/components/beta/invite-gate";
import { axeViolations } from "@/test/axe";

/** The closed-beta screens and the draft legal pages (docs/LAUNCH.md): accessible, and they
 * send what the API expects. */

const redeem = { mutate: vi.fn(), isPending: false, error: null as unknown };
const send = { mutate: vi.fn(), isPending: false, reset: vi.fn() };
vi.mock("@/lib/api/beta", () => ({
  useRedeemInvite: () => redeem,
  useSendFeedback: () => send,
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/listening/abc" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("invite gate", () => {
  it("sends the code as typed and is accessible", async () => {
    const { container } = render(<InviteGate />);
    expect(await axeViolations(container)).toEqual([]);
    expect(screen.getByRole("heading", { name: "Enter your invite code" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Invite code"), "abcd efgh jkmn");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(redeem.mutate).toHaveBeenCalledWith("abcd efgh jkmn");
  });

  it("shows why a code didn't work", () => {
    redeem.error = Object.assign(new Error("That invite code doesn't work"), {
      title: "That invite code doesn't work",
    });
    render(<InviteGate />);
    expect(screen.getByRole("alert")).toHaveTextContent("doesn't work");
    redeem.error = null;
  });
});

describe("feedback", () => {
  it("sends the kind, message and page path", async () => {
    render(<FeedbackDialog />);
    await userEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    const dialog = screen.getByRole("dialog");
    expect(await axeViolations(dialog)).toEqual([]);
    await userEvent.click(screen.getByLabelText("Something doesn't work"));
    await userEvent.type(screen.getByLabelText("Your message"), "Audio stops early");
    await userEvent.click(screen.getAllByRole("button", { name: "Send feedback" }).at(-1)!);
    expect(send.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "bug",
        message: "Audio stops early",
        page: "/listening/abc",
        app: "web",
      }),
      expect.anything(),
    );
  });
});

describe("legal pages", () => {
  it.each([
    ["Privacy policy", PrivacyPage],
    ["Terms of use", TermsPage],
    ["Cancellation and refunds", RefundsPage],
    ["How DeutschAI uses AI", AiPage],
  ])("%s is marked as a draft and is accessible", async (title, Page) => {
    const { container } = render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole("note", { name: "Draft" })).toHaveTextContent("pending legal review");
    expect(await axeViolations(container)).toEqual([]);
  });
});
