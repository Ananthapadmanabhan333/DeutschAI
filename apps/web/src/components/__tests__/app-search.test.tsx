// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppSearch } from "@/components/app-shell/app-search";
import { axeViolations } from "@/test/axe";

/** The top-bar search (docs/UI_COMPONENTS.md): pages, courses, grammar and words. */

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/dashboard",
}));
vi.mock("@/lib/api/queries", () => ({
  useCourses: () => ({
    data: { items: [{ id: "c1", title: "A1 Everyday life", cefr_level: "A1" }] },
  }),
  useGrammarTopics: () => ({
    data: {
      items: [
        { id: "g1", title: "The dative: articles", slug: "dative", cefr_level: "A2" },
        { id: "g2", title: "Word order in main clauses", slug: "word-order", cefr_level: "A1" },
      ],
    },
  }),
}));
const words = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({
  browserApi: () => ({ GET: words }),
  unwrap: (p: Promise<{ data: unknown }>) => p.then((r) => r.data),
}));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AppSearch />
    </QueryClientProvider>,
  );
}

describe("AppSearch", () => {
  beforeEach(() => {
    push.mockReset();
    words.mockResolvedValue({
      data: {
        items: [{ id: "w1", lemma: "Dativ", article: "der", translations: { en: "dative" } }],
      },
    });
  });

  it("opens with Ctrl+K, finds grammar and words, and opens the chosen one with Enter", async () => {
    setup();
    await userEvent.keyboard("{Control>}k{/Control}");
    const box = await screen.findByRole("combobox", { name: "Search DeutschAI" });
    expect(await axeViolations(screen.getByRole("dialog"))).toEqual([]);
    await userEvent.type(box, "dativ");
    expect(await screen.findByRole("option", { name: /The dative: articles/ })).toBeInTheDocument();
    expect(await screen.findByRole("option", { name: /der Dativ/ })).toBeInTheDocument();
    expect(words).toHaveBeenCalledWith("/v1/vocabulary", {
      params: { query: { q: "dativ", limit: 6 } },
    });
    // The first result is selected; Down moves to the word.
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/vocabulary?q=Dativ"));
  });

  it("lists pages before anything is typed and says when nothing matches", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Search DeutschAI" }));
    expect(await screen.findByRole("option", { name: "Home" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("combobox"), "q");
    expect(await screen.findByText(/Nothing matches/)).toBeInTheDocument();
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.type(screen.getByRole("combobox"), "uben");
    expect(screen.queryByRole("option", { name: "Home" })).toBeNull();
  });
});
