// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { GermanReferenceLab } from "@/components/lab/german-reference-lab";
import { detectGenderRule } from "@/lib/german-reference";
import { axeViolations } from "@/test/axe";

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useVocabulary: () => ({
    isPending: false,
    isError: false,
    data: {
      pages: [
        {
          items: [
            {
              id: "n1",
              lemma: "Wohnung",
              article: "die",
              plural: "die Wohnungen",
              part_of_speech: "noun",
              cefr_level: "A1",
              translations: { en: "apartment" },
            },
          ],
        },
      ],
    },
  }),
}));

describe("GermanReferenceLab", () => {
  it("drills der/die/das with suffix feedback and switches across all 5 reference tabs cleanly", async () => {
    const user = userEvent.setup();
    const { container } = render(<GermanReferenceLab />);

    // Tab 1: Der/Die/Das Trainer
    expect(screen.getByText(/___ Wohnung/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /die.*Feminine/i }));
    expect(screen.getByText(/Richtig!/i)).toBeInTheDocument();
    expect(screen.getByText(/Ends in -ung/i)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);

    // Tab 2: Cases & Declension
    await user.click(screen.getByRole("tab", { name: /Cases & Declension/i }));
    expect(screen.getByText(/Interactive Case & Adjective Declension Chart/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /No article \(Strong\)/i }));
    expect(screen.getByText(/frischen Kaffee/i)).toBeInTheDocument();

    // Tab 3: Verb Conjugator
    await user.click(screen.getByRole("tab", { name: /Verb Conjugator/i }));
    expect(screen.getByText(/Präsens/i)).toBeInTheDocument();

    // Tab 4: Modal Particles
    await user.click(screen.getByRole("tab", { name: /Modal Particles/i }));
    expect(screen.getByText(/Gib mir mal das Salz!/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Showing: Natural Native German/i }));
    expect(screen.getByText(/Gib mir das Salz!/i)).toBeInTheDocument();

    // Tab 5: False Friends & Idioms
    await user.click(screen.getByRole("tab", { name: /False Friends & Idioms/i }));
    expect(screen.getByRole("heading", { name: "bekommen" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Everyday Idioms/i }));
    expect(screen.getByRole("heading", { name: "die Daumen drücken" })).toBeInTheDocument();
  });
});

describe("detectGenderRule", () => {
  it("identifies high-accuracy German suffix rules", () => {
    expect(detectGenderRule("Prüfung", "die")).toContain("-ung");
    expect(detectGenderRule("Brötchen", "das")).toContain("-chen");
    expect(detectGenderRule("Optimismus", "der")).toContain("-ismus");
  });
});
