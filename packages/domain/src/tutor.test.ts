import { describe, expect, it } from "vitest";

import { checkPracticeAnswer, countWords, wordDiff } from "./tutor.ts";

describe("wordDiff", () => {
  it("marks a replaced word as removed then added", () => {
    expect(wordDiff("Ich habe nach Berlin gefahren.", "Ich bin nach Berlin gefahren.")).toEqual([
      { kind: "same", text: "Ich" },
      { kind: "removed", text: "habe" },
      { kind: "added", text: "bin" },
      { kind: "same", text: "nach Berlin gefahren." },
    ]);
  });

  it("shows moved words in word-order corrections", () => {
    const diff = wordDiff("Morgen ich gehe ins Kino.", "Morgen gehe ich ins Kino.");
    expect(diff.map((s) => s.kind)).toContain("removed");
    expect(
      diff
        .filter((s) => s.kind !== "removed")
        .map((s) => s.text)
        .join(" "),
    ).toBe("Morgen gehe ich ins Kino.");
    expect(
      diff
        .filter((s) => s.kind !== "added")
        .map((s) => s.text)
        .join(" "),
    ).toBe("Morgen ich gehe ins Kino.");
  });

  it("is all the same when nothing changed", () => {
    expect(wordDiff("Ich spreche  Deutsch.", "Ich spreche Deutsch.")).toEqual([
      { kind: "same", text: "Ich spreche Deutsch." },
    ]);
  });
});

describe("checkPracticeAnswer", () => {
  it("ignores spacing and final punctuation", () => {
    expect(checkPracticeAnswer("  den ", "den")).toBe("correct");
    expect(checkPracticeAnswer("Ich bin gegangen", "Ich bin gegangen.")).toBe("correct");
  });

  it("reports answers that differ only in capital letters", () => {
    expect(checkPracticeAnswer("ich trinke milch", "Ich trinke Milch.")).toBe("capitalisation");
  });

  it("rejects wrong and empty answers", () => {
    expect(checkPracticeAnswer("dem", "den")).toBe("wrong");
    expect(checkPracticeAnswer("", "den")).toBe("wrong");
  });
});

describe("countWords", () => {
  it("counts like the server", () => {
    expect(countWords("Hallo Lena, wie geht's?")).toBe(4);
    expect(countWords("Die E-Mail kam am 3. Mai.")).toBe(6);
    expect(countWords("Ich gehe – heute.  ")).toBe(3);
    expect(countWords("")).toBe(0);
  });
});
