import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { archPalette } from "./palette";
import { between, pick, seeded } from "./random";

/**
 * Procedural low-poly German architecture: gabled houses, half-timbering, a church with its
 * spire, a station and trees. Each builder returns at most two merged geometries with vertex
 * colours, so a whole building, or a whole town, is one or two draw calls:
 * - `body`, lit normally (walls, roofs, timber, dark glass);
 * - `glow`, drawn without lighting (lit windows, the clock), so it reads as light at dusk.
 *
 * Units are metres-ish: a storey is 0.7 high. Every building stands on y = 0 with its front
 * facing +z. Builders are pure and seeded: the same options give the same geometry.
 */
export interface Built {
  body: BufferGeometry;
  glow: BufferGeometry | null;
}

export type Vec3 = [number, number, number];
export type Target = "body" | "glow";

/** Collects painted parts and merges them into a lit `body` and an unlit `glow` geometry. */
export class Parts {
  readonly body: BufferGeometry[] = [];
  readonly glow: BufferGeometry[] = [];

  add(
    geometry: BufferGeometry,
    color: string,
    at: Vec3 = [0, 0, 0],
    rotation: Vec3 = [0, 0, 0],
    target: Target = "body",
  ) {
    const part = paint(geometry, color);
    part.applyMatrix4(transform(at, rotation));
    this[target].push(part);
  }

  box(size: Vec3, color: string, at: Vec3, rotation?: Vec3, target?: Target) {
    this.add(new BoxGeometry(...size), color, at, rotation, target);
  }

  /** Adds another builder's output, moved and turned about the vertical axis. */
  include(built: Built, at: Vec3, rotationY = 0) {
    const matrix = transform(at, [0, rotationY, 0]);
    this.body.push(built.body.applyMatrix4(matrix));
    if (built.glow) this.glow.push(built.glow.applyMatrix4(matrix));
  }

  finish(): Built {
    return { body: merge(this.body)!, glow: merge(this.glow) };
  }
}

function transform(at: Vec3, rotation: Vec3): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...rotation)),
    new Vector3(1, 1, 1),
  );
}

