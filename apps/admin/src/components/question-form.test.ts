import { describe, expect, it } from "vitest";

import { buildSpec, describeAnswer } from "./question-form";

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
