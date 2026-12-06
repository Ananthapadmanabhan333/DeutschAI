import type { DistrictState, WorldLevel } from "@deutschai/domain";

/**
 * Where the five districts sit on the flat map (animation stage 9), in a 400 × 300 box: the
 * same path as the web's flat map, A1 bottom left to C1 on the hill at the top.
 */
export const MAP_SIZE = { width: 400, height: 300 } as const;

export const stops: Record<WorldLevel, readonly [number, number]> = {
  A1: [60, 250],
  A2: [150, 190],
  B1: [250, 205],
  B2: [330, 130],
  C1: [235, 70],
};

/** The SVG path through the stops in order. */
export function mapPath(levels: readonly WorldLevel[]): string {
  return levels
    .map((level, i) => {
      const [x, y] = stops[level];
      return `${i === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

/** The length of the path from the first stop to each stop, in map units. */
export function distancesAlong(levels: readonly WorldLevel[]): number[] {
  let total = 0;
  return levels.map((level, i) => {
    if (i > 0) {
      const [x0, y0] = stops[levels[i - 1]!];
      const [x1, y1] = stops[level];
      total += Math.hypot(x1 - x0, y1 - y0);
    }
    return total;
  });
}

/**
 * How far along the path the learner has reached: from A1 up to the furthest district that
 * isn't locked. Zero when only A1 is open.
 */
export function reachedLength(districts: readonly { level: WorldLevel; state: DistrictState }[]) {
  const along = distancesAlong(districts.map((d) => d.level));
  let reached = 0;
  districts.forEach((d, i) => {
    if (d.state !== "locked") reached = along[i]!;
  });
  return reached;
}
