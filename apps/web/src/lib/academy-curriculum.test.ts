import { describe, expect, it } from "vitest";

import {
  ACADEMY_COURSES,
  ACADEMY_GRAMMAR_KB,
  ALL_CEFR_LEVELS,
  EXAM_PROVIDERS,
  VOCABULARY_COLLECTIONS,
  recommendForMistakeCategory,
  validateAcademyContent,
} from "./academy-curriculum";

describe("DeutschAI Academy A1–C2 Knowledge Base & Validator", () => {
  it("passes automated linguistic quality validation with zero errors", () => {
    const report = validateAcademyContent();
    expect(report.issues).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.coursesCount).toBe(71);
    expect(report.collectionsCount).toBe(44);
    expect(report.grammarTopicsCount).toBeGreaterThanOrEqual(12);
    expect(report.exercisesCount).toBeGreaterThanOrEqual(24);
  });

  it("covers every CEFR level from A1 through C2 across courses and deep grammar", () => {
    for (const level of ALL_CEFR_LEVELS) {
      expect(ACADEMY_COURSES.some((c) => c.level === level)).toBe(true);
      expect(ACADEMY_GRAMMAR_KB.some((g) => g.level === level)).toBe(true);
    }
    expect(EXAM_PROVIDERS.map((p) => p.id)).toEqual(["goethe", "telc", "testdaf", "oesd"]);
    expect(VOCABULARY_COLLECTIONS.length).toBe(44);
  });

  it("maps live backend mistake categories to matching canonical grammar lessons and 3D worlds", () => {
    const rec = recommendForMistakeCategory("case");
    expect(rec.grammarTopic.level).toBe("A1");
    expect(rec.worldHref).toContain("/world");

    const wordOrder = recommendForMistakeCategory("word_order");
    expect(wordOrder.grammarTopic.id).toBe("a1-v2-word-order");
  });
});
