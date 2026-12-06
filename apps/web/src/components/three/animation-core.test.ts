import { motion as tokens } from "@deutschai/design-tokens";
import { describe, expect, it } from "vitest";

import { durations, ease, stagger, transitions, variants } from "@/lib/motion";

import {
  buildChurch,
  buildHouse,
  buildPlacements,
  buildStation,
  buildTree,
  layoutTown,
} from "./architecture/geometry";
import { detectQuality, qualitySettings, resolveQuality } from "./quality";

/** Animation stage 2: the pure parts of the motion system, quality levels and the 3D kit. */
describe("motion presets", () => {
  it("take their durations and curve from the design tokens", () => {
    expect(durations.base).toBe(tokens.base / 1000);
    expect(durations.progress).toBe(tokens.progress / 1000);
    expect(durations.celebrate).toBe(tokens.celebrate / 1000);
    expect(`cubic-bezier(${ease.join(", ")})`).toBe(tokens.easing);
    expect(transitions.slow).toEqual({ duration: tokens.slow / 1000, ease });
  });

  it("name the same states in every variant set", () => {
    for (const name of ["fadeUp", "slide", "pop"] as const) {
      expect(Object.keys(variants[name]).sort()).toEqual(["gone", "hidden", "shown"]);
    }
    expect(Object.keys(variants.flip).sort()).toEqual(["back", "front"]);
  });

  it("stagger children 60 ms apart and stop after eight", () => {
    expect(stagger(2)).toBeCloseTo(0.12);
    expect(stagger(30)).toBeCloseTo(0.48);
  });
});

describe("3D quality", () => {
  it("chooses low for weak or data-saving devices", () => {
    expect(detectQuality({ saveData: true, cores: 16, memoryGb: 8 })).toBe("low");
    expect(detectQuality({ cores: 4, memoryGb: 8 })).toBe("low");
    expect(detectQuality({ cores: 8, memoryGb: 2 })).toBe("low");
  });

  it("chooses high only for capable devices without a touch screen", () => {
    expect(detectQuality({ cores: 12, memoryGb: 8 })).toBe("high");
    expect(detectQuality({ cores: 12 })).toBe("high");
    expect(detectQuality({ cores: 12, memoryGb: 8, touch: true })).toBe("medium");
  });

  it("treats missing hints as an average device", () => {
    expect(detectQuality({})).toBe("medium");
  });

  it("lets the learner's choice win, and off means no 3D", () => {
    expect(resolveQuality("off", { cores: 16 })).toBeNull();
    expect(resolveQuality("low", { cores: 16, memoryGb: 8 })).toBe("low");
    expect(resolveQuality("auto", { cores: 16, memoryGb: 8 })).toBe("high");
  });

  it("only casts shadows and goes above pixel ratio 1.5 at high", () => {
    expect(qualitySettings.low).toMatchObject({ shadows: false, dpr: [1, 1] });
    expect(qualitySettings.medium.shadows).toBe(false);
    expect(qualitySettings.high).toMatchObject({ shadows: true, dpr: [1, 2] });
  });
});

describe("procedural architecture", () => {
  it("builds a house standing on the ground, with a colour for every vertex", () => {
    const { body } = buildHouse();
    const positions = body.getAttribute("position");
    expect(body.getAttribute("color").count).toBe(positions.count);
    expect(body.getAttribute("normal").count).toBe(positions.count);
    expect(body.getAttribute("uv")).toBeUndefined();
    expect(body.boundingBox!.min.y).toBeCloseTo(0, 5);
    // Two storeys of 0.7 plus the roof.
    expect(body.boundingBox!.max.y).toBeGreaterThan(2);
  });

  it("is the same for the same options, so towns don't change between visits", () => {
    const a = buildHouse({ seed: 11, litShare: 0.5, timbered: true });
    const b = buildHouse({ seed: 11, litShare: 0.5, timbered: true });
    expect(Array.from(a.body.getAttribute("position").array)).toEqual(
      Array.from(b.body.getAttribute("position").array),
    );
    expect(a.glow?.getAttribute("position").count).toBe(b.glow?.getAttribute("position").count);
  });

  it("puts lit windows in the unlit glow layer only when asked", () => {
    expect(buildHouse({ litShare: 0 }).glow).toBeNull();
    expect(buildHouse({ litShare: 1 }).glow).not.toBeNull();
  });

  it("adds beams for half-timbering", () => {
    const plain = buildHouse({ timbered: false }).body.getAttribute("position").count;
    const timbered = buildHouse({ timbered: true }).body.getAttribute("position").count;
    expect(timbered).toBeGreaterThan(plain);
  });

  it("gives the church a spire taller than the houses, and the station a clock", () => {
    expect(buildChurch().body.boundingBox!.max.y).toBeGreaterThan(4.5);
    expect(buildChurch().glow).not.toBeNull();
    expect(buildStation().glow).not.toBeNull();
    expect(buildTree({ kind: "round" }).glow).toBeNull();
  });

  it("lays out a street whose houses never overlap", () => {
    const placements = layoutTown({ seed: 3 });
    for (const side of [-1, 1]) {
      const row = placements
        .filter((p) => p.kind === "house" && Math.sign(p.position[2]) === side)
        .map((p) => ({ x: p.position[0], width: (p.options as { width: number }).width }))
        .sort((a, b) => a.x - b.x);
      expect(row.length).toBeGreaterThan(3);
      for (let i = 1; i < row.length; i++) {
        expect(row[i]!.x - row[i]!.width / 2).toBeGreaterThanOrEqual(
          row[i - 1]!.x + row[i - 1]!.width / 2,
        );
      }
    }
  });

  it("places fewer trees at lower detail", () => {
    const trees = (detail: number) =>
      layoutTown({ detail }).filter((placement) => placement.kind === "tree").length;
    expect(trees(0)).toBe(0);
    expect(trees(0.4)).toBeLessThan(trees(1));
  });

  it("merges a whole town into two geometries of modest size", () => {
    const town = buildPlacements(layoutTown({ litShare: 0.4 }));
    expect(town.glow).not.toBeNull();
    // A guard against accidental geometry blow-ups: well under what a phone draws easily.
    expect(town.body.getAttribute("position").count).toBeLessThan(60_000);
  });
});
