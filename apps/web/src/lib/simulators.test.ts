import { describe, expect, it } from "vitest";

import {
  detectCompletedObjectives,
  SIMULATOR_ENVIRONMENTS,
  simulatorById,
} from "./simulators";

describe("3D simulator environments", () => {
  it("defines all six CEFR interactive German worlds with valid backend scenarios, drills, and culture notes", () => {
    const ids = SIMULATOR_ENVIRONMENTS.map((e) => e.id);
    expect(ids).toEqual(["cafe", "station", "supermarket", "university", "office", "clinic"]);

    const knownBackendScenarios = new Set([
      "restaurant",
      "travel",
      "shopping",
      "university",
      "job_interview",
      "hospital_handover",
    ]);

    for (const env of SIMULATOR_ENVIRONMENTS) {
      expect(knownBackendScenarios.has(env.scenarioCode)).toBe(true);
      expect(env.objects.length).toBeGreaterThanOrEqual(5);
      expect(env.objectives.length).toBeGreaterThanOrEqual(4);
      expect(env.objectiveSignals.length).toBe(env.objectives.length);
      expect(env.quickPhrases.length).toBeGreaterThanOrEqual(4);
      expect(env.drills.length).toBeGreaterThanOrEqual(4);
      expect(env.culturalNote.title.length).toBeGreaterThan(5);
      expect(env.culturalNote.body.length).toBeGreaterThan(20);

      const objectKeys = new Set(env.objects.map((o) => o.key));
      for (const obj of env.objects) {
        expect(["der", "die", "das"]).toContain(obj.article);
        expect(obj.noun.length).toBeGreaterThan(0);
        expect(obj.caseHint.length).toBeGreaterThan(0);
      }
      for (const drill of env.drills) {
        expect(objectKeys.has(drill.objectKey)).toBe(true);
        expect(drill.options).toContain(drill.correct);
        expect(drill.grammarRule.length).toBeGreaterThan(10);
      }
    }
  });

  it("detects completed conversation objectives from real learner German messages", () => {
    const cafe = simulatorById("cafe");
    const status = detectCompletedObjectives(cafe, [
      "Guten Tag! Ich möchte bitte einen Kaffee mit Milch.",
      "Die Rechnung, bitte!",
    ]);
    expect(status).toEqual([true, true, true, true]);
  });

  it("falls back cleanly to the Café simulator for unknown environment slugs", () => {
    expect(simulatorById("station").id).toBe("station");
    expect(simulatorById("unknown-room").id).toBe("cafe");
  });
});
