import { Color } from "three";
import { describe, expect, it } from "vitest";

import {
  buildDistrict,
  buildMapPaths,
  districtSites,
  type MapLevel,
} from "./architecture/districts";
import { buildHouse } from "./architecture/geometry";
import { buildMuseum, buildOffice, buildUniversity, fade } from "./architecture/landmarks";
import { buildHill } from "./architecture/landscape";
import { archPalette } from "./architecture/palette";
import { mapFieldOfView, viewpoint } from "./scenes/world-scene";

/** Animation stage 5: the learning map's landmarks, districts and camera. */
const levels: MapLevel[] = ["A1", "A2", "B1", "B2", "C1"];
const vertices = (geometry: { getAttribute(name: string): { count: number } } | null) =>
  geometry?.getAttribute("position").count ?? 0;

describe("landmarks", () => {
  it("stand on the ground, and office towers grow with their floors", () => {
    for (const built of [buildMuseum(), buildOffice(), buildUniversity()]) {
      expect(built.body.boundingBox!.min.y).toBeCloseTo(0, 4);
    }
    expect(buildOffice({ floors: 10 }).body.boundingBox!.max.y).toBeGreaterThan(
      buildOffice({ floors: 4 }).body.boundingBox!.max.y + 2,
    );
  });

  it("raise the university's clock tower above its hall, and light it", () => {
    const university = buildUniversity({ litShare: 0 });
    expect(university.body.boundingBox!.max.y).toBeGreaterThan(4);
    expect(vertices(university.glow)).toBeGreaterThan(0); // the clock is always lit
  });

  it("build the same museum every time from a seed", () => {
    const a = buildMuseum({ litShare: 0.5, seed: 3 });
    const b = buildMuseum({ litShare: 0.5, seed: 3 });
    expect(Array.from(a.body.getAttribute("position").array)).toEqual(
      Array.from(b.body.getAttribute("position").array),
    );
  });
});

describe("districts", () => {
  it("each build on the ground, with lit windows, within a vertex budget", () => {
    for (const level of levels) {
      const district = buildDistrict({ level, detail: 1 });
      expect(district.body.boundingBox!.min.y).toBeGreaterThan(-0.01);
      expect(vertices(district.glow)).toBeGreaterThan(0);
      expect(vertices(district.body) + vertices(district.glow)).toBeLessThan(30_000);
    }
  });

  it("fade a locked district towards the haze, with its windows dark", () => {
    const open = buildDistrict({ level: "B1" });
    const locked = buildDistrict({ level: "B1", locked: true });
    expect(locked.glow).toBeNull();
    expect(vertices(locked.body)).toBe(vertices(open.body) + vertices(open.glow));
    const haze = new Color(archPalette.haze);
    const distance = (built: typeof open) => {
      const c = built.body.getAttribute("color");
      let sum = 0;
      for (let i = 0; i < c.count; i++) {
        sum +=
          Math.abs(c.getX(i) - haze.r) +
          Math.abs(c.getY(i) - haze.g) +
          Math.abs(c.getZ(i) - haze.b);
      }
      return sum / c.count;
    };
    expect(distance(locked)).toBeLessThan(distance(open) * 0.5);
  });

  it("fades in place only what it is given", () => {
    const house = buildHouse({ litShare: 0 });
    expect(fade(house)).toBe(house);
  });

  it("keep the whole map under 150,000 vertices at the highest detail", () => {
    const total =
      levels.reduce((sum, level) => {
        const d = buildDistrict({ level, detail: 1 });
        return sum + vertices(d.body) + vertices(d.glow);
      }, 0) +
      vertices(buildMapPaths().body) +
      vertices(buildHill({ trees: 12, top: 5.6, radius: 10 }).body);
    expect(total).toBeLessThan(150_000);
  });

  it("stand apart from each other", () => {
    for (const a of levels) {
      for (const b of levels) {
        if (a === b) continue;
        const [ax, , az] = districtSites[a].centre;
        const [bx, , bz] = districtSites[b].centre;
        expect(Math.hypot(ax - bx, az - bz)).toBeGreaterThan(11);
      }
    }
  });
});

describe("map camera", () => {
  it("looks down at each district from open ground, never from over a neighbour", () => {
    for (const level of levels) {
      const { position, target } = viewpoint(level);
      expect(position[1]).toBeGreaterThan(target[1] + 5);
      for (const other of levels) {
        if (other === level) continue;
        const [x, , z] = districtSites[other].centre;
        expect(Math.hypot(position[0] - x, position[2] - z)).toBeGreaterThan(7);
      }
    }
  });

  it("starts high enough to see the whole map", () => {
    const { position } = viewpoint("all");
    expect(position[1]).toBeGreaterThan(30);
  });

  it("widens the view on tall panels, within limits", () => {
    expect(mapFieldOfView(4 / 3)).toBeLessThan(mapFieldOfView(3 / 4));
    expect(mapFieldOfView(0.3)).toBe(64);
    expect(mapFieldOfView(3)).toBe(40);
  });
});
