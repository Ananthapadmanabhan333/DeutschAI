import { describe, expect, it } from "vitest";

import { buildCathedral, buildValley } from "./scenes/landmark-showcase-scene";

const vertices = (geometry: { getAttribute(name: string): { count: number } } | null) =>
  geometry?.getAttribute("position").count ?? 0;

describe("landmark showcase geometry", () => {
  it("builds the Berliner Dom cathedral standing on y = 0 with lit windows inside a tight vertex budget", () => {
    const cathedral = buildCathedral();
    expect(cathedral.body.boundingBox!.min.y).toBeCloseTo(0, 4);
    expect(cathedral.body.boundingBox!.max.y).toBeGreaterThan(7);
    expect(vertices(cathedral.glow)).toBeGreaterThan(0);
    expect(vertices(cathedral.body) + vertices(cathedral.glow)).toBeLessThan(20_000);
    cathedral.body.dispose();
    cathedral.glow?.dispose();
  });

  it("builds the Monschau river valley deterministically with lit Fachwerk houses", () => {
    const a = buildValley(1);
    const b = buildValley(1);
    expect(a.body.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.05);
    expect(vertices(a.glow)).toBeGreaterThan(0);
    expect(vertices(a.body) + vertices(a.glow)).toBeLessThan(35_000);
    expect(Array.from(a.body.getAttribute("position").array)).toEqual(
      Array.from(b.body.getAttribute("position").array),
    );
    a.body.dispose();
    a.glow?.dispose();
    b.body.dispose();
    b.glow?.dispose();
  });
});
