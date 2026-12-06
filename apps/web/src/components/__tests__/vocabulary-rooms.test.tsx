// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VocabularyRooms } from "@/components/rooms/vocabulary-rooms";
import type { SceneProps } from "@/components/three/scene-host";
import type { RoomSceneProps } from "@/components/three/scenes/room-scene";
import type { Word } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

/** Animation stage 7: the vocabulary rooms page, its word list, panel and scene. */
const webgl = vi.hoisted(() => ({ available: false }));
vi.mock("@/components/three/quality", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/three/quality")>()),
  hasWebGL: () => webgl.available,
}));

const scene = vi.hoisted(() => ({ last: null as (SceneProps & RoomSceneProps) | null }));
vi.mock("@/components/three/scenes/room-scene", () => ({
  default: function FakeRoom(props: SceneProps & RoomSceneProps) {
    scene.last = props;
    const { onReady } = props;
    useEffect(() => onReady(), [onReady]);
    return (
      <div
        data-testid="room"
        data-room={props.room}
        data-chosen={props.chosen ?? ""}
        data-overview={String(props.overview)}
      />
    );
  },
}));

function noun(
  lemma: string,
  article: "der" | "die" | "das",
  english: string,
  extra: Partial<Word> = {},
): Word {
  return {
    id: `${lemma}-${extra.cefr_level ?? "A1"}`,
    lemma,
    article,
    plural: null,
    part_of_speech: "noun",
    cefr_level: "A1",
    translations: { en: english },
    example_de: null,
    example_translations: {},
    ...extra,
  };
}

const words: Word[] = [
  noun("Kühlschrank", "der", "fridge", {
    plural: "Kühlschränke",
    example_de: "Die Milch ist im Kühlschrank.",
    example_translations: { en: "The milk is in the fridge." },
  }),
  noun("Kühlschrank", "der", "fridge (A2)", { cefr_level: "A2" }),
  noun("Tisch", "der", "table", { plural: "Tische" }),
  noun("Milch", "die", "milk"),
  noun("Apfel", "der", "apple", { plural: "Äpfel" }),
  noun("Krankenhaus", "das", "hospital", { plural: "Krankenhäuser" }),
];

const api = vi.hoisted(() => ({
  studied: [] as string[],
  added: [] as string[][],
  nounsFail: false,
  words: [] as Word[],
}));

vi.mock("@/lib/api/room-words", () => ({
  useNouns: () =>
    api.nounsFail
      ? { isError: true, error: new Error("offline"), data: undefined, refetch: vi.fn() }
      : { isError: false, data: api.words, isFetching: false, refetch: vi.fn() },
}));

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useCardsForWords: (ids: string[]) => ({
    isPending: false,
    data: ids.filter((id) => api.studied.includes(id)).map((id) => ({ word: { id } })),
  }),
  useAddCards: () => ({
    isPending: false,
    mutate: (ids: string[]) => api.added.push(ids),
  }),
}));

class OnScreen {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  localStorage.clear();
  webgl.available = false;
  scene.last = null;
  api.studied = [];
  api.added = [];
  api.nounsFail = false;
  api.words = words;
  vi.stubGlobal("IntersectionObserver", OnScreen);
});

afterEach(() => vi.unstubAllGlobals());

