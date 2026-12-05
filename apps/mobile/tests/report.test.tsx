import { screen, userEvent } from "@testing-library/react-native";

import { ReportButton } from "@/components/report-button";

import { renderWithProviders } from "./render";

const mockReport = jest.fn();
jest.mock("@/lib/queries", () => ({
  reportAnswer: (...args: unknown[]) => mockReport(...args),
}));

beforeEach(() => mockReport.mockReset());

describe("ReportButton", () => {
  it("reports an AI answer with a reason and a comment", async () => {
    mockReport.mockResolvedValue({ id: "r1" });
    const user = userEvent.setup();
    await renderWithProviders(<ReportButton feature="writing" sourceId="s1" />);
    await user.press(screen.getByRole("button", { name: "Report a problem with this answer" }));
    expect(screen.queryByRole("radio", { name: "It heard something I didn't say" })).toBeNull();
    await user.press(screen.getByRole("radio", { name: "The score or correction is unfair" }));
    await user.type(screen.getByLabelText("Anything to add? (optional)"), "Too strict");
    await user.press(screen.getByRole("button", { name: "Send report" }));
    expect(mockReport).toHaveBeenCalledWith({
      feature: "writing",
      source_id: "s1",
      category: "wrong_score",
      comment: "Too strict",
    });
    expect(await screen.findByText("Reported. Thank you.")).toBeTruthy();
  });

  it("treats an answer reported before as done", async () => {
    mockReport.mockRejectedValue(Object.assign(new Error("dup"), { code: "already_reported" }));
    const user = userEvent.setup();
    await renderWithProviders(<ReportButton feature="tutor" sourceId="m1" />);
    await user.press(screen.getByRole("button", { name: "Report a problem with this answer" }));
    await user.press(screen.getByRole("radio", { name: "It's unclear" }));
    await user.press(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("Reported. Thank you.")).toBeTruthy();
  });
});
