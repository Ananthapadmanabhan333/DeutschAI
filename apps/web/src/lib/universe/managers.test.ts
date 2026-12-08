import { describe, expect, it } from "vitest";

import {
  AcademyManager,
  AssetManager,
  EnvironmentManager,
  InteractionManager,
  LessonManager,
  MissionManager,
  NPCManager,
  ProgressManager,
  SceneManager,
  SpatialNavigationManager,
} from "./managers";

describe("DeutschAI 3D Universe Engine Managers", () => {
  it("defines 6 distinct A1-C2 campus buildings and 7 learning room types", () => {
    expect(AcademyManager.buildings.map((b) => b.level)).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
    expect(Object.keys(AcademyManager.rooms)).toHaveLength(7);
  });

  it("includes 3D Apartment household German vocabulary objects (Tisch, Stuhl, Lampe, Fenster, Tür)", () => {
    const apt = LessonManager.objectsForEnvironment("apartment");
    const lemmas = apt.map((o) => o.lemma);
    expect(lemmas).toEqual(expect.arrayContaining(["Tisch", "Stuhl", "Lampe", "Fenster", "Tür"]));
  });

  it("maps 7 real-world German missions and resolves spatial navigation realms", () => {
    expect(MissionManager.missions).toHaveLength(7);
    expect(SpatialNavigationManager.resolveRealm("/courses")).toBe("academy");
    expect(SpatialNavigationManager.resolveRealm("/grammar")).toBe("grammar-room");
    expect(SpatialNavigationManager.resolveRealm("/vocabulary")).toBe("vocab-apartment");
    expect(SpatialNavigationManager.resolveRealm("/tutor")).toBe("tutor-chamber");
    expect(SpatialNavigationManager.resolveRealm("/progress")).toBe("progress-globe");
    expect(SpatialNavigationManager.resolveRealm("/dashboard")).toBe("home-city");
  });

  it("builds a live 3D Progress Globe snapshot with 6 skill satellites and grammar tree branches", () => {
    const snap = ProgressManager.buildSnapshot({
      currentLevel: "B1",
      targetLevel: "C1",
      vocabTotal: 120,
      vocabDue: 18,
      unresolvedMistakes: 2,
    });
    expect(snap.cefrLevel).toBe("B1");
    expect(snap.satellites).toHaveLength(6);
    expect(snap.grammarTreeBranches).toHaveLength(6);
    expect(SceneManager.budgetFor("high", true).quality).toBe("low");
    expect(EnvironmentManager.palette.charcoal).toBe("#0B0E14");
    expect(AssetManager.materials.electricGlass.color).toBe("#38BDF8");
    expect(NPCManager.residents.length).toBeGreaterThanOrEqual(10);
    expect(InteractionManager.cycleIndex(0, -1, 5)).toBe(4);
  });
});