describe("vocabulary rooms", () => {
  it("lists only the room's words that are in the dictionary, and says how many wait", async () => {
    const { container } = render(<VocabularyRooms />);
    const list = screen.getByRole("heading", { name: "Words in die Küche" })
      .nextElementSibling as HTMLElement;
    const buttons = within(list).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual([
      "der Kühlschrank",
      "der Tisch",
      "die Milch",
      "der Apfel",
    ]);
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText("12 more objects appear here once their words are in the dictionary."),
    ).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows the chosen word's article, plural, meaning and example from the dictionary", async () => {
    const user = userEvent.setup();
    render(<VocabularyRooms />);
    const panel = screen.getByRole("region", { name: "der Kühlschrank" });
    // The A1 entry, not the A2 one.
    expect(within(panel).getByText("fridge")).toBeInTheDocument();
    expect(within(panel).getByText("die Kühlschränke")).toBeInTheDocument();
    expect(within(panel).getByText("Die Milch ist im Kühlschrank.")).toBeInTheDocument();
    expect(within(panel).getByText("The milk is in the fridge.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "die Milch" }));
    const milk = screen.getByRole("region", { name: "die Milch" });
    expect(within(milk).queryByText("Plural")).toBeNull();
    expect(within(milk).getByText("milk")).toBeInTheDocument();
  });

  it("adds the word to reviews with Study, and says when it is already there", async () => {
    const user = userEvent.setup();
    api.studied = ["Tisch-A1"];
    render(<VocabularyRooms />);
    await user.click(
      within(screen.getByRole("region", { name: "der Kühlschrank" })).getByRole("button", {
        name: "Study",
      }),
    );
    expect(api.added).toEqual([["Kühlschrank-A1"]]);

    await user.click(screen.getByRole("button", { name: /der Tisch/ }));
    const panel = screen.getByRole("region", { name: "der Tisch" });
    expect(within(panel).getByText("In your reviews")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Study" })).toBeNull();
  });

  it("changes room, sharing words between rooms, and keeps an empty room honest", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<VocabularyRooms />);
    await user.click(screen.getByRole("button", { name: /das Restaurant/ }));
    expect(screen.getByRole("button", { name: /das Restaurant/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("region", { name: "der Tisch" })).toBeInTheDocument();
    expect(
      screen.getByText("14 more objects appear here once their words are in the dictionary."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /die Stadt/ }));
    expect(screen.getByRole("region", { name: "das Krankenhaus" })).toBeInTheDocument();

    api.words = words.filter((w) => w.lemma !== "Krankenhaus");
    unmount();
    render(<VocabularyRooms />);
    await user.click(screen.getByRole("button", { name: /die Stadt/ }));
    expect(screen.getByText("No words for this room yet")).toBeInTheDocument();
  });

  it("says so when the dictionary can't be read", () => {
    api.nounsFail = true;
    render(<VocabularyRooms />);
    expect(screen.getByText("The rooms didn't load")).toBeInTheDocument();
  });

  it("still loads the room under reduced motion, telling it to cut instead of glide", async () => {
    webgl.available = true;
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<VocabularyRooms />);
    await screen.findByTestId("room");
    expect(scene.last?.reducedMotion).toBe(true);
  });

  it("shows the flat plan without WebGL, and the 3D room following the choice with it", async () => {
    const { container, unmount } = render(<VocabularyRooms />);
    expect(container.querySelector("[data-scene-state]")).toHaveAttribute(
      "data-scene-state",
      "fallback",
    );
    // A dot for each of the four objects whose word is published.
    expect(container.querySelectorAll("[data-scene-state] svg circle")).toHaveLength(4);
    unmount();

    webgl.available = true;
    const user = userEvent.setup();
    render(<VocabularyRooms />);
    const room = await screen.findByTestId("room");
    await waitFor(() =>
      expect(room.closest("[data-scene-state]")).toHaveAttribute("data-scene-state", "ready"),
    );
    // Starts over the whole room, with the first word chosen.
    expect(room).toHaveAttribute("data-overview", "true");
    expect(room).toHaveAttribute("data-chosen", "fridge");
    expect(scene.last?.objects).toEqual([
      { key: "fridge", label: "der Kühlschrank" },
      { key: "table", label: "der Tisch" },
      { key: "milk", label: "die Milch" },
      { key: "apple", label: "der Apfel" },
    ]);
    // A working scene: it loads under reduced motion too.
    expect(scene.last?.reducedMotion).toBe(false);

    await user.click(screen.getByRole("button", { name: "die Milch" }));
    expect(screen.getByTestId("room")).toHaveAttribute("data-chosen", "milk");
    expect(screen.getByTestId("room")).toHaveAttribute("data-overview", "false");

    // Clicking an object in the room chooses its word in the list.
    act(() => scene.last!.onSelect("apple"));
    expect(screen.getByRole("button", { name: "der Apfel" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("region", { name: "der Apfel" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show the whole room" }));
    expect(screen.getByTestId("room")).toHaveAttribute("data-overview", "true");
  });
});
