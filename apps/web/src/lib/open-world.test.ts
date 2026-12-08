import { describe, expect, it } from "vitest";

import {
  AVATAR_PRESETS,
  WORLD_BUILDINGS,
  WORLD_DISTRICTS,
  WORLD_MISSIONS,
  WORLD_NPCS,
  districtAtPoint,
  evaluateMissionObjectives,
  missionById,
  resolvePlayerCollision,
} from "./open-world";

describe("DeutschAI Open-World German City domain model", () => {
  it("defines all 8 interconnected German districts with non-overlapping centres and valid spawns", () => {
    expect(WORLD_DISTRICTS.map((d) => d.id)).toEqual([
      "centre",
      "residential",
      "transport",
      "education",
      "business",
      "culture",
      "healthcare",
      "recreation",
    ]);

    for (const d of WORLD_DISTRICTS) {
      expect(districtAtPoint(d.center[0], d.center[1]).id).toBe(d.id);
      const [sx, sz] = d.spawn;
      const [rx, rz] = resolvePlayerCollision(sx, sz);
      // Spawn points must stand on open cobblestone/streets, never trapped inside a building
      expect(Math.hypot(rx - sx, rz - sz)).toBeLessThan(0.05);
    }
  });

  it("connects all 10 living NPCs to real backend scenarios.yaml codes and valid districts", () => {
    const validScenarios = new Set([
      "beginner",
      "daily_life",
      "shopping",
      "restaurant",
      "travel",
      "university",
      "professional",
      "job_interview",
      "free_conversation",
      "exam_practice",
      "apartment_viewing",
      "buergeramt",
      "hospital_handover",
      "academic_colloquium",
    ]);
    const districtIds = new Set(WORLD_DISTRICTS.map((d) => d.id));

    expect(WORLD_NPCS.length).toBe(10);
    for (const npc of WORLD_NPCS) {
      expect(validScenarios.has(npc.scenarioCode)).toBe(true);
      expect(districtIds.has(npc.districtId)).toBe(true);
      expect(npc.quickPhrases.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("resolves circle-vs-AABB collisions smoothly outside building footprints", () => {
    const cafe = WORLD_BUILDINGS.find((b) => b.id === "cafe-linden")!;
    // Attempt to step right into the centre of the café footprint
    const [rx, rz] = resolvePlayerCollision(cafe.position[0], cafe.position[1], 0.65);
    const insideX = Math.abs(rx - cafe.position[0]) < cafe.size[0] / 2;
    const insideZ = Math.abs(rz - cafe.position[1]) < cafe.size[2] / 2;
    expect(insideX && insideZ).toBe(false);
  });

  it("validates educational mission objectives from real learner German utterances", () => {
    expect(WORLD_MISSIONS.length).toBeGreaterThanOrEqual(8);
    expect(AVATAR_PRESETS.length).toBeGreaterThanOrEqual(4);

    const cafeMission = missionById("mission-cafe-order");
    const results = evaluateMissionObjectives(cafeMission, [
      "Guten Tag! Ich möchte einen Kaffee und ein Croissant.",
      "Die Rechnung, bitte!",
    ]);
    expect(results).toEqual([true, true, true]);
  });
});
