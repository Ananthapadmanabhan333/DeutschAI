import { describe, expect, it } from "vitest";

import { buildClip, buildSpec, describeAnswer } from "./question-form";

const blank = {
  options: "",
  correct: [],
  gapText: "",
  gapAnswers: "",
  sentence: "",
  alternatives: "",
};

describe("buildSpec", () => {
  it("turns option lines into lettered options with the chosen answer", () => {
    const spec = buildSpec("single_choice", {
      ...blank,
      options: "Haben\n\n Hast \nHat",
      correct: ["a"],
    });
    expect(spec).toEqual({
      type: "single_choice",
      options: [
        { id: "a", text: "Haben" },
        { id: "b", text: "Hast" },
        { id: "c", text: "Hat" },
      ],
      correct_option_id: "a",
    });
    expect(describeAnswer(spec)).toBe("Haben");
  });

  it("keeps every chosen option for multiple choice", () => {
    const spec = buildSpec("multiple_choice", {
      ...blank,
      options: "Hallo\nTschüss\nGuten Tag",
      correct: ["a", "c"],
    });
    expect(spec.correct_option_ids).toEqual(["a", "c"]);
    expect(describeAnswer(spec)).toBe("Hallo, Guten Tag");
  });

  it("reads one line per gap, with / between accepted answers", () => {
    const spec = buildSpec("gap_fill", {
      ...blank,
      gapText: "Ich ___ Rahul. Und wer ___ du?",
      gapAnswers: "bin / heiße\nbist",
    });
    expect(spec).toEqual({
      type: "gap_fill",
      text: "Ich ___ Rahul. Und wer ___ du?",
      accepted: [["bin", "heiße"], ["bist"]],
    });
    expect(describeAnswer(spec)).toBe("bin / heiße | bist");
  });

  it("uses the sentence as the tokens and adds alternative orders", () => {
    const spec = buildSpec("word_order", {
      ...blank,
      sentence: "Heute gehe ich  ins Kino",
      alternatives: "Ich gehe heute ins Kino",
    });
    expect(spec.tokens).toEqual(["Heute", "gehe", "ich", "ins", "Kino"]);
    expect(spec.accepted_orders).toEqual([
      ["Heute", "gehe", "ich", "ins", "Kino"],
      ["Ich", "gehe", "heute", "ins", "Kino"],
    ]);
  });

  it("needs no answer key for free text", () => {
    expect(buildSpec("free_text", blank)).toEqual({ type: "free_text" });
    expect(describeAnswer({ type: "free_text" })).toBe("Reviewed by a person");
  });
});

describe("dictation", () => {
  it("keeps each accepted spelling and describes them", () => {
    const spec = buildSpec("dictation", {
      ...blank,
      dictation: " Wo kann ich parken? \n\nWo kann ich hier parken?",
    });
    expect(spec).toEqual({
      type: "dictation",
      accepted: ["Wo kann ich parken?", "Wo kann ich hier parken?"],
    });
    expect(describeAnswer(spec)).toBe("Wo kann ich parken?  or  Wo kann ich hier parken?");
  });

  it("sends the clip in milliseconds, or the whole recording", () => {
    expect(buildClip("", "1", "2")).toBeNull();
    expect(buildClip("rec", "", "")).toEqual({ asset_id: "rec", start_ms: null, end_ms: null });
    expect(buildClip("rec", "1,25", "3.4")).toEqual({
      asset_id: "rec",
      start_ms: 1250,
      end_ms: 3400,
    });
  });
});
