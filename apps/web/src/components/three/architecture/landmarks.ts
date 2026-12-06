import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute } from "three";

import { gableRoof, onWall, Parts, slots, type Built, type Vec3 } from "./geometry";
import { archPalette } from "./palette";
import { pick, seeded } from "./random";

/**
 * The learning map's landmarks (animation stage 5), built like the rest of the kit: merged,
 * vertex-coloured, front facing +z, standing on y = 0, seeded. A museum with a portico for
 * the cultural quarter, office towers for the business district, a university hall with a
 * clock tower, a fountain for a square, and the paths between districts.
 */

export interface MuseumOptions {
  wall?: string;
  litShare?: number;
  seed?: number;
}

/** A classical museum: steps, six columns under a pediment, and a hall with tall windows. */
export function buildMuseum({
  wall = archPalette.walls[0],
  litShare = 0,
  seed = 1,
}: MuseumOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const width = 4;
  const depth = 3.4;
  const podium = 0.45;
  const column = 1.5;
  const beam = 0.22;
  const top = podium + column + beam;

  // Three steps, each a little smaller.
  [
    [width + 0.7, 0.15, depth + 0.7],
    [width + 0.45, 0.15, depth + 0.45],
    [width + 0.2, 0.15, depth + 0.2],
  ].forEach((size, i) => {
    parts.box(size as Vec3, archPalette.stone, [0, 0.075 + i * 0.15, 0]);
  });

  // The hall behind the portico.
  const hall = { width, depth: 2.4 };
  const hallParts = new Parts();
  hallParts.box([hall.width, column + beam, hall.depth], wall, [0, (column + beam) / 2, 0]);
  onWall(hallParts, hall, "front", 0, 0.55, [0.6, 1.1, 0.04], archPalette.door);
  for (const face of ["right", "left"] as const) {
    slots(hall.depth, 0.75).forEach((u) => {
      const lit = random() < litShare;
      onWall(
        hallParts,
        hall,
        face,
        u,
        0.95,
        [0.3, 0.9, 0.04],
        lit ? archPalette.light : archPalette.glass,
        {
          target: lit ? "glow" : "body",
        },
      );
    });
  }
  parts.include(hallParts.finish(), [0, podium, -0.5]);

  // The portico: columns with a base and capital, and the beam across them.
  slots(width - 0.4, 0.62).forEach((x) => {
    parts.add(new CylinderGeometry(0.11, 0.13, column, 10), wall, [x, podium + column / 2, 1.35]);
    parts.box([0.32, 0.08, 0.32], archPalette.stone, [x, podium + 0.04, 1.35]);
    parts.box([0.32, 0.08, 0.32], archPalette.stone, [x, podium + column - 0.04, 1.35]);
  });
  parts.box([width, beam, depth], archPalette.stone, [0, podium + column + beam / 2, 0]);

  // A shallow roof whose front gable is the pediment.
  const roof = new Parts();
  gableRoof(roof, {
    width: depth,
    depth: width,
    base: 0,
    rise: 0.62,
    roof: archPalette.roofs[3],
    wall: archPalette.stone,
  });
  parts.include(roof.finish(), [0, top, 0], Math.PI / 2);
  return parts.finish();
}

export interface OfficeOptions {
  floors?: number;
  width?: number;
  depth?: number;
  litShare?: number;
  seed?: number;
}

const officeWalls = ["#C9CFC9", "#B6C1BC", "#D8D2C4", "#A9B8B1"] as const;

/** An office tower: a pale block with a band of glass on every floor and plant on the roof. */
export function buildOffice({
  floors = 6,
  width = 1.8,
  depth = 1.6,
  litShare = 0,
  seed = 1,
}: OfficeOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const storey = 0.5;
  const height = floors * storey + 0.2;
  const wall = pick(random, officeWalls);
  const footprint = { width, depth };
  parts.box([width, height, depth], wall, [0, height / 2, 0]);
  parts.box([width + 0.06, 0.32, depth + 0.06], archPalette.stoneDark, [0, 0.16, 0]);
  for (let floor = 1; floor < floors; floor++) {
    const y = floor * storey + 0.24;
    for (const face of ["front", "back", "right", "left"] as const) {
      const length = face === "front" || face === "back" ? width : depth;
      const lit = random() < litShare;
      onWall(
        parts,
        footprint,
        face,
        0,
        y,
        [length - 0.2, 0.26, 0.03],
        lit ? archPalette.light : archPalette.glass,
        {
          target: lit ? "glow" : "body",
        },
      );
    }
  }
  onWall(parts, footprint, "front", 0, 0.16, [width * 0.5, 0.3, 0.03], archPalette.glass);
  parts.box([width * 0.4, 0.22, depth * 0.4], archPalette.stoneDark, [
    width * 0.15,
    height + 0.11,
    -depth * 0.1,
  ]);
  return parts.finish();
}

export interface UniversityOptions {
  wall?: string;
  roof?: string;
  litShare?: number;
  seed?: number;
}

