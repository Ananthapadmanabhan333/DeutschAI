import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import { buildTree, Parts, type Built, type Vec3 } from "./geometry";
import { archPalette, type SkyStops } from "./palette";
import { between, pick, seeded } from "./random";

/**
 * The land around a town: a castle hill with trees on its flanks, a ring of distant
 * mountains, a few clouds and an evening sky. Pure and seeded, like the buildings.
 */
export interface HillOptions {
  /** Radius at the foot. */
  radius?: number;
  /** Radius of the flat top, where a castle stands. */
  top?: number;
  height?: number;
  trees?: number;
  seed?: number;
}

export function buildHill({
  radius = 9,
  top = 3.6,
  height = 4.5,
  trees = 14,
  seed = 3,
}: HillOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  const mound = new CylinderGeometry(top, radius, height, 14, 3);
  roughen(mound, height, seed);
  parts.add(mound, archPalette.hill, [0, height / 2, 0]);
  for (let i = 0; i < trees; i++) {
    const angle = random() * Math.PI * 2;
    // 0 at the foot, 1 at the top edge; trees keep to the lower slopes.
    const up = between(random, 0.12, 0.72);
    const r = radius + (top - radius) * up - 0.3;
    parts.include(
      buildTree({
        kind: random() < 0.75 ? "conifer" : "round",
        height: between(random, 1, 1.7),
        foliage: pick(random, archPalette.foliage),
      }),
      [Math.cos(angle) * r, height * up - 0.15, Math.sin(angle) * r],
      random() * Math.PI * 2,
    );
  }
  return parts.finish();
}

/**
 * Moves the inner rings of a mound in and out a little so it reads as land, not a drum.
 * The flat top and the foot stay put. Offsets come from each vertex's position, so the
 * duplicated vertices along the seam move together and no gap opens.
 */
function roughen(geometry: BufferGeometry, height: number, seed: number) {
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (Math.abs(Math.abs(y) - height / 2) < 1e-4) continue;
    const random = seeded(
      (Math.round(x * 100) * 73856093) ^
        (Math.round(y * 100) * 19349663) ^
        (Math.round(z * 100) * 83492791) ^
        seed,
    );
    const scale = 1 + (random() - 0.5) * 0.18;
    position.setXYZ(i, x * scale, y + (random() - 0.5) * 0.35, z * scale);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

export interface RangeOptions {
  count?: number;
  /** Distance of the nearest and farthest peaks from the centre. */
  near?: number;
  far?: number;
  seed?: number;
}

/** A ring of low-poly mountains around the scene, far enough for the fog to soften. */
export function buildRange({
  count = 16,
  near = 36,
  far = 50,
  seed = 11,
}: RangeOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + between(random, -0.15, 0.15);
    const distance = between(random, near, far);
    const tall = between(random, 7, 14);
    parts.add(
      new ConeGeometry(between(random, 8, 15), tall, 5),
      pick(random, archPalette.mountains),
      [Math.cos(angle) * distance, tall / 2 - 0.5, Math.sin(angle) * distance],
      [0, random() * Math.PI, 0],
    );
  }
  return parts.finish();
}

export interface CloudOptions {
  count?: number;
  seed?: number;
}

/** Flattened low-poly puffs high over the town, three or four to a cloud. */
export function buildClouds({ count = 7, seed = 5 }: CloudOptions = {}): Built {
  const random = seeded(seed);
  const parts = new Parts();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + between(random, -0.3, 0.3);
    const distance = between(random, 18, 34);
    const centre: Vec3 = [
      Math.cos(angle) * distance,
      between(random, 11, 16),
      Math.sin(angle) * distance,
    ];
    const colour = pick(random, archPalette.clouds);
    const puffs = 3 + Math.floor(random() * 2);
    for (let p = 0; p < puffs; p++) {
      const puff = new IcosahedronGeometry(between(random, 1.2, 2.2), 0);
      puff.scale(1, 0.45, 0.8);
      parts.add(
        puff,
        colour,
        [
          centre[0] + (p - puffs / 2) * 1.6,
          centre[1] + between(random, -0.3, 0.3),
          centre[2] + between(random, -0.6, 0.6),
        ],
        [0, angle, 0],
      );
    }
  }
  return parts.finish();
}

export interface SkyOptions {
  radius?: number;
  /** Where the sun is, as a direction: the horizon is warmest on that side. */
  sun?: Vec3;
  /** Optional sky colour stops for time-of-day moods; defaults to `archPalette.sky`. */
  colors?: SkyStops;
}

/** A dome coloured by height, from the brand emerald overhead to gold at the horizon. */
export function buildSky({
  radius = 90,
  sun = [10, 7, 14],
  colors: paletteStops,
}: SkyOptions = {}): Built {
  const geometry = new SphereGeometry(radius, 32, 16);
  geometry.deleteAttribute("uv");
  const position = geometry.getAttribute("position");
  const toward = new Vector3(sun[0], 0, sun[2]).normalize();
  const flat = new Vector3();
  const colors = new Float32Array(position.count * 3);
  const colour = new Color();
  const resolved = paletteStops ? makeStops(paletteStops) : stops;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    flat.set(x, 0, z);
    const warmth = flat.lengthSq() > 0 ? Math.max(0, flat.normalize().dot(toward)) ** 2 : 0;
    skyColour(y / radius, warmth, colour, resolved);
    colors.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return { body: geometry, glow: null };
}

function makeStops(s: SkyStops) {
  return {
    zenith: new Color(s.zenith),
    high: new Color(s.high),
    low: new Color(s.low),
    lowWarm: new Color(s.lowWarm),
    horizon: new Color(s.horizon),
    horizonWarm: new Color(s.horizonWarm),
  };
}

const stops = makeStops(archPalette.sky);
const scratch = { low: new Color(), horizon: new Color() };

/** `height` from -1 (straight down) to 1 (overhead); `warmth` 0–1 toward the sun. */
function skyColour(height: number, warmth: number, out: Color, s = stops): Color {
  const horizon = scratch.horizon.lerpColors(s.horizon, s.horizonWarm, warmth);
  const low = scratch.low.lerpColors(s.low, s.lowWarm, warmth * 0.8);
  if (height <= 0) return out.copy(horizon);
  if (height < 0.12) return out.lerpColors(horizon, low, height / 0.12);
  if (height < 0.35) return out.lerpColors(low, s.high, (height - 0.12) / 0.23);
  return out.lerpColors(s.high, s.zenith, Math.min(1, (height - 0.35) / 0.4));
}
