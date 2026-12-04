import { describe, expect, it } from "vitest";

import {
  dictationText,
  formatBytes,
  isOlderVersion,
  pendingEvents,
  previewScore,
  retryDelayMs,
  syncEvent,
  uuidv7,
} from "./offline.ts";

describe("previewScore matches the server's scoring", () => {
  it("single and multiple choice", () => {
    expect(previewScore("single_choice", { correct_option_id: "b" }, { option_id: "b" })).toBe(
      true,
    );
    expect(previewScore("single_choice", { correct_option_id: "b" }, { option_id: "a" })).toBe(
      false,
    );
    const multi = { correct_option_ids: ["a", "c"] };
    expect(previewScore("multiple_choice", multi, { option_ids: ["c", "a"] })).toBe(true);
    expect(previewScore("multiple_choice", multi, { option_ids: ["a"] })).toBe(false);
  });

  it("gap fill keeps capitals but not extra spaces", () => {
    const key = { accepted: [["dem"], ["Stadt", "Städte"]] };
    expect(previewScore("gap_fill", key, { gaps: [" dem ", "Städte"] })).toBe(true);
    expect(previewScore("gap_fill", key, { gaps: ["Dem", "Stadt"] })).toBe(false);
    expect(previewScore("gap_fill", key, { gaps: ["dem"] })).toBe(false);
  });

  it("word order ignores case, as tokens can only be rearranged", () => {
    const key = {
      accepted_orders: [
        ["Ich", "wohne", "in", "Kochi"],
        ["In", "Kochi", "wohne", "ich"],
      ],
    };
    expect(previewScore("word_order", key, { order: ["in", "Kochi", "wohne", "ich"] })).toBe(true);
    expect(previewScore("word_order", key, { order: ["wohne", "ich", "in", "Kochi"] })).toBe(false);
  });

  it("dictation counts words and spelling, not punctuation", () => {
    const key = { accepted: ["Wo kann ich parken?"] };
    expect(previewScore("dictation", key, { text: "Wo kann ich  parken" })).toBe(true);
    expect(previewScore("dictation", key, { text: "wo kann ich parken" })).toBe(false);
    expect(dictationText("Geht’s „gut“?")).toBe("Geht's gut");
  });

  it("free text and missing keys wait for the server", () => {
    expect(previewScore("free_text", { min_words: 5 }, { text: "Hallo" })).toBeNull();
    expect(previewScore("single_choice", null, { option_id: "a" })).toBeNull();
  });
});

describe("sync events", () => {
  it("makes time-ordered version 7 ids", () => {
    const a = uuidv7(1_000);
    const b = uuidv7(2_000);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
    expect(uuidv7(5, () => 0)).toBe(uuidv7(5, () => 0));
  });

  it("dates an event when it happened", () => {
    const at = new Date("2026-12-04T10:00:00Z");
    const e = syncEvent("lesson.completed", { lesson_id: "x" }, at);
    expect(e.occurred_at).toBe("2026-12-04T10:00:00.000Z");
    expect(e.type).toBe("lesson.completed");
  });

  it("retries only what has no outcome yet, with growing waits", () => {
    const events = [
      { id: "1", status: "pending" as const },
      { id: "2", status: "applied" as const },
      { id: "3", status: "rejected" as const },
    ];
    expect(pendingEvents(events).map((e) => e.id)).toEqual(["1"]);
    expect([1, 2, 3, 10].map(retryDelayMs)).toEqual([5_000, 10_000, 20_000, 300_000]);
  });
});

describe("helpers", () => {
  it("formats sizes and compares versions", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3_500_000)).toBe("3.3 MB");
    expect(isOlderVersion("0.1.0", "0.2.0")).toBe(true);
    expect(isOlderVersion("0.10.0", "0.9.9")).toBe(false);
    expect(isOlderVersion("1.0.0", "1.0.0")).toBe(false);
  });
});