/** A university: a long main hall, two wings and a clock tower over the entrance. */
export function buildUniversity({
  wall = archPalette.walls[1],
  roof = archPalette.roofs[1],
  litShare = 0,
  seed = 1,
}: UniversityOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();

  const windows = (target: Parts, footprint: { width: number; depth: number }, rows: number[]) => {
    for (const face of ["front", "back"] as const) {
      slots(footprint.width, 0.48).forEach((u) => {
        if (face === "front" && Math.abs(u) < 0.6 && target === parts) return;
        rows.forEach((y) => {
          const lit = random() < litShare;
          onWall(
            target,
            footprint,
            face,
            u,
            y,
            [0.22, 0.42, 0.04],
            lit ? archPalette.light : archPalette.glass,
            {
              target: lit ? "glow" : "body",
            },
          );
        });
      });
    }
  };

  const hall = { width: 5, depth: 1.9 };
  const hallHeight = 1.5;
  parts.box([hall.width, hallHeight, hall.depth], wall, [0, hallHeight / 2, 0]);
  parts.box([hall.width + 0.04, 0.16, hall.depth + 0.04], archPalette.stoneDark, [0, 0.08, 0]);
  gableRoof(parts, {
    width: hall.width,
    depth: hall.depth,
    base: hallHeight,
    rise: 0.55,
    roof,
    wall,
  });
  windows(parts, hall, [0.5, 1.08]);

  for (const side of [-1, 1]) {
    const wing = new Parts();
    const footprint = { width: 2, depth: 1.6 };
    const wingHeight = 1.2;
    wing.box([footprint.width, wingHeight, footprint.depth], wall, [0, wingHeight / 2, 0]);
    gableRoof(wing, {
      width: footprint.width,
      depth: footprint.depth,
      base: wingHeight,
      rise: 0.48,
      roof,
      wall,
    });
    windows(wing, footprint, [0.45, 0.9]);
    parts.include(wing.finish(), [side * 3.2, 0, 0.75], side * (Math.PI / 2));
  }

  // The clock tower over the entrance, with a pointed roof and a lit clock.
  const tower = { width: 1, depth: 1 };
  const towerHeight = 3.3;
  const towerParts = new Parts();
  towerParts.box([tower.width, towerHeight, tower.depth], wall, [0, towerHeight / 2, 0]);
  towerParts.box([tower.width + 0.08, 0.1, tower.depth + 0.08], archPalette.stone, [
    0,
    towerHeight - 0.05,
    0,
  ]);
  towerParts.add(
    new ConeGeometry(0.78, 1.2, 4),
    archPalette.spire,
    [0, towerHeight + 0.6, 0],
    [0, Math.PI / 4, 0],
  );
  onWall(towerParts, tower, "front", 0, 0.42, [0.5, 0.84, 0.04], archPalette.door);
  onWall(towerParts, tower, "front", 0, 1.35, [0.24, 0.52, 0.04], archPalette.glass);
  towerParts.add(
    new CylinderGeometry(0.26, 0.26, 0.04, 16),
    archPalette.light,
    [0, towerHeight - 0.52, tower.depth / 2 + 0.03],
    [Math.PI / 2, 0, 0],
    "glow",
  );
  parts.include(towerParts.finish(), [0, 0, hall.depth / 2 + 0.2]);

  // Steps up to the door.
  parts.box([1.4, 0.12, 0.5], archPalette.stone, [0, 0.06, hall.depth / 2 + 0.95]);
  return parts.finish();
}

/** A round fountain for a town square. */
export function buildFountain(): Built {
  const parts = new Parts();
  parts.add(new CylinderGeometry(0.75, 0.8, 0.28, 16), archPalette.stone, [0, 0.14, 0]);
  parts.add(new CylinderGeometry(0.62, 0.62, 0.04, 16), "#7FA9A2", [0, 0.27, 0]);
  parts.add(new CylinderGeometry(0.1, 0.14, 0.7, 8), archPalette.stone, [0, 0.5, 0]);
  parts.add(new CylinderGeometry(0.28, 0.12, 0.12, 12), archPalette.stone, [0, 0.86, 0]);
  return parts.finish();
}

/** Flat paths along `points` (y ignored), with round joins so corners don't gap. */
export function buildPaths(points: Vec3[], width = 1.4): Built {
  const parts = new Parts();
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, , az] = points[i]!;
    const [bx, , bz] = points[i + 1]!;
    const length = Math.hypot(bx - ax, bz - az);
    const angle = Math.atan2(bx - ax, bz - az);
    parts.add(
      new BoxGeometry(width, 0.04, length),
      archPalette.road,
      [(ax + bx) / 2, 0.02, (az + bz) / 2],
      [0, angle, 0],
    );
  }
  for (const [x, , z] of points) {
    parts.add(new CylinderGeometry(width / 2, width / 2, 0.04, 12), archPalette.road, [x, 0.02, z]);
  }
  return parts.finish();
}

/**
 * A district not yet open: its colours drawn most of the way to the haze and its windows
 * dark, so it reads as somewhere ahead. Changes `built` in place and returns it.
 */
export function fade(built: Built, amount = 0.7): Built {
  const haze = new Color(archPalette.haze);
  const color = new Color();
  const colors = built.body.getAttribute("color");
  for (let i = 0; i < colors.count; i++) {
    color.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i)).lerp(haze, amount);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
  if (built.glow) {
    // Dark windows: the glow becomes part of the body, in glass colour.
    const glass = new Color(archPalette.glass).lerp(haze, amount);
    const glow = built.glow;
    const count = glow.getAttribute("position").count;
    const painted = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) painted.set([glass.r, glass.g, glass.b], i * 3);
    glow.setAttribute("color", new Float32BufferAttribute(painted, 3));
    const merged = new Parts();
    merged.body.push(built.body, glow);
    return merged.finish();
  }
  return built;
}
