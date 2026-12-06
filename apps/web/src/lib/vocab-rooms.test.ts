import { describe, expect, it } from "vitest";

import type { Word } from "@/lib/api/queries";

import { findWord, furnishRoom, missingNote, roomById, roomLemmas, rooms } from "./vocab-rooms";

/** Animation stage 7: which room objects can be shown, from the dictionary alone. */
function word(lemma: string, extra: Partial<Word> = {}): Word {
  return {
    id: `${lemma}-${extra.cefr_level ?? "A1"}`,
    lemma,
    article: "der",
    plural: null,
    part_of_speech: "noun",
    cefr_level: "A1",
    translations: { en: lemma.toLowerCase() },
    example_de: null,
    example_translations: {},
    ...extra,
  };
}

describe("findWord", () => {
  it("matches the lemma exactly, and only nouns", () => {
    const words = [word("Tischler"), word("tisch"), word("Tisch", { part_of_speech: "verb" })];
    expect(findWord(words, "Tisch")).toBeNull();
    const tisch = word("Tisch");
    expect(findWord([...words, tisch], "Tisch")).toBe(tisch);
  });

  it("prefers the lowest level when a word is published twice", () => {
    const a2 = word("Kühlschrank", { cefr_level: "A2" });
    const a1 = word("Kühlschrank", { cefr_level: "A1" });
    expect(findWord([a2, a1], "Kühlschrank")).toBe(a1);
    expect(findWord([a1, a2], "Kühlschrank")).toBe(a1);
  });
});

describe("furnishRoom", () => {
  it("shows only objects whose word is published, in the room's order, and counts the rest", () => {
    const kitchen = roomById("kitchen");
    const furnished = furnishRoom(kitchen, [word("Tisch"), word("Kühlschrank"), word("Apfel")]);
    expect(furnished.objects.map((o) => o.key)).toEqual(["fridge", "table", "apple"]);
    expect(furnished.objects[0]!.word.lemma).toBe("Kühlschrank");
    expect(furnished.missing).toBe(kitchen.objects.length - 3);
  });

  it("shows an empty room when the dictionary has none of its words", () => {
    const furnished = furnishRoom(roomById("city"), []);
    expect(furnished.objects).toEqual([]);
    expect(furnished.missing).toBe(roomById("city").objects.length);
  });

  it("is complete when every lemma is published", () => {
    for (const room of rooms) {
      const furnished = furnishRoom(
        room,
        roomLemmas.map((lemma) => word(lemma)),
      );
      expect(furnished.missing).toBe(0);
      expect(furnished.objects).toHaveLength(room.objects.length);
    }
  });
});

describe("missingNote", () => {
  it("says how many objects wait for their words", () => {
    expect(missingNote(0)).toBeNull();
    expect(missingNote(1)).toBe("One more object appears here once its word is in the dictionary.");
    expect(missingNote(3)).toBe(
      "3 more objects appear here once their words are in the dictionary.",
    );
  });
});
