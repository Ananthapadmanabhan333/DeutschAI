import { Box3, Color } from "three";
import { describe, expect, it } from "vitest";

import { buildCastle, buildHouse, buildPlacements, layoutTown } from "./architecture/geometry";
import { buildClouds, buildHill, buildRange, buildSky } from "./architecture/landscape";
import { archPalette } from "./architecture/palette";
import {
  cameraPath,
  fieldOfView,
  scrollProgress,
  townOptions,
  wordLabels,
} from "./scenes/landing-scene";

/** Animation stage 3: the landing hero's castle, landscape, camera path and word labels. */
const vertices = (geometry: { getAttribute(name: string): { count: number } } | null) =>
  geometry?.getAttribute("position").count ?? 0;

describe("castle and landscape", () => {
  it("builds a castle standing on the ground whose keep rises above any house", () => {
    const castle = buildCastle({ litShare: 0.5 });
    castle.body.computeBoundingBox();
    const box = castle.body.boundingBox as Box3;
    expect(box.min.y).toBeCloseTo(0, 5);
    const house = buildHouse({ storeys: 3 });
    expect(box.max.y).toBeGreaterThan(house.body.boundingBox!.max.y + 1);
    expect(castle.body.getAttribute("color").count).toBe(vertices(castle.body));
    expect(vertices(castle.body)).toBeLessThan(8000);
  });

  it("lights castle windows only when asked, and builds the same castle every time", () => {
    expect(buildCastle({ litShare: 0 }).glow).toBeNull();
    expect(vertices(buildCastle({ litShare: 1 }).glow)).toBeGreaterThan(0);
    const a = buildCastle({ litShare: 0.5, seed: 4 });
    const b = buildCastle({ litShare: 0.5, seed: 4 });
    expect(Array.from(a.body.getAttribute("position").array)).toEqual(
      Array.from(b.body.getAttribute("position").array),
    );
  });

  it("gives the hill a flat top at its height for the castle to stand on", () => {
    const height = 4.5;
    const hill = buildHill({ height, top: 3.6, trees: 0 });
    const position = hill.body.getAttribute("position");
    let top = -Infinity;
    let widestTop = 0;
    for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getY(i) - height) < 1e-4) {
        widestTop = Math.max(widestTop, Math.hypot(position.getX(i), position.getZ(i)));
      }
    }
    expect(top).toBeCloseTo(height, 4);
    expect(widestTop).toBeCloseTo(3.6, 2);
    expect(hill.body.boundingBox!.min.y).toBeGreaterThanOrEqual(-1e-4);
  });

  it("plants trees on the hill only as many as asked", () => {
    const bare = vertices(buildHill({ trees: 0 }).body);
    expect(vertices(buildHill({ trees: 4 }).body)).toBeGreaterThan(bare);
    expect(vertices(buildHill({ trees: 8 }).body)).toBeGreaterThan(
      vertices(buildHill({ trees: 4 }).body),
    );
  });

  it("keeps the mountains far out and the clouds overhead", () => {
    const range = buildRange({ near: 36, far: 50 }).body;
    range.computeBoundingSphere();
    expect(range.boundingSphere!.radius).toBeGreaterThan(36);
    const clouds = buildClouds({ count: 6 }).body;
    expect(clouds.boundingBox!.min.y).toBeGreaterThan(9);
  });

  it("colours the sky emerald overhead and warmest at the horizon towards the sun", () => {
    const sky = buildSky({ radius: 90, sun: [1, 0, 0] }).body;
    const position = sky.getAttribute("position");
    const color = sky.getAttribute("color");
    const at = (test: (x: number, y: number, z: number) => boolean) => {
      for (let i = 0; i < position.count; i++) {
        if (test(position.getX(i), position.getY(i), position.getZ(i))) {
          return new Color(color.getX(i), color.getY(i), color.getZ(i));
        }
      }
      throw new Error("no such vertex");
    };
    const zenith = at((_, y) => y > 89.9);
    expect(zenith.getHexString()).toBe(new Color(archPalette.sky.zenith).getHexString());
    const towardSun = at((x, y) => Math.abs(y) < 0.5 && x > 89);
    const awayFromSun = at((x, y) => Math.abs(y) < 0.5 && x < -89);
    expect(towardSun.getHexString()).toBe(new Color(archPalette.sky.horizonWarm).getHexString());
    expect(awayFromSun.getHexString()).toBe(new Color(archPalette.sky.horizon).getHexString());
  });

  it("keeps the whole hero scene under 70,000 vertices at the highest detail", () => {
    const parts = [
      buildPlacements(layoutTown(townOptions("high"))),
      buildCastle({ litShare: 0.5 }),
      buildHill({ trees: 16 }),
      buildRange({ count: 16 }),
      buildClouds({ count: 8 }),
      buildSky(),
    ];
    const total = parts.reduce((sum, part) => sum + vertices(part.body) + vertices(part.glow), 0);
    expect(total).toBeLessThan(70_000);
  });
});

describe("landing camera", () => {
  it("starts at the top of the page and ends once the hero has scrolled past", () => {
    // A hero 600 high, 100 below the top of the page.
    expect(scrollProgress({ top: 100, height: 600 }, 900, 0)).toBe(0);
    expect(scrollProgress({ top: -250, height: 600 }, 900, 350)).toBeCloseTo(0.5);
    expect(scrollProgress({ top: -600, height: 600 }, 900, 700)).toBe(1);
    expect(scrollProgress({ top: -900, height: 600 }, 900, 1000)).toBe(1);
  });

  it("starts counting a hero further down the page as it enters the window", () => {
    // On a phone the picture sits below the text: 1200 down, window 800 high.
    expect(scrollProgress({ top: 1200, height: 400 }, 800, 0)).toBe(0);
    expect(scrollProgress({ top: 800, height: 400 }, 800, 400)).toBe(0);
    expect(scrollProgress({ top: 200, height: 400 }, 800, 1000)).toBeCloseTo(0.5);
  });

  it("rises and turns towards the castle along its path", () => {
    expect(cameraPath.end.position[1]).toBeGreaterThan(cameraPath.start.position[1]);
    expect(cameraPath.end.target[0]).toBeGreaterThan(cameraPath.start.target[0]);
  });

  it("widens the view on tall panels, within limits", () => {
    expect(fieldOfView(1.6)).toBeCloseTo(38, 0);
    expect(fieldOfView(5 / 6)).toBeGreaterThan(fieldOfView(16 / 10));
    expect(fieldOfView(0.3)).toBe(58);
    expect(fieldOfView(3)).toBe(38);
  });
});

describe("word labels", () => {
  it("name the castle, church and street with their articles", () => {
    const labels = wordLabels("medium");
    const words = labels.map((label) => `${label.article} ${label.noun}`);
    expect(words).toEqual(
      expect.arrayContaining(["die Burg", "die Kirche", "die Straße", "das Fachwerkhaus"]),
    );
    for (const label of labels) expect(["der", "die", "das"]).toContain(label.article);
  });

  it("puts das Fachwerkhaus over a half-timbered house on the far side of the street", () => {
    const placements = layoutTown(townOptions("high"));
    const label = wordLabels("high").find((item) => item.noun === "Fachwerkhaus")!;
    const house = placements.find(
      (placement) =>
        placement.kind === "house" &&
        placement.position[0] === label.at[0] &&
        placement.position[2] === label.at[2],
    );
    expect(house?.kind === "house" && house.options.timbered).toBe(true);
    expect(label.at[2]).toBeLessThan(0);
  });
});
