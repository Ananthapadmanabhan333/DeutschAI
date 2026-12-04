import { describe, expect, it } from "vitest";

import {
  addToken,
  describeAnswer,
  isAnswered,
  removeToken,
  toApiResponse,
  type QuizQuestion,
} from "./quiz.ts";

const single: QuizQuestion = {
  type: "single_choice",
  payload: {
    options: [
      { id: "a", text: "heiße" },
      { id: "b", text: "heißen" },
    ],
  },
};
const multi: QuizQuestion = {
  type: "multiple_choice",
  payload: {
    options: [
      { id: "a", text: "Hallo" },
      { id: "b", text: "Tschüss" },
      { id: "c", text: "Guten Tag" },
    ],
  },
};
const gaps: QuizQuestion = {
  type: "gap_fill",
  payload: { text: "Ich ___ Rahul. Und wer ___ du?" },
};
// "ist" twice: positions keep repeated words apart.
const order: QuizQuestion = {
  type: "word_order",
  payload: { tokens: ["ist", "Das", "ist", "gut"] },
};
const free: QuizQuestion = { type: "free_text", payload: {} };

describe("isAnswered", () => {
  it("needs an option for single choice", () => {
    expect(isAnswered(single, null)).toBe(false);
    expect(isAnswered(single, {})).toBe(false);
    expect(isAnswered(single, { option_id: "b" })).toBe(true);
  });

  it("needs at least one option for multiple choice", () => {
    expect(isAnswered(multi, { option_ids: [] })).toBe(false);
    expect(isAnswered(multi, { option_ids: ["a"] })).toBe(true);
  });

  it("needs every gap filled with more than spaces", () => {
    expect(isAnswered(gaps, { gaps: ["bin", ""] })).toBe(false);
    expect(isAnswered(gaps, { gaps: ["bin", "  "] })).toBe(false);
    expect(isAnswered(gaps, { gaps: ["bin"] })).toBe(false);
    expect(isAnswered(gaps, { gaps: ["bin", "bist"] })).toBe(true);
  });

  it("needs every token placed for word order", () => {
    expect(isAnswered(order, { order: ["Das", "ist"] })).toBe(false);
    expect(isAnswered(order, { order: ["Das", "ist", "gut", "ist"] })).toBe(true);
  });

  it("needs text for free answers", () => {
    expect(isAnswered(free, { text: " " })).toBe(false);
    expect(isAnswered(free, { text: "Ich wohne in Köln." })).toBe(true);
  });
});

describe("describeAnswer", () => {
  it("shows option text for the learner's and the correct answer", () => {
    expect(describeAnswer(single, { option_id: "a" })).toBe("heiße");
    expect(describeAnswer(single, { correct_option_id: "b" })).toBe("heißen");
    expect(describeAnswer(multi, { correct_option_ids: ["a", "c"] })).toBe("Hallo, Guten Tag");
  });

  it("puts gap answers back into the sentence", () => {
    expect(describeAnswer(gaps, { gaps: ["bin", "bist"] })).toBe("Ich bin Rahul. Und wer bist du?");
    expect(describeAnswer(gaps, { accepted: [["heiße", "bin"], ["bist"]] })).toBe(
      "Ich heiße Rahul. Und wer bist du?",
    );
  });

  it("shows the first accepted word order", () => {
    expect(describeAnswer(order, { accepted_orders: [["Das", "ist", "gut"]] })).toBe("Das ist gut");
  });

  it("is empty without an answer", () => {
    expect(describeAnswer(single, null)).toBe("");
  });
});

describe("word order tokens", () => {
  it("adds and removes by position, so repeated words stay distinct", () => {
    let value = addToken(order, null, 1); // Das
    value = addToken(order, value, 2); // the second "ist"
    value = addToken(order, value, 3); // gut
    value = addToken(order, value, 0); // the first "ist"
    expect(value).toEqual({ order: ["Das", "ist", "gut", "ist"], positions: [1, 2, 3, 0] });
    value = removeToken(order, value, 1);
    expect(value).toEqual({ order: ["Das", "gut", "ist"], positions: [1, 3, 0] });
  });
});

describe("toApiResponse", () => {
  it("drops token positions from word order", () => {
    expect(toApiResponse(order, { order: ["Das", "ist"], positions: [1, 0] })).toEqual({
      order: ["Das", "ist"],
    });
  });

  it("trims gap answers", () => {
    expect(toApiResponse(gaps, { gaps: [" bin ", "bist"] })).toEqual({ gaps: ["bin", "bist"] });
  });

  it("passes other answers through", () => {
    expect(toApiResponse(single, { option_id: "a" })).toEqual({ option_id: "a" });
  });
});

describe("dictation", () => {
  const dictation = { type: "dictation", payload: {} };
  it("needs some text and shows the accepted answer", () => {
    expect(isAnswered(dictation, { text: " " })).toBe(false);
    expect(isAnswered(dictation, { text: "Wo kann ich parken?" })).toBe(true);
    expect(describeAnswer(dictation, { accepted: ["Wo kann ich parken?", "x"] })).toBe(
      "Wo kann ich parken?",
    );
    expect(describeAnswer(dictation, { text: "wo kann" })).toBe("wo kann");
  });
});
