import { describe, expect, it } from "vitest";

import {
  ALL_GRAMMAR_KB,
  CITY_BUILDING_DOSSIERS,
  FOUR_SKILL_ACTIVITIES,
  GRAMMAR_18_CATEGORIES,
  analyzeGermanInput,
  grammarTopicMatchesCategory,
  validateDeutschAI3Content,
} from "./learning-studios";

describe("DeutschAI 3.0 Learning Studios & Content Validation", () => {
  it("passes strict automated content validation with zero missing fields or duplicates", () => {
    const report = validateDeutschAI3Content();
    expect(report.valid).toBe(true);
    expect(report.issues).toEqual([]);
    expect(report.grammarCategoryCount).toBe(18);
    expect(report.buildingDossierCount).toBeGreaterThanOrEqual(7);
    expect(report.fourSkillActivityCount).toBeGreaterThanOrEqual(6);
  });

  it("maps grammar topics across categories and detects real German learner errors", () => {
    expect(GRAMMAR_18_CATEGORIES).toHaveLength(19); // All + 18 categories
    expect(ALL_GRAMMAR_KB.some((t) => grammarTopicMatchesCategory(t, "cases"))).toBe(true);
    expect(ALL_GRAMMAR_KB.some((t) => grammarTopicMatchesCategory(t, "articles"))).toBe(true);

    const weilErr = analyzeGermanInput("Ich lerne Deutsch, weil ich kann reisen", "learning");
    expect(weilErr.detectedMistake).toBe("verb_position");

    const negErr = analyzeGermanInput("Ich habe nicht ein Auto", "learning");
    expect(negErr.detectedMistake).toBe("case");
  });

  it("provides educational dossiers for city locations and all 4 CEFR skills", () => {
    expect(CITY_BUILDING_DOSSIERS.some((b) => b.nameDe === "Café am Markt")).toBe(true);
    const skills = new Set(FOUR_SKILL_ACTIVITIES.map((a) => a.skill));
    expect(skills).toEqual(new Set(["speaking", "listening", "reading", "writing"]));
  });
});
