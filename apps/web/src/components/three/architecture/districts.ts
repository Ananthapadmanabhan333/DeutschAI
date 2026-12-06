import type { CefrLevel } from "@/lib/api/queries";

import {
  buildHouse,
  buildPlacements,
  buildStation,
  buildTree,
  layoutTown,
  Parts,
  type Built,
  type Vec3,
} from "./geometry";
import {
  buildFountain,
  buildMuseum,
  buildOffice,
  buildPaths,
  buildUniversity,
  fade,
} from "./landmarks";
import { archPalette } from "./palette";
import { between, pick, seeded } from "./random";

/**
 * Where each district of the learning map stands, and what it is built from (animation
 * stage 5). A1's village is nearest; the path climbs past the small town, the cultural
 * quarter and the business district to the university on its hill.
 */
export type MapLevel = Exclude<CefrLevel, "C2">;

export interface DistrictSite {
  /** The district's centre on the ground (C1: the hilltop's centre, at the hill's height). */
  centre: Vec3;
  rotationY: number;
  /** Where its label floats, above its tallest building. */
  label: Vec3;
}

export const HILL_SITE: Vec3 = [6, 0, -27];
export const HILL_HEIGHT = 2.6;

export const districtSites: Record<MapLevel, DistrictSite> = {
  A1: { centre: [-15, 0, 9], rotationY: 0.25, label: [-15, 4.6, 9] },
  A2: { centre: [-3, 0, 0], rotationY: -0.15, label: [-3, 4, 0] },
  B1: { centre: [10, 0, -5], rotationY: -0.5, label: [10, 4.4, -5] },
  B2: { centre: [20, 0, -16], rotationY: -0.9, label: [20, 5.9, -16] },
  C1: {
    centre: [HILL_SITE[0], HILL_HEIGHT, HILL_SITE[2]],
    rotationY: 0.35,
    label: [HILL_SITE[0], HILL_HEIGHT + 5, HILL_SITE[2]],
  },
};

/** The path from district to district, through the squares between them. */
export const pathPoints: Vec3[] = [
  [-21, 0, 13],
  [-15, 0, 12.4],
  [-9, 0, 5],
  [-3, 0, 2.6],
  [3, 0, -1],
  [10, 0, -1.6],
  [15.5, 0, -9],
  [20, 0, -12],
  [14, 0, -20],
  [8.5, 0, -21.5],
];

export interface DistrictBuildOptions {
  level: MapLevel;
  /** Share of optional props (trees) from the quality level, 0–1. */
  detail?: number;
  litShare?: number;
  /** Not open yet: faded into the haze, windows dark. */
  locked?: boolean;
}

function trees(parts: Parts, seed: number, count: number, radius: [number, number], clear = 0) {
  const random = seeded(seed);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = between(random, radius[0], radius[1]);
    const at: Vec3 = [Math.cos(angle) * distance, 0, Math.sin(angle) * distance];
    if (Math.abs(at[2]) < clear) continue; // keep the street in front clear
    parts.include(
      buildTree({
        kind: random() < 0.6 ? "conifer" : "round",
        height: between(random, 1, 1.7),
        foliage: pick(random, archPalette.foliage),
      }),
      at,
      random() * Math.PI,
    );
  }
}

/** One district, merged into a lit body and its lit windows, centred on its own origin. */
export function buildDistrict({
  level,
  detail = 1,
  litShare = 0.35,
  locked = false,
}: DistrictBuildOptions): Built {
  const parts = new Parts();
  const treeCount = Math.round(12 * Math.max(0, Math.min(1, detail)));
  switch (level) {
    case "A1": {
      // A village street of half-timbered houses closed by its church.
      parts.include(
        buildPlacements(
          layoutTown({
            seed: 3,
            length: 6,
            detail: 0,
            litShare,
            timberedShare: 0.85,
            church: true,
          }),
        ),
        [-1.2, 0, 0],
      );
      trees(parts, 31, treeCount, [5, 7.5]);
      break;
    }
    case "A2": {
      // A longer main street with the station behind it.
      parts.include(
        buildPlacements(
          layoutTown({
            seed: 11,
            length: 8,
            detail: 0,
            litShare,
            timberedShare: 0.3,
            church: false,
          }),
        ),
        [0, 0, 0],
      );
      parts.include(buildStation({ litShare, seed: 5 }), [0, 0, -4.6]);
      trees(parts, 32, treeCount, [6, 8]);
      break;
    }
    case "B1": {
      // A square with the museum on one side, townhouses round it and a fountain.
      parts.include(buildMuseum({ litShare, seed: 9 }), [0, 0, -1.6]);
      const houses: [Vec3, number][] = [
        [[-3.7, 0, -1.2], Math.PI / 2],
        [[3.7, 0, -1.2], -Math.PI / 2],
        [[-1.6, 0, 3.6], Math.PI],
        [[1.6, 0, 3.6], Math.PI],
      ];
      const random = seeded(41);
      houses.forEach(([at, turn]) => {
        parts.include(
          buildHouse({
            width: between(random, 1.5, 1.9),
            depth: 1.5,
            storeys: 3,
            wall: pick(random, archPalette.walls),
            roof: pick(random, archPalette.roofs),
            timbered: false,
            litShare,
            seed: Math.floor(random() * 1e6),
          }),
          at,
          turn,
        );
      });
      parts.include(buildFountain(), [0, 0, 1.4]);
      trees(parts, 33, treeCount, [5.5, 7.5]);
      break;
    }
    case "B2": {
      // Office towers of different heights, with two older houses kept in front.
      const towers: [Vec3, number, number][] = [
        [[-2, 0, -1], 7, 1],
        [[1.2, 0, -2.2], 10, 2],
        [[3.6, 0, 0.4], 5, 3],
        [[-4.2, 0, 1.6], 4, 4],
      ];
      towers.forEach(([at, floors, seed]) =>
        parts.include(buildOffice({ floors, litShare, seed }), at),
      );
      parts.include(buildHouse({ storeys: 3, timbered: true, litShare, seed: 77 }), [-0.6, 0, 2.6]);
      parts.include(
        buildHouse({ storeys: 2, timbered: false, wall: archPalette.walls[3], litShare, seed: 78 }),
        [1.4, 0, 2.8],
      );
      trees(parts, 34, Math.round(treeCount / 2), [6, 7.5]);
      break;
    }
    case "C1": {
      // The university on its hilltop, trees round the edge.
      parts.include(buildUniversity({ litShare, seed: 13 }), [0, 0, -0.4]);
      trees(parts, 35, treeCount, [3.6, 4.6], 1.2);
      break;
    }
  }
  const built = parts.finish();
  return locked ? fade(built) : built;
}

/** The paths, as one draw call. */
export function buildMapPaths(): Built {
  return buildPaths(pathPoints);
}
