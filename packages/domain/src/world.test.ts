import { describe, expect, it } from "vitest";

import type { CefrLevel } from "@deutschai/design-tokens";

import { buildWorld, districtSummary, OPENS_AT, type WorldCourseInput } from "./world.ts";

/** Animation stages 5 and 9: the learning map's districts, worked out from real progress. Ported from the web tests so the shared rule keeps the same answers. */
function course(id: string, level: CefrLevel, lessons: number): WorldCourseInput {
  return {
    id,
    title: `${level} course`,
    level,
    lessons: Array.from({ length: lessons }, (_, i) => ({
      id: `${id}-${i + 1}`,
      title: `L${i + 1}`,
    })),
  };
}

function done(id: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${id}-${i + 1}`);
}

const courses = [course("a1", "A1", 10), course("a2", "A2", 10), course("b1", "B1", 8)];

const states = (world: ReturnType<typeof buildWorld>) =>
  Object.fromEntries(world.districts.map((d) => [d.level, d.state]));

describe("learning map", () => {
  it("has five districts, A1 to C1, each with its German name and article", () => {
    const world = buildWorld({ courses, completed: new Set(), currentLevel: "A1" });
    expect(world.districts.map((d) => `${d.level} ${d.article} ${d.noun}`)).toEqual([
      "A1 das Dorf",
      "A2 die Kleinstadt",
      "B1 das Kulturviertel",
      "B2 das Geschäftsviertel",
      "C1 die Universität",
    ]);
  });

  it("opens every district up to the learner's current level", () => {
    expect(states(buildWorld({ courses, completed: new Set(), currentLevel: "B1" }))).toEqual({
      A1: "open",
      A2: "open",
      B1: "open",
      B2: "locked",
      C1: "locked",
    });
    // No level yet counts as A1; C2 opens everything.
    expect(states(buildWorld({ courses, completed: new Set(), currentLevel: null })).A2).toBe(
      "locked",
    );
    expect(
      Object.values(states(buildWorld({ courses, completed: new Set(), currentLevel: "C2" }))),
    ).not.toContain("locked");
  });

  it(`opens the next district at ${OPENS_AT * 100}% of the level before it, not before`, () => {
    const seven = buildWorld({ courses, completed: new Set(done("a1", 7)), currentLevel: "A1" });
    expect(states(seven).A2).toBe("locked");
    expect(seven.districts[1]!.opensWhen).toBe(
      "Opens after 1 more lesson in A1 (80% of its 10 lessons), or when your current level is A2.",
    );
    const eight = buildWorld({ courses, completed: new Set(done("a1", 8)), currentLevel: "A1" });
    expect(states(eight).A2).toBe("open");
    expect(eight.districts[1]!.opensWhen).toBeNull();
    // One step at a time: B1 stays locked until A2 is most of the way done too.
    expect(states(eight).B1).toBe("locked");
  });

  it("says how a district opens when the level before it has no courses yet", () => {
    const world = buildWorld({ courses, completed: new Set(), currentLevel: "B1" });
    expect(world.districts[4]!.opensWhen).toBe(
      "Opens once B2 has published courses and you've finished most of them, or when your current level is C1.",
    );
  });

  it("marks a district done when all its lessons are, and focuses the first with work left", () => {
    const world = buildWorld({
      courses,
      completed: new Set([...done("a1", 10), ...done("a2", 3)]),
      currentLevel: "A2",
    });
    expect(states(world).A1).toBe("done");
    expect(world.focus).toBe("A2");
    const a2 = world.districts[1]!;
    expect(a2.done).toBe(3);
    expect(a2.lessons).toBe(10);
    expect(a2.courses[0]!.next).toEqual({ id: "a2-4", title: "L4" });
  });

  it("counts a course still loading as no lessons yet, and finished courses have no next lesson", () => {
    const world = buildWorld({
      courses: [{ id: "x", title: "Loading", level: "A1", lessons: null }, course("a1", "A1", 2)],
      completed: new Set(done("a1", 2)),
      currentLevel: "A1",
    });
    const [loading, finished] = world.districts[0]!.courses;
    expect(loading).toMatchObject({ loading: true, lessons: 0, next: null });
    expect(finished).toMatchObject({ loading: false, done: 2, next: null });
  });

  it("summarises a district in one sentence for screen readers", () => {
    const world = buildWorld({ courses, completed: new Set(done("a1", 4)), currentLevel: "A1" });
    expect(districtSummary(world.districts[0]!)).toBe(
      "A1, das Dorf (village): open, 4 of 10 lessons",
    );
    expect(districtSummary(world.districts[3]!)).toBe(
      "B2, das Geschäftsviertel (business district): locked, no courses yet",
    );
  });
});
