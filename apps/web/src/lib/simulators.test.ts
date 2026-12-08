import { describe, expect, it } from "vitest";

import { SIMULATOR_ENVIRONMENTS, simulatorById } from "./simulators";

describe("3D simulator environments", () => {
  it("defines all five playable German environments mapped to real backend scenarios", () => {
    expect(SIMULATOR_ENVIRONMENTS.map((e) => e.id)).toEqual([
      "cafe",
      "station",
      "supermarket",
      "university",
      "office",
    ]);
    const validScenarios = new Set([
      "restaurant",
      "travel",
      "shopping",
      "university",
      "job_interview",
    ]);
    for (const env of SIMULATOR_ENVIRONMENTS) {
      expect(validScenarios.has(env.scenarioCode)).toBe(true);
      expect(env.objectives.length).toBeGreaterThanOrEqual(4);
      expect(env.objects.length).toBeGreaterThanOrEqual(5);
      for (const obj of env.objects) {
        expect(["der", "die", "das"]).toContain(obj.article);
        expect(obj.exampleDe.length).toBeGreaterThan(5);
      }
    }
  });

  it("falls back safely to the A1 Café simulator for unknown slugs", () => {
    expect(simulatorById("cafe").id).toBe("cafe");
    expect(simulatorById("unknown-room").id).toBe("cafe");
  });
});
