// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LevelStudyKitPanel } from "@/components/learning/level-study-kit";
import { LEVEL_STUDY_KITS, buildLevelStudyGuideMarkdown } from "@/lib/level-study-kits";
import { axeViolations } from "@/test/axe";

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useGrammarTopics: () => ({
    isPending: false,
    isError: false,
    data: {
      items: [
        {
          id: "g1",
          slug: "relativsaetze",
          title: "Relative clauses (Relativsätze)",
          cefr_level: "B1",
          summary: { en: "Connect clauses with der, die, das, denen." },
        },
      ],
    },
  }),
  useVocabulary: () => ({
    isPending: false,
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
    data: {
      pages: [
        {
          items: [
            {
              id: "v1",
              lemma: "Arbeitsvertrag",
              article: "der",
              plural: "Arbeitsverträge",
              part_of_speech: "noun",
              cefr_level: "B1",
              translations: { en: "employment contract" },
              example_de: "Ich habe meinen Arbeitsvertrag unterschrieben.",
            },
          ],
        },
      ],
    },
  }),
}));

describe("LevelStudyKitPanel", () => {
  it("renders complete level study materials across all tabs and passes axe checks", async () => {
    const user = userEvent.setup();
    const { container } = render(<LevelStudyKitPanel level="B1" allowLevelSwitch />);

    expect(
      screen.getByRole("heading", { name: /B1 Complete Study Materials/i }),
    ).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);

    // Switch to Exam Blueprint
    await user.click(screen.getByRole("tab", { name: /Exam Blueprint/i }));
    expect(screen.getByRole("heading", { name: "Schreiben" })).toBeInTheDocument();

    // Switch to Phrasebank (Redemittel)
    await user.click(screen.getByRole("tab", { name: /Phrasebank/i }));
    expect(screen.getByText(/Ich möchte heute über das Thema/i)).toBeInTheDocument();

    // Switch to Reading & Model Essay + test interactive comprehension question
    await user.click(screen.getByRole("tab", { name: /Reading & Model Essay/i }));
    expect(screen.getByText(/Homeoffice oder Büro/i)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Der spontane Austausch mit Kollegen fehlt oft/i }),
    );
    expect(screen.getByText(/Why this scores full marks/i)).toBeInTheDocument();

    // Switch to Audio & Pronunciation + speed toggle
    await user.click(screen.getByRole("tab", { name: /Audio & Pronunciation/i }));
    expect(screen.getByText(/Pronunciation & Shadowing Deck/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /0\.75× Slow/i }));

    // Switch to Level Grammar
    await user.click(screen.getByRole("tab", { name: /Level Grammar/i }));
    expect(screen.getByRole("link", { name: /Relative clauses/i })).toHaveAttribute(
      "href",
      "/grammar/g1",
    );

    // Switch to Level Vocabulary
    await user.click(screen.getByRole("tab", { name: /Level Vocabulary/i }));
    expect(screen.getByText(/employment contract/i)).toBeInTheDocument();

    // Switch to 4-Week Plan
    await user.click(screen.getByRole("tab", { name: /4-Week Plan/i }));
    expect(screen.getByText(/Week 1/i)).toBeInTheDocument();

    // Switch CEFR level pill to C1
    await user.click(screen.getByRole("button", { name: "C1" }));
    expect(
      screen.getByRole("heading", { name: /C1 Complete Study Materials/i }),
    ).toBeInTheDocument();
  });
});

describe("buildLevelStudyGuideMarkdown", () => {
  it("builds a complete offline markdown guide for every CEFR level A1-C1", () => {
    for (const lvl of ["A1", "A2", "B1", "B2", "C1"] as const) {
      const md = buildLevelStudyGuideMarkdown(
        LEVEL_STUDY_KITS[lvl],
        ["Sample Topic"],
        [{ article: "der", lemma: "Test", plural: "Tests", meaning: "test" }],
      );
      expect(md).toContain(`CEFR ${lvl}`);
      expect(md).toContain("Exam Blueprint");
      expect(md).toContain("Redemittel");
      expect(md).toContain("4-Week Mastery Study Plan");
    }
  });
});
