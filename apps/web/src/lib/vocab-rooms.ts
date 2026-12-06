import type { CefrLevel, Word } from "@/lib/api/queries";

/**
 * The vocabulary rooms (animation stage 7): a kitchen, a restaurant and a city square whose
 * objects are German nouns. This module says which word each object stands for and, given the
 * dictionary from `/v1/vocabulary`, which objects can be shown. An object appears only when
 * its word is published; nothing about a word (article, plural, meaning, example) is written
 * here, it all comes from the API. Pure, so the page, the scene and the tests agree.
 */

export type RoomId = "kitchen" | "restaurant" | "city";

export interface RoomObject {
  /** Stable id of the 3D object, unique within its room. */
  key: string;
  /** The dictionary lemma the object stands for, spelt as the dictionary spells it. */
  lemma: string;
}

export interface Room {
  id: RoomId;
  /** The room's own name, shown as a heading: a label for the place, not dictionary data. */
  article: "der" | "die" | "das";
  noun: string;
  english: string;
  objects: readonly RoomObject[];
}

export const rooms: readonly Room[] = [
  {
    id: "kitchen",
    article: "die",
    noun: "Küche",
    english: "kitchen",
    objects: [
      { key: "fridge", lemma: "Kühlschrank" },
      { key: "stove", lemma: "Herd" },
      { key: "cupboard", lemma: "Schrank" },
      { key: "shelf", lemma: "Regal" },
      { key: "washer", lemma: "Waschmaschine" },
      { key: "clock", lemma: "Uhr" },
      { key: "table", lemma: "Tisch" },
      { key: "chair", lemma: "Stuhl" },
      { key: "lamp", lemma: "Lampe" },
      { key: "bread", lemma: "Brot" },
      { key: "milk", lemma: "Milch" },
      { key: "bottle", lemma: "Flasche" },
      { key: "apple", lemma: "Apfel" },
      { key: "banana", lemma: "Banane" },
      { key: "tomato", lemma: "Tomate" },
      { key: "egg", lemma: "Ei" },
    ],
  },
  {
    id: "restaurant",
    article: "das",
    noun: "Restaurant",
    english: "restaurant",
    objects: [
      { key: "table", lemma: "Tisch" },
      { key: "chair", lemma: "Stuhl" },
      { key: "lamp", lemma: "Lampe" },
      { key: "menu", lemma: "Speisekarte" },
      { key: "plate", lemma: "Teller" },
      { key: "glass", lemma: "Glas" },
      { key: "coffee", lemma: "Kaffee" },
      { key: "tea", lemma: "Tee" },
      { key: "cake", lemma: "Kuchen" },
      { key: "juice", lemma: "Saft" },
      { key: "water", lemma: "Wasser" },
      { key: "fish", lemma: "Fisch" },
      { key: "meat", lemma: "Fleisch" },
      { key: "rice", lemma: "Reis" },
      { key: "vegetables", lemma: "Gemüse" },
    ],
  },
  {
    id: "city",
    article: "die",
    noun: "Stadt",
    english: "city",
    objects: [
      { key: "hospital", lemma: "Krankenhaus" },
      { key: "office", lemma: "Bürgeramt" },
      { key: "church", lemma: "Kirche" },
      { key: "pharmacy", lemma: "Apotheke" },
      { key: "surgery", lemma: "Praxis" },
      { key: "cafe", lemma: "Café" },
      { key: "market", lemma: "Markt" },
      { key: "platform", lemma: "Bahnsteig" },
      { key: "clock", lemma: "Uhr" },
      { key: "postbox", lemma: "Briefkasten" },
      { key: "bin", lemma: "Mülltonne" },
      { key: "lights", lemma: "Ampel" },
    ],
  },
];

export function roomById(id: RoomId): Room {
  return rooms.find((room) => room.id === id)!;
}

/** Every lemma any room needs, each once. */
export const roomLemmas: readonly string[] = [
  ...new Set(rooms.flatMap((room) => room.objects.map((o) => o.lemma))),
];

export interface PlacedWord {
  key: string;
  word: Word;
}

export interface FurnishedRoom {
  room: Room;
  /** Objects whose word is in the dictionary, in the room's order. */
  objects: PlacedWord[];
  /** How many of the room's objects are hidden because their word is not published yet. */
  missing: number;
}

const levelOrder: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/**
 * The dictionary entry for a lemma: an exact, case-sensitive match on a noun. When a word is
 * published at more than one level (Kühlschrank is in A1 and A2), the lowest level wins, so
 * the room shows the simplest example; ties go to the lowest id, so the choice is stable.
 */
export function findWord(words: readonly Word[], lemma: string): Word | null {
  let best: Word | null = null;
  for (const word of words) {
    if (word.lemma !== lemma || word.part_of_speech !== "noun") continue;
    if (
      !best ||
      levelOrder.indexOf(word.cefr_level) < levelOrder.indexOf(best.cefr_level) ||
      (word.cefr_level === best.cefr_level && word.id < best.id)
    )
      best = word;
  }
  return best;
}

/** Matches a room's objects to the dictionary; objects without a published word are left out. */
export function furnishRoom(room: Room, words: readonly Word[]): FurnishedRoom {
  const objects: PlacedWord[] = [];
  for (const object of room.objects) {
    const word = findWord(words, object.lemma);
    if (word) objects.push({ key: object.key, word });
  }
  return { room, objects, missing: room.objects.length - objects.length };
}

/** The sentence a room shows when some of its objects are hidden, or null when none are. */
export function missingNote(missing: number): string | null {
  if (missing <= 0) return null;
  return missing === 1
    ? "One more object appears here once its word is in the dictionary."
    : `${missing} more objects appear here once their words are in the dictionary.`;
}
