// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { VocabFlashcardDeck } from "@/components/aaa/vocab-flashcard-deck";
import { MainNavigation } from "@/components/app-shell/main-navigation";
import type { Word } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/app-shell/app-search", () => ({ AppSearch: () => <div data-testid="search" /> }));
vi.mock("@/components/app-shell/notification-bell", () => ({ NotificationBell: () => <div data-testid="bell" /> }));
vi.mock("@/components/app-shell/user-menu", () => ({ UserMenu: () => <div data-testid="user" /> }));

const SAMPLE_WORDS: Word[] = [
  {
    id: "w1",
    lemma: "Bahnhof",
    article: "der",
    plural: "Bahnhöfe",
    part_of_speech: "noun",
    cefr_level: "A1",
    translations: { en: "train station" },
    example_de: "Der Bahnhof ist direkt im Zentrum.",
    example_translations: { en: "The train station is right in the center." },
  } as unknown as Word,
  {
    id: "w2",
    lemma: "Bäckerei",
    article: "die",
    plural: "Bäckereien",
    part_of_speech: "noun",
    cefr_level: "A1",
    translations: { en: "bakery" },
    example_de: "Die Bäckerei öffnet um sieben Uhr.",
    example_translations: { en: "The bakery opens at seven o'clock." },
  } as unknown as Word,
];

describe("AAA UI Reconstruction components", () => {
  it("renders the fixed top command bar links and opens the Command Menu", async () => {
    const onOpen = vi.fn();
    const { container } = render(<MainNavigation account={null} onOpenCommandMenu={onOpen} />);
    for (const label of ["Home", "My Learning", "Explore", "Grammar", "Vocabulary", "Practice", "AI Tutor"]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: "Open Command Menu (Esc)" }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("flips 3D flashcards, validates der/die/das articles, and advances cards", async () => {
    const user = userEvent.setup();
    render(<VocabFlashcardDeck words={SAMPLE_WORDS} />);
    expect(screen.getByText(/Card 1 of 2/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "der" }));
    expect(screen.getByText("Richtig!")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Flip Card" }));
    expect(screen.getByText("train station")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Card 2 of 2/)).toBeInTheDocument();
  });
});
