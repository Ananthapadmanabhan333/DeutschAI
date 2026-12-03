import { cefrLevels } from "@deutschai/design-tokens";
import { describe, expect, it } from "vitest";

import type { components } from "@deutschai/api-client";

import { exams, learnerRoutes } from "./routes.ts";

type Schemas = components["schemas"];

describe("learner routes", () => {
  it("covers every route the API accepts, once", () => {
    const apiRoutes: Schemas["Route"][] = [
      "spouse",
      "nursing",
      "opportunity_card",
      "skilled_worker",
      "ausbildung",
      "university",
      "settlement",
      "general",
    ];
    expect(learnerRoutes.map((r) => r.id).sort()).toEqual([...apiRoutes].sort());
  });

  it("uses real CEFR levels, with any lower accepted level below the main one", () => {
    for (const route of learnerRoutes) {
      if (route.level) expect(cefrLevels).toContain(route.level);
      if (route.alsoAccepted && route.level) {
        expect(cefrLevels.indexOf(route.alsoAccepted)).toBeLessThan(
          cefrLevels.indexOf(route.level),
        );
      }
    }
  });

  it("matches the verified requirements in the market research", () => {
    const level = Object.fromEntries(learnerRoutes.map((r) => [r.id, r.level]));
    expect(level).toMatchObject({
      spouse: "A1",
      nursing: "B2",
      ausbildung: "A2",
      settlement: "B1",
    });
  });

  it("stores exam ids in the format the API accepts", () => {
    for (const exam of exams) expect(exam.id).toMatch(/^[a-z0-9_]{2,40}$/);
  });
});
