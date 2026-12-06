// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoxesIcon, PenLineIcon, SpellCheckIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import GrammarAcademyPage from "@/app/(app)/grammar/page";
import { topicIcon } from "@/components/learning/topic-icon";
import { axeViolations } from "@/test/axe";

/** UI phase 4: the Grammar Academy's search and level filter, and topic icons. */

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useGrammarTopics: () => ({
    isPending: false,
    isError: false,
    data: {
      items: [
        {
          id: "t1",
          slug: "accusative-case",
          title: "The accusative: den, einen, keinen",
          cefr_level: "A1",
          summary: { en: "The direct object takes the accusative." },
        },
        {
          id: "t2",
          slug: "perfect-tense",
          title: "The perfect tense",
          cefr_level: "A2",
          summary: { en: "Talk about the past with haben or sein." },
        },
      ],
    },
  }),
}));

describe("GrammarAcademyPage", () => {
  it("groups topics by level and filters by search and level", async () => {
    const user = userEvent.setup();
    const { container } = render(<GrammarAcademyPage />);
    expect(screen.getAllByRole("link")).toHaveLength(2);

    await user.type(screen.getByRole("searchbox", { name: "Search grammar topics" }), "Akkusativ");
    expect(screen.getByText("No topics match")).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "past");
    expect(screen.getByRole("link", { name: /perfect tense/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /accusative/ })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox"));
    const levels = screen.getByRole("group", { name: "Filter by level" });
    await user.click(within(levels).getByRole("button", { name: "A1" }));
    expect(within(levels).getByRole("button", { name: "A1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("topicIcon", () => {
  it("picks an icon from the slug, with a fallback", () => {
    expect(topicIcon("accusative-case")).toBe(BoxesIcon);
    expect(topicIcon("present-tense-regular")).toBe(PenLineIcon);
    expect(topicIcon("something-else")).toBe(SpellCheckIcon);
  });
});