/** Flat-shaded, uv-free, one colour per part: every part has the same attributes to merge. */
function paint(geometry: BufferGeometry, color: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.deleteAttribute("uv");
  flat.clearGroups();
  if (!flat.getAttribute("normal")) flat.computeVertexNormals();
  const { r, g, b } = new Color(color);
  const count = flat.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

function merge(parts: BufferGeometry[]): BufferGeometry | null {
  if (parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  if (!merged) throw new Error("Architecture parts could not be merged");
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function triangle(a: Vec3, b: Vec3, c: Vec3): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([...a, ...b, ...c], 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A pitched roof over a `width` × `depth` footprint, ridge along x, eaves at ±z, sitting on
 * walls of height `base`. The two slopes are thin slabs with an overhang; the gable ends
 * are filled in the wall colour.
 */
export function gableRoof(
  parts: Parts,
  {
    width,
    depth,
    base,
    rise,
    roof,
    wall,
  }: {
    width: number;
    depth: number;
    base: number;
    rise: number;
    roof: string;
    wall: string;
  },
) {
  const half = depth / 2;
  const overhang = 0.12;
  const thickness = 0.06;
  const angle = Math.atan2(rise, half);
  const slope = Math.hypot(rise, half) + overhang;
  for (const side of [1, -1]) {
    const centre: Vec3 = [
      0,
      base + rise - Math.sin(angle) * (slope / 2) + Math.cos(angle) * (thickness / 2),
      side * (Math.cos(angle) * (slope / 2) + Math.sin(angle) * (thickness / 2)),
    ];
    parts.box([width + 2 * overhang, thickness, slope], roof, centre, [side * angle, 0, 0]);
  }
  parts.box(
    [width + 2 * overhang, thickness * 1.3, thickness * 1.3],
    roof,
    [0, base + rise + thickness * 0.55, 0],
    [Math.PI / 4, 0, 0],
  );
  const x = width / 2;
  parts.add(triangle([x, base, -half], [x, base + rise, 0], [x, base, half]), wall);
  parts.add(triangle([-x, base, -half], [-x, base, half], [-x, base + rise, 0]), wall);
}

export type Face = "front" | "back" | "right" | "left";

/**
 * Places a box flat on one wall of a `width` × `depth` footprint. `u` runs along the wall
 * (left to right seen from outside), `y` is the height, `size` is [along, up, out], and
 * `tilt` turns the box within the wall (for braces).
 */
export function onWall(
  parts: Parts,
  footprint: { width: number; depth: number },
  face: Face,
  u: number,
  y: number,
  size: Vec3,
  color: string,
  { tilt = 0, target = "body" as Target } = {},
) {
  const out = size[2] / 2;
  const { width, depth } = footprint;
  const placement: Record<Face, { at: Vec3; turn: number }> = {
    front: { at: [u, y, depth / 2 + out], turn: 0 },
    back: { at: [-u, y, -depth / 2 - out], turn: Math.PI },
    right: { at: [width / 2 + out, y, -u], turn: Math.PI / 2 },
    left: { at: [-width / 2 - out, y, u], turn: -Math.PI / 2 },
  };
  const { at, turn } = placement[face];
  parts.box(size, color, at, [0, turn, tilt], target);
}

function wallLength(footprint: { width: number; depth: number }, face: Face): number {
  return face === "front" || face === "back" ? footprint.width : footprint.depth;
}

/** Evenly spaced positions along a wall, `spacing` apart at most. */
export function slots(length: number, spacing: number): number[] {
  const count = Math.max(1, Math.floor(length / spacing));
  const step = length / count;
  return Array.from({ length: count }, (_, i) => -length / 2 + step * (i + 0.5));
}

export interface HouseOptions {
  width?: number;
  depth?: number;
  storeys?: number;
  wall?: string;
  roof?: string;
  /** Fachwerk: dark beams on the upper storeys (on every storey of a one-storey house). */
  timbered?: boolean;
  /** Share of windows lit from inside, 0–1: 0 by day, about 0.5 at dusk. */
  litShare?: number;
  chimney?: boolean;
  seed?: number;
}

const STOREY = 0.7;
const WINDOW: Vec3 = [0.26, 0.34, 0.04];
const BEAM = 0.05;

export function buildHouse({
  width = 1.6,
  depth = 1.4,
  storeys = 2,
  wall = archPalette.walls[0],
  roof = archPalette.roofs[0],
  timbered = false,
  litShare = 0,
  chimney = true,
  seed = 1,
}: HouseOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const footprint = { width, depth };
  const height = storeys * STOREY;
  const rise = depth * 0.6;

  parts.box([width, height, depth], wall, [0, height / 2, 0]);
  parts.box([width + 0.04, 0.14, depth + 0.04], archPalette.stoneDark, [0, 0.07, 0]);
  gableRoof(parts, { width, depth, base: height, rise, roof, wall });

  const window = (face: Face, u: number, y: number) => {
    const lit = random() < litShare;
    onWall(parts, footprint, face, u, y, WINDOW, lit ? archPalette.light : archPalette.glass, {
      target: lit ? "glow" : "body",
    });
  };

  for (const face of ["front", "back", "right", "left"] as const) {
    const along = slots(
      wallLength(footprint, face),
      face === "front" || face === "back" ? 0.55 : 0.7,
    );
    for (let storey = 0; storey < storeys; storey++) {
      const y = storey * STOREY + STOREY * 0.52;
      along.forEach((u, i) => {
        const doorHere = face === "front" && storey === 0 && i === Math.floor(along.length / 2);
        if (doorHere) {
          onWall(parts, footprint, face, u, 0.3, [0.3, 0.46, 0.04], archPalette.door);
        } else {
          window(face, u, y);
        }
      });
    }
    // A small attic window in each gable.
    if (face === "right" || face === "left") window(face, 0, height + rise * 0.35);
  }

  if (timbered) {
    const from = storeys > 1 ? 1 : 0;
    for (const face of ["front", "back", "right", "left"] as const) {
      const length = wallLength(footprint, face);
      const posts = slots(length, face === "front" || face === "back" ? 0.55 : 0.7);
      const step = posts.length > 1 ? posts[1]! - posts[0]! : length;
      for (let storey = from; storey < storeys; storey++) {
        const bottom = storey * STOREY;
        const top = bottom + STOREY;
        for (const y of [bottom + BEAM / 2, top - BEAM / 2]) {
          onWall(parts, footprint, face, 0, y, [length + 0.02, BEAM, 0.03], archPalette.timber);
        }
        // Posts at the corners and between the windows.
        const between = [
          -length / 2 + BEAM / 2,
          ...posts.slice(1).map((u) => u - step / 2),
          length / 2 - BEAM / 2,
        ];
        for (const u of between) {
          onWall(
            parts,
            footprint,
            face,
            u,
            (bottom + top) / 2,
            [BEAM, STOREY, 0.03],
            archPalette.timber,
          );
        }
        // Short braces from each corner, clear of the windows.
        const reach = Math.min(0.13, step / 2 - WINDOW[0] / 2 - BEAM);
        const lift = STOREY * 0.55;
        const brace = Math.hypot(reach, lift);
        const tilt = Math.atan2(lift, reach);
        for (const side of [-1, 1]) {
          const u = side * (length / 2 - reach / 2 - BEAM / 2);
          onWall(
            parts,
            footprint,
            face,
            u,
            bottom + lift / 2 + BEAM / 2,
            [brace, BEAM, 0.03],
            archPalette.timber,
            {
              tilt: side === -1 ? tilt : -tilt,
            },
          );
        }
      }
      if (face === "right" || face === "left") {
        onWall(
          parts,
          footprint,
          face,
          0,
          height + rise * 0.4,
          [BEAM, rise * 0.8, 0.03],
          archPalette.timber,
        );
      }
    }
  }

  if (chimney) {
    const x = (random() < 0.5 ? -1 : 1) * width * 0.25;
    const z = -depth * 0.22;
    const roofAt = height + rise * (1 - Math.abs(z) / (depth / 2));
    parts.box([0.16, 0.5, 0.16], archPalette.stoneDark, [x, roofAt + 0.12, z]);
  }

  return parts.finish();
}

export interface ChurchOptions {
  wall?: string;
  roof?: string;
  spire?: string;
  litShare?: number;
  seed?: number;
}

/** A village church: a nave with tall windows and a west tower with a clock and a spire. */
export function buildChurch({
  wall = archPalette.walls[0],
  roof = archPalette.slate,
  spire = archPalette.spire,
  litShare = 0,
  seed = 1,
}: ChurchOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const nave = { width: 1.5, depth: 2.8 };
  const naveHeight = 1.5;

  parts.box([nave.width, naveHeight, nave.depth], wall, [0, naveHeight / 2, 0]);
  parts.box([nave.width + 0.04, 0.16, nave.depth + 0.04], archPalette.stoneDark, [0, 0.08, 0]);
  // The nave roof runs front to back: build it along x and turn it.
  const naveRoof = new Parts();
  gableRoof(naveRoof, {
    width: nave.depth,
    depth: nave.width,
    base: naveHeight,
    rise: 0.95,
    roof,
    wall,
  });
  parts.include(naveRoof.finish(), [0, 0, 0], Math.PI / 2);
  for (const face of ["right", "left"] as const) {
    for (const u of slots(nave.depth, 0.9)) {
      const lit = random() < litShare;
      onWall(
        parts,
        nave,
        face,
        u,
        0.85,
        [0.24, 0.72, 0.04],
        lit ? archPalette.light : archPalette.glass,
        {
          target: lit ? "glow" : "body",
        },
      );
    }
  }

  const tower = { width: 0.9, depth: 0.9 };
  const towerHeight = 3;
  const towerZ = nave.depth / 2 + tower.depth / 2 - 0.05;
  const towerParts = new Parts();
  towerParts.box([tower.width, towerHeight, tower.depth], wall, [0, towerHeight / 2, 0]);
  towerParts.box(
    [tower.width + 0.06, 0.18, tower.depth + 0.06],
    archPalette.stoneDark,
    [0, 0.09, 0],
  );
  towerParts.box([tower.width + 0.08, 0.08, tower.depth + 0.08], archPalette.stoneDark, [
    0,
    towerHeight,
    0,
  ]);
  for (const face of ["front", "back", "right", "left"] as const) {
    onWall(towerParts, tower, face, 0, towerHeight - 0.42, [0.2, 0.38, 0.04], archPalette.glass);
  }
  onWall(towerParts, tower, "front", 0, 0.38, [0.36, 0.62, 0.04], archPalette.door);
  towerParts.add(
    new CylinderGeometry(0.2, 0.2, 0.04, 16),
    archPalette.light,
    [0, towerHeight - 1.05, tower.depth / 2 + 0.02],
    [Math.PI / 2, 0, 0],
    "glow",
  );
  towerParts.add(
    new ConeGeometry(0.68, 1.9, 4),
    spire,
    [0, towerHeight + 0.95, 0],
    [0, Math.PI / 4, 0],
  );
  towerParts.box(
    [0.05, 0.3, 0.05],
    archPalette.light,
    [0, towerHeight + 2.0, 0],
    [0, 0, 0],
    "glow",
  );
  towerParts.box(
    [0.18, 0.05, 0.05],
    archPalette.light,
    [0, towerHeight + 2.05, 0],
    [0, 0, 0],
    "glow",
  );
  parts.include(towerParts.finish(), [0, 0, towerZ]);

  return parts.finish();
}

export interface StationOptions {
  wall?: string;
  roof?: string;
  litShare?: number;
  seed?: number;
}

/** A small-town Bahnhof: a long hall with a central gabled entrance and a clock. */
export function buildStation({
  wall = archPalette.walls[2],
  roof = archPalette.roofs[1],
  litShare = 0,
  seed = 1,
}: StationOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const hall = { width: 4.2, depth: 1.5 };
  const hallHeight = 1.25;
  parts.box([hall.width, hallHeight, hall.depth], wall, [0, hallHeight / 2, 0]);
  parts.box([hall.width + 0.04, 0.14, hall.depth + 0.04], archPalette.stoneDark, [0, 0.07, 0]);
  gableRoof(parts, {
    width: hall.width,
    depth: hall.depth,
    base: hallHeight,
    rise: 0.45,
    roof,
    wall,
  });
  for (const face of ["front", "back"] as const) {
    slots(hall.width, 0.5).forEach((u) => {
      if (face === "front" && Math.abs(u) < 0.9) return; // the entrance block covers these
      const lit = random() < litShare;
      onWall(
        parts,
        hall,
        face,
        u,
        0.66,
        [0.24, 0.6, 0.04],
        lit ? archPalette.light : archPalette.glass,
        {
          target: lit ? "glow" : "body",
        },
      );
    });
  }

  const entrance = { width: 1.4, depth: 1.8 };
  const entranceHeight = 1.8;
  const block = new Parts();
  block.box([entrance.width, entranceHeight, entrance.depth], wall, [0, entranceHeight / 2, 0]);
  const blockRoof = new Parts();
  gableRoof(blockRoof, {
    width: entrance.depth,
    depth: entrance.width,
    base: entranceHeight,
    rise: 0.7,
    roof,
    wall,
  });
  block.include(blockRoof.finish(), [0, 0, 0], Math.PI / 2);
  onWall(block, entrance, "front", 0, 0.42, [0.5, 0.84, 0.04], archPalette.door);
  for (const u of [-0.45, 0.45]) {
    onWall(block, entrance, "front", u, 0.95, [0.22, 0.6, 0.04], archPalette.glass);
  }
  block.add(
    new CylinderGeometry(0.17, 0.17, 0.04, 16),
    archPalette.light,
    [0, entranceHeight + 0.24, entrance.depth / 2 + 0.03],
    [Math.PI / 2, 0, 0],
    "glow",
  );
  parts.include(block.finish(), [0, 0, 0.12]);

  return parts.finish();
}

export interface CastleOptions {
  wall?: string;
  roof?: string;
  litShare?: number;
  seed?: number;
}

/**
 * A hilltop Burg: a curtain wall with battlements and a gatehouse, round corner towers with
 * pointed roofs, a tall keep and a hall (Palas) whose windows face the courtyard. Front
 * (the gate) faces +z; about 4.2 × 3.2 inside the walls.
 */
export function buildCastle({
  wall = archPalette.stone,
  roof = archPalette.slate,
  litShare = 0,
  seed = 1,
}: CastleOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const width = 4.2;
  const depth = 3.2;
  const height = 0.95;
  const thick = 0.2;
  const lit = () => random() < litShare;

  // Curtain wall, with merlons along the top.
  for (const z of [depth / 2, -depth / 2]) {
    parts.box([width, height, thick], wall, [0, height / 2, z]);
    for (const x of slots(width - 0.6, 0.32)) {
      parts.box([0.14, 0.16, thick + 0.02], wall, [x, height + 0.08, z]);
    }
  }
  for (const x of [width / 2, -width / 2]) {
    parts.box([thick, height, depth], wall, [x, height / 2, 0]);
    for (const z of slots(depth - 0.6, 0.32)) {
      parts.box([thick + 0.02, 0.16, 0.14], wall, [x, height + 0.08, z]);
    }
  }

  // Round towers at the corners, each with a lit slit facing out.
  const towerHeight = 1.7;
  for (const [x, z] of [
    [width / 2, depth / 2],
    [-width / 2, depth / 2],
    [width / 2, -depth / 2],
    [-width / 2, -depth / 2],
  ] as const) {
    parts.add(new CylinderGeometry(0.4, 0.46, towerHeight, 10), wall, [x, towerHeight / 2, z]);
    parts.add(new CylinderGeometry(0.5, 0.5, 0.08, 10), archPalette.stoneDark, [x, towerHeight, z]);
    parts.add(new ConeGeometry(0.52, 1, 10), roof, [x, towerHeight + 0.5, z]);
    const out = Math.atan2(x, z);
    const slit = lit();
    parts.box(
      [0.09, 0.26, 0.04],
      slit ? archPalette.light : archPalette.glass,
      [x + Math.sin(out) * 0.43, towerHeight * 0.68, z + Math.cos(out) * 0.43],
      [0, out, 0],
      slit ? "glow" : "body",
    );
  }

  // The hall along the back wall, windows facing the courtyard (and the town below).
  const hall = { width: 3, depth: 1.1 };
  const hallHeight = 1.6;
  const palas = new Parts();
  palas.box([hall.width, hallHeight, hall.depth], archPalette.walls[1], [0, hallHeight / 2, 0]);
  gableRoof(palas, {
    width: hall.width,
    depth: hall.depth,
    base: hallHeight,
    rise: 0.7,
    roof,
    wall: archPalette.walls[1],
  });
  for (const y of [0.55, 1.15]) {
    for (const u of slots(hall.width, 0.5)) {
      const on = lit();
      onWall(
        palas,
        hall,
        "front",
        u,
        y,
        [0.2, 0.32, 0.04],
        on ? archPalette.light : archPalette.glass,
        { target: on ? "glow" : "body" },
      );
    }
  }
  parts.include(palas.finish(), [0, 0, -depth / 2 + thick / 2 + hall.depth / 2]);

  // The keep: the tallest thing for miles, with a pointed roof and a lit window near the top.
  const keep = { width: 1, depth: 1 };
  const keepHeight = 3.4;
  const bergfried = new Parts();
  bergfried.box([keep.width, keepHeight, keep.depth], wall, [0, keepHeight / 2, 0]);
  bergfried.box([keep.width + 0.1, 0.1, keep.depth + 0.1], archPalette.stoneDark, [
    0,
    keepHeight,
    0,
  ]);
  bergfried.add(
    new ConeGeometry(0.82, 1.5, 4),
    roof,
    [0, keepHeight + 0.75, 0],
    [0, Math.PI / 4, 0],
  );
  bergfried.box([0.03, 0.5, 0.03], archPalette.timber, [0, keepHeight + 1.7, 0]);
  bergfried.box([0.3, 0.18, 0.02], archPalette.roofs[0], [0.16, keepHeight + 1.84, 0]);
  for (const face of ["front", "right", "left", "back"] as const) {
    const on = lit();
    onWall(
      bergfried,
      keep,
      face,
      0,
      keepHeight - 0.5,
      [0.18, 0.3, 0.04],
      on ? archPalette.light : archPalette.glass,
      { target: on ? "glow" : "body" },
    );
    onWall(bergfried, keep, face, 0, keepHeight * 0.45, [0.08, 0.28, 0.04], archPalette.glass);
  }
  parts.include(bergfried.finish(), [1.25, 0, 0.35]);

  // The gatehouse in the front wall.
  const gate = { width: 1, depth: 0.5 };
  const gateHeight = 1.35;
  const gatehouse = new Parts();
  gatehouse.box([gate.width, gateHeight, gate.depth], wall, [0, gateHeight / 2, 0]);
  for (const x of [-0.36, 0, 0.36]) {
    gatehouse.box([0.16, 0.16, gate.depth + 0.02], wall, [x, gateHeight + 0.08, 0]);
  }
  onWall(gatehouse, gate, "front", 0, 0.32, [0.42, 0.64, 0.04], archPalette.door);
  const over = lit();
  onWall(
    gatehouse,
    gate,
    "front",
    0,
    1.02,
    [0.16, 0.2, 0.04],
    over ? archPalette.light : archPalette.glass,
    { target: over ? "glow" : "body" },
  );
  parts.include(gatehouse.finish(), [0, 0, depth / 2]);

  return parts.finish();
}

export interface TreeOptions {
  kind?: "conifer" | "round";
  height?: number;
  foliage?: string;
}

export function buildTree({
  kind = "conifer",
  height = 1.3,
  foliage = archPalette.foliage[1],
}: TreeOptions = {}): Built {
  const parts = new Parts();
  parts.add(new CylinderGeometry(0.05, 0.08, height * 0.4, 5), archPalette.trunk, [
    0,
    height * 0.2,
    0,
  ]);
  if (kind === "conifer") {
    for (let level = 0; level < 3; level++) {
      const radius = height * 0.3 * (1 - level * 0.24);
      const tall = height * 0.42;
      parts.add(new ConeGeometry(radius, tall, 6), foliage, [
        0,
        height * 0.28 + level * height * 0.2 + tall / 2,
        0,
      ]);
    }
  } else {
    parts.add(new IcosahedronGeometry(height * 0.34, 0), foliage, [0, height * 0.66, 0]);
  }
  return parts.finish();
}

export type Placement =
  | { kind: "house"; position: Vec3; rotationY: number; options: HouseOptions }
  | { kind: "church"; position: Vec3; rotationY: number; options: ChurchOptions }
  | { kind: "station"; position: Vec3; rotationY: number; options: StationOptions }
  | { kind: "tree"; position: Vec3; rotationY: number; options: TreeOptions };

export interface TownOptions {
  seed?: number;
  /** Length of the main street. */
  length?: number;
  /** Share of optional props (trees) to place, from the quality level: 0–1. */
  detail?: number;
  /** Share of windows lit, 0–1. */
  litShare?: number;
  /** Share of houses with half-timbering, 0–1. */
  timberedShare?: number;
  /** Close the street with a church. */
  church?: boolean;
}

/**
 * A main street with houses on both sides facing it, a church closing the far end and trees
 * behind the rows. Returns placements, so scenes can also place things one by one.
 */
export function layoutTown({
  seed = 7,
  length = 10,
  detail = 1,
  litShare = 0,
  timberedShare = 0.5,
  church = true,
}: TownOptions = {}): Placement[] {
  const random = seeded(seed);
  const placements: Placement[] = [];
  for (const side of [-1, 1]) {
    let x = -length / 2;
    while (x < length / 2) {
      const width = between(random, 1.2, 1.9);
      const depth = between(random, 1.2, 1.6);
      placements.push({
        kind: "house",
        position: [x + width / 2, 0, side * (1.5 + depth / 2)],
        rotationY: side === 1 ? Math.PI : 0,
        options: {
          width,
          depth,
          storeys: random() < 0.35 ? 3 : 2,
          wall: pick(random, archPalette.walls),
          roof: pick(random, archPalette.roofs),
          timbered: random() < timberedShare,
          litShare,
          seed: Math.floor(random() * 1e6),
        },
      });
      x += width + between(random, 0.12, 0.4);
    }
  }
  if (church) {
    placements.push({
      kind: "church",
      position: [length / 2 + 2.4, 0, 0],
      rotationY: -Math.PI / 2,
      options: { litShare, seed: Math.floor(random() * 1e6) },
    });
  }
  const trees = Math.round(18 * Math.max(0, Math.min(1, detail)));
  for (let i = 0; i < trees; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    placements.push({
      kind: "tree",
      position: [
        between(random, -length / 2 - 1, length / 2 + 1),
        0,
        side * between(random, 4, 6.5),
      ],
      rotationY: random() * Math.PI * 2,
      options: {
        kind: random() < 0.6 ? "conifer" : "round",
        height: between(random, 1, 1.8),
        foliage: pick(random, archPalette.foliage),
      },
    });
  }
  return placements;
}

export function buildPlacement(placement: Placement): Built {
  switch (placement.kind) {
    case "house":
      return buildHouse(placement.options);
    case "church":
      return buildChurch(placement.options);
    case "station":
      return buildStation(placement.options);
    case "tree":
      return buildTree(placement.options);
  }
}

/** Merges many placements into one `body` and one `glow` geometry: two draw calls in all. */
export function buildPlacements(placements: Placement[]): Built {
  const parts = new Parts();
  for (const placement of placements) {
    parts.include(buildPlacement(placement), placement.position, placement.rotationY);
  }
  return parts.finish();
}
