// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AiNote } from "@/components/tutor/answer-view";
import { axeViolations } from "@/test/axe";

const send = vi.fn();
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useReportAnswer: () => ({
    mutate: (body: unknown, options: { onSuccess: () => void }) => {
      send(body);
      options.onSuccess();
    },
    isPending: false,
  }),
}));

function renderNote(feature: "tutor" | "speaking") {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AiNote model="gemini" report={{ feature, sourceId: "m1" }} />
    </QueryClientProvider>,
  );
}

beforeEach(() => send.mockReset());

describe("Report a problem", () => {
  it("sends the learner's report on an AI answer", async () => {
    const user = userEvent.setup();
    renderNote("tutor");
    await user.click(screen.getByRole("button", { name: "Report a problem" }));
    const dialog = screen.getByRole("dialog", { name: "Report a problem with this answer" });
    expect(await axeViolations(dialog)).toEqual([]);
    // Speech-only and score-only reasons aren't offered for a tutor answer.
    expect(screen.queryByLabelText("It heard something I didn't say")).toBeNull();
    expect(screen.queryByLabelText("The score or correction is unfair")).toBeNull();
    const submit = screen.getByRole("button", { name: "Send report" });
    expect(submit).toBeDisabled();
    await user.click(screen.getByLabelText("The explanation is wrong"));
    await user.type(screen.getByLabelText("Anything to add? (optional)"), "Wrong case rule");
    await user.click(submit);
    expect(send).toHaveBeenCalledWith({
      feature: "tutor",
      source_id: "m1",
      category: "wrong_explanation",
      comment: "Wrong case rule",
    });
    expect(screen.getByText("Reported. Thank you.")).toBeInTheDocument();
  });

  it("offers speech reasons for spoken feedback", async () => {
    const user = userEvent.setup();
    renderNote("speaking");
    await user.click(screen.getByRole("button", { name: "Report a problem" }));
    expect(screen.getByLabelText("It heard something I didn't say")).toBeInTheDocument();
  });
});
