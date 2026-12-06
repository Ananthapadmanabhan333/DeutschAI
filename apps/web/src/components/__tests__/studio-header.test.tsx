// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MicIcon } from "lucide-react";
import { describe, expect, it } from "vitest";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { axeViolations } from "@/test/axe";

/** UI phase 5: the title block shared by the AI Tutor and the Speaking, Listening and Writing areas. */
describe("StudioHeader", () => {
  it("gives the page one heading with its description, and hides the icon", async () => {
    const { container } = render(
      <StudioHeader icon={MicIcon} title="Speaking Lab" description="Practise speaking." />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Speaking Lab" })).toBeInTheDocument();
    expect(screen.getByText("Practise speaking.")).toBeInTheDocument();
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});
