import {
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  TorusGeometry,
  type BufferGeometry,
} from "three";

import type { RoomId } from "@/lib/vocab-rooms";

import {
  buildChurch,
  buildHouse,
  buildTree,
  gableRoof,
  onWall,
  Parts,
  slots,
  type Built,
  type Vec3,
} from "./geometry";
import { archPalette } from "./palette";
import { BAR_TOP, COUNTER_TOP, roomLayouts, TABLE_TOP } from "./room-layout";

/**
 * The vocabulary rooms' objects and the rooms around them (animation stage 7), built like the
 * rest of the kit: merged, vertex-coloured, flat-shaded, no textures or downloaded models.
 * Every object stands on y = 0 (or hangs from its wall) with its front facing +z; the layout
 * in `room-layout.ts` moves it into place. Each object is its own geometry so it can be
 * picked and lit up; each room shell is one.
 */

export const roomPalette = {
  white: "#F2F1EC",
  appliance: "#E6E8E3",
  steel: "#9EA7A3",
  dark: "#33403B",
  wood: "#B88A5E",
  woodDark: "#7F5A3D",
  cupboard: "#8FAE9A",
  floorA: "#E4D9C6",
  floorB: "#D5C7AE",
  plank: ["#A7774F", "#9C6E48", "#B07F55"],
  wall: "#F1E6D3",
  wallGreen: "#3E6655",
  tile: "#F6F2E8",
  /** Daylight through a window: drawn unlit, so it reads as bright outside. */
  daylight: "#E9F1EC",
  cloth: "#FBF8F1",
  bread: "#B27B3E",
  crust: "#8E5A2B",
  apple: "#C0392B",
  banana: "#E8C547",
  tomato: "#D9472B",
  leaf: "#4E8A4B",
  egg: "#F1E3C8",
  milkBlue: "#3B6EA5",
  bottle: "#3F7D5A",
  coffee: "#4A2E1E",
  tea: "#B5562F",
  cream: "#F3E4C4",
  cherry: "#B3202A",
  orange: "#E88B2E",
  water: "#BFD9E2",
  fish: "#C9CFCF",
  meat: "#7A3B25",
  rice: "#F7F3E7",
  carrot: "#E3812B",
  pea: "#6FA34B",
  red: "#C8102E",
  yellow: "#F2C230",
  bin: "#59656A",
  menu: "#2F5A4B",
  flag: ["#1D1D1B", "#C8102E", "#F2C230"],
  awning: ["#C46A3F", "#F2E8D5"],
  rail: "#6D6A63",
  sleeper: "#5B4636",
};

const P = roomPalette;

function cylinder(top: number, bottom: number, height: number, segments = 12): CylinderGeometry {
  return new CylinderGeometry(top, bottom, height, segments);
}

function ball(radius: number, scale: Vec3 = [1, 1, 1], detail = 1): BufferGeometry {
  return new IcosahedronGeometry(radius, detail).scale(...scale);
}

/** A plate on the table, for the dishes that come on one. */
function plate(parts: Parts, radius = 0.13) {
  parts.add(cylinder(radius, radius * 0.8, 0.016, 16), P.white, [0, 0.008, 0]);
}

function chair(parts: Parts, at: Vec3, turn: number, wood: string = P.wood) {
  const seat = new Parts();
  seat.box([0.42, 0.04, 0.42], wood, [0, 0.45, 0]);
  for (const x of [-0.18, 0.18])
    for (const z of [-0.18, 0.18]) seat.box([0.04, 0.45, 0.04], P.woodDark, [x, 0.225, z]);
  seat.box([0.42, 0.42, 0.04], wood, [0, 0.68, -0.19]);
  parts.include(seat.finish(), at, turn);
}

function pendant(parts: Parts, shade: string) {
  // Hangs from the ceiling line (1.05 above its spot) down to the shade.
  parts.add(cylinder(0.008, 0.008, 0.75, 4), P.dark, [0, 0.67, 0]);
  parts.add(cylinder(0.05, 0.22, 0.2, 16), shade, [0, 0.2, 0]);
  parts.add(ball(0.06, [1, 1, 1], 0), archPalette.light, [0, 0.12, 0], undefined, "glow");
}

function window(parts: Parts, at: Vec3, size: [number, number], turn = 0) {
  const frame = new Parts();
  const [w, h] = size;
  frame.box([w, h, 0.04], P.daylight, [0, 0, 0], undefined, "glow");
  frame.box([w + 0.1, 0.06, 0.08], P.white, [0, -h / 2 - 0.03, 0.02]);
  frame.box([w + 0.1, 0.06, 0.06], P.white, [0, h / 2 + 0.03, 0.02]);
  for (const x of [-w / 2 - 0.03, 0, w / 2 + 0.03])
    frame.box([0.06, h, 0.06], P.white, [x, 0, 0.02]);
  frame.box([w, 0.04, 0.05], P.white, [0, 0, 0.02]);
  parts.include(frame.finish(), at, turn);
}

// --- the kitchen ---------------------------------------------------------------------------

function fridge(): Built {
  const parts = new Parts();
  parts.box([0.7, 1.8, 0.65], P.appliance, [0, 0.9, 0]);
  parts.box([0.7, 0.015, 0.02], P.steel, [0, 1.22, 0.33]);
  parts.box([0.03, 0.4, 0.04], P.steel, [0.28, 1.45, 0.345]);
  parts.box([0.03, 0.5, 0.04], P.steel, [0.28, 0.9, 0.345]);
  return parts.finish();
}

function stove(): Built {
  const parts = new Parts();
  parts.box([0.6, 0.88, 0.6], P.appliance, [0, 0.44, 0]);
  parts.box([0.6, 0.03, 0.6], P.dark, [0, 0.895, 0]);
  for (const x of [-0.14, 0.14])
    for (const z of [-0.13, 0.13])
      parts.add(cylinder(0.09, 0.09, 0.012, 16), "#1E2522", [x, 0.915, z]);
  parts.box([0.44, 0.28, 0.02], P.dark, [0, 0.45, 0.305]);
  parts.box([0.4, 0.03, 0.04], P.steel, [0, 0.66, 0.32]);
  for (const x of [-0.2, -0.07, 0.07, 0.2])
    parts.add(cylinder(0.022, 0.022, 0.03, 10), P.dark, [x, 0.8, 0.31], [Math.PI / 2, 0, 0]);
  return parts.finish();
}

function cupboard(): Built {
  const parts = new Parts();
  parts.box([1.4, 0.7, 0.35], P.cupboard, [0, 0.35, 0]);
  for (const x of [-0.35, 0, 0.35]) parts.box([0.012, 0.66, 0.01], "#6F8C79", [x, 0.35, 0.18]);
  for (const x of [-0.42, -0.28, 0.28, 0.42])
    parts.box([0.02, 0.1, 0.03], P.steel, [x, 0.12, 0.19]);
  return parts.finish();
}

function shelf(): Built {
  const parts = new Parts();
  for (const y of [0.015, 0.42, 0.835]) parts.box([1.0, 0.03, 0.25], P.wood, [0, y, 0]);
  for (const x of [-0.485, 0.485]) parts.box([0.03, 0.85, 0.25], P.woodDark, [x, 0.425, 0]);
  const jars = [P.tomato, P.cream, P.leaf, P.bread, P.milkBlue];
  jars.forEach((color, i) => {
    const x = -0.36 + i * 0.18;
    parts.add(cylinder(0.05, 0.05, 0.16, 10), P.water, [x, 0.11, 0]);
    parts.add(cylinder(0.052, 0.052, 0.03, 10), color, [x, 0.205, 0]);
  });
  for (let i = 0; i < 4; i++)
    parts.box([0.2, 0.26, 0.17], [P.menu, P.tea, P.wood, P.cupboard][i]!, [
      -0.3 + i * 0.2,
      0.56,
      0,
    ]);
  return parts.finish();
}

function washer(): Built {
  const parts = new Parts();
  parts.box([0.6, 0.85, 0.6], P.appliance, [0, 0.425, 0]);
  parts.box([0.6, 0.1, 0.02], P.steel, [0, 0.77, 0.305]);
  parts.add(cylinder(0.2, 0.2, 0.03, 20), P.steel, [0, 0.4, 0.31], [Math.PI / 2, 0, 0]);
  parts.add(cylinder(0.15, 0.15, 0.03, 20), "#5D7A86", [0, 0.4, 0.32], [Math.PI / 2, 0, 0]);
  return parts.finish();
}

function clock(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.18, 0.18, 0.04, 24), P.dark, [0, 0.18, 0.02], [Math.PI / 2, 0, 0]);
  parts.add(cylinder(0.155, 0.155, 0.02, 24), P.white, [0, 0.18, 0.04], [Math.PI / 2, 0, 0]);
  parts.box([0.016, 0.11, 0.01], P.dark, [0, 0.23, 0.055]);
  parts.box([0.08, 0.016, 0.01], P.dark, [0.035, 0.18, 0.055]);
  return parts.finish();
}

function table(width: number, depth: number, cloth = false): Built {
  const parts = new Parts();
  parts.box([width, 0.05, depth], P.wood, [0, TABLE_TOP - 0.025, 0]);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      parts.box([0.05, TABLE_TOP - 0.05, 0.05], P.woodDark, [
        x * (width / 2 - 0.08),
        (TABLE_TOP - 0.05) / 2,
        z * (depth / 2 - 0.08),
      ]);
  if (cloth) {
    parts.box([width + 0.06, 0.012, depth + 0.06], P.cloth, [0, TABLE_TOP + 0.001, 0]);
    for (const side of [-1, 1])
      parts.box([width + 0.06, 0.16, 0.012], P.cloth, [
        0,
        TABLE_TOP - 0.08,
        side * (depth / 2 + 0.03),
      ]);
  }
  return parts.finish();
}

function chairs(offset: number, along: "x" | "z", wood?: string): Built {
  const parts = new Parts();
  if (along === "z") {
    chair(parts, [0, 0, -offset], 0, wood);
    chair(parts, [0, 0, offset], Math.PI, wood);
  } else {
    chair(parts, [-offset, 0, 0], Math.PI / 2, wood);
    chair(parts, [offset, 0, 0], -Math.PI / 2, wood);
  }
  return parts.finish();
}

function lamp(shade: string): Built {
  const parts = new Parts();
  pendant(parts, shade);
  return parts.finish();
}

function bread(): Built {
  const parts = new Parts();
  parts.box([0.3, 0.012, 0.2], P.wood, [0, 0.006, 0]);
  parts.add(ball(0.1, [1.4, 0.65, 0.8]), P.bread, [0, 0.075, 0]);
  for (const x of [-0.06, 0, 0.06])
    parts.box([0.015, 0.01, 0.1], P.crust, [x, 0.14, 0], [0, 0.5, 0]);
  return parts.finish();
}

function milk(): Built {
  const parts = new Parts();
  parts.box([0.09, 0.2, 0.09], P.white, [0, 0.1, 0]);
  parts.box([0.092, 0.06, 0.092], P.milkBlue, [0, 0.1, 0]);
  parts.box([0.09, 0.03, 0.065], P.white, [0, 0.21, 0], [Math.PI / 4, 0, 0]);
  return parts.finish();
}

function bottle(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.04, 0.04, 0.2, 12), P.bottle, [0, 0.1, 0]);
  parts.add(cylinder(0.016, 0.04, 0.05, 12), P.bottle, [0, 0.225, 0]);
  parts.add(cylinder(0.016, 0.016, 0.06, 8), P.bottle, [0, 0.28, 0]);
  parts.add(cylinder(0.018, 0.018, 0.02, 8), P.red, [0, 0.315, 0]);
  return parts.finish();
}

function apple(): Built {
  const parts = new Parts();
  parts.add(ball(0.045, [1, 0.9, 1]), P.apple, [0, 0.042, 0]);
  parts.add(cylinder(0.004, 0.004, 0.025, 4), P.crust, [0, 0.092, 0]);
  parts.box([0.03, 0.004, 0.014], P.leaf, [0.016, 0.095, 0], [0, 0, 0.4]);
  return parts.finish();
}

function banana(): Built {
  const parts = new Parts();
  for (const [z, turn] of [
    [-0.02, 0.1],
    [0.02, -0.12],
  ] as const) {
    parts.add(
      new TorusGeometry(0.11, 0.018, 6, 10, Math.PI * 0.55),
      P.banana,
      [0, 0.12, z],
      [0, turn, Math.PI * 1.22],
    );
  }
  return parts.finish();
}

function tomato(): Built {
  const parts = new Parts();
  parts.add(ball(0.042, [1, 0.8, 1]), P.tomato, [0, 0.034, 0]);
  parts.add(new ConeGeometry(0.025, 0.012, 5), P.leaf, [0, 0.07, 0]);
  return parts.finish();
}

function eggs(): Built {
  const parts = new Parts();
  for (const x of [-0.045, 0.045]) {
    parts.add(cylinder(0.03, 0.022, 0.035, 10), P.white, [x, 0.0175, 0]);
    parts.add(ball(0.026, [1, 1.3, 1]), P.egg, [x, 0.055, 0]);
  }
  return parts.finish();
}

function kitchenShell(): Built {
  const parts = new Parts();
  const [x0, x1] = roomLayouts.kitchen.x;
  const [z0, z1] = roomLayouts.kitchen.z;
  const height = 2.6;
  // A tiled floor in two tones.
  for (let x = x0; x < x1; x += 1)
    for (let z = z0; z < z1; z += 1)
      parts.box([1, 0.1, 1], (Math.round(x - x0) + Math.round(z - z0)) % 2 ? P.floorB : P.floorA, [
        x + 0.5,
        -0.05,
        z + 0.5,
      ]);
  parts.box([x1 - x0, height, 0.1], P.wall, [(x0 + x1) / 2, height / 2, z0 - 0.05]);
  parts.box([0.1, height, z1 - z0 + 0.1], P.wall, [x0 - 0.05, height / 2, (z0 + z1) / 2 - 0.05]);
  // Counter along the back wall, from the fridge to the washing machine.
  const from = -2.15;
  const to = 1.45;
  const depth = 0.6;
  const z = z0 + depth / 2;
  parts.box([to - from, COUNTER_TOP - 0.04, depth], P.cupboard, [
    (from + to) / 2,
    (COUNTER_TOP - 0.04) / 2,
    z,
  ]);
  parts.box([to - from + 0.02, 0.04, depth + 0.03], P.woodDark, [
    (from + to) / 2,
    COUNTER_TOP - 0.02,
    z + 0.015,
  ]);
  for (const u of slots(to - from, 0.6)) {
    parts.box([0.012, COUNTER_TOP - 0.12, 0.01], "#6F8C79", [
      from + (to - from) / 2 + u - 0.3,
      0.42,
      z0 + depth + 0.005,
    ]);
    parts.box([0.1, 0.02, 0.03], P.steel, [
      from + (to - from) / 2 + u,
      COUNTER_TOP - 0.13,
      z0 + depth + 0.015,
    ]);
  }
  // Sink and tap, under the window light.
  parts.box([0.5, 0.012, 0.38], P.steel, [1.0, COUNTER_TOP + 0.002, z]);
  parts.add(cylinder(0.015, 0.015, 0.25, 8), P.steel, [1.0, COUNTER_TOP + 0.125, z0 + 0.08]);
  parts.box([0.03, 0.03, 0.16], P.steel, [1.0, COUNTER_TOP + 0.24, z0 + 0.15]);
  // Tiles behind the counter, a window, and a skirting line.
  parts.box([to - from, 0.5, 0.02], P.tile, [(from + to) / 2, COUNTER_TOP + 0.25, z0 + 0.01]);
  window(parts, [2.15, 1.65, z0 + 0.01], [1.0, 0.85]);
  window(parts, [x0 + 0.01, 1.55, 2.0 - 0.3], [0.9, 0.85], Math.PI / 2);
  parts.box([x1 - x0, 0.08, 0.02], P.woodDark, [(x0 + x1) / 2, 0.04, z0 + 0.01]);
  return parts.finish();
}

// --- the restaurant ------------------------------------------------------------------------

function fish(): Built {
  const parts = new Parts();
  plate(parts);
  parts.add(ball(0.05, [1.7, 0.45, 0.7]), P.fish, [-0.01, 0.034, 0]);
  parts.add(new ConeGeometry(0.035, 0.05, 4), P.fish, [0.095, 0.034, 0], [0, 0, Math.PI / 2]);
  parts.box([0.03, 0.006, 0.02], P.cherry, [-0.05, 0.05, 0.02]);
  parts.box([0.04, 0.012, 0.03], "#F0D35A", [0.03, 0.022, 0.07]);
  return parts.finish();
}

function meat(): Built {
  const parts = new Parts();
  plate(parts);
  parts.add(cylinder(0.065, 0.07, 0.03, 10).scale(1.3, 1, 1), P.meat, [0, 0.031, 0]);
  parts.add(ball(0.02, [1, 1, 1], 0), P.leaf, [0.07, 0.03, 0.06]);
  parts.add(ball(0.018, [1, 1, 1], 0), P.carrot, [0.04, 0.03, 0.08]);
  return parts.finish();
}

function rice(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.1, 0.055, 0.06, 16), P.white, [0, 0.03, 0]);
  parts.add(ball(0.08, [1, 0.45, 1]), P.rice, [0, 0.06, 0]);
  return parts.finish();
}

function vegetables(): Built {
  const parts = new Parts();
  plate(parts);
  for (const [x, z] of [
    [-0.05, -0.03],
    [0.02, -0.06],
  ])
    parts.add(new ConeGeometry(0.014, 0.08, 6), P.carrot, [x!, 0.024, z!], [Math.PI / 2, 0, 0.6]);
  for (const [x, z] of [
    [0.05, 0.03],
    [0.07, 0.0],
    [0.04, 0.06],
  ])
    parts.add(ball(0.011, [1, 1, 1], 0), P.pea, [x!, 0.026, z!]);
  parts.add(ball(0.03, [1, 0.8, 1], 0), P.leaf, [-0.04, 0.04, 0.05]);
  parts.add(ball(0.025, [1, 0.7, 1], 0), P.tomato, [0.0, 0.032, 0.02]);
  return parts.finish();
}

function water(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.055, 0.06, 0.18, 14), P.water, [0, 0.09, 0]);
  parts.add(cylinder(0.025, 0.05, 0.05, 14), P.water, [0, 0.205, 0]);
  parts.add(cylinder(0.026, 0.026, 0.03, 10), P.water, [0, 0.245, 0]);
  parts.add(cylinder(0.052, 0.057, 0.1, 14), "#9CC4D2", [0, 0.05, 0]);
  return parts.finish();
}

function plates(): Built {
  const parts = new Parts();
  for (let i = 0; i < 5; i++)
    parts.add(cylinder(0.13, 0.1, 0.018, 16), P.white, [0, 0.009 + i * 0.02, 0]);
  return parts.finish();
}

function glasses(): Built {
  const parts = new Parts();
  for (const x of [-0.045, 0.045]) {
    parts.add(cylinder(0.03, 0.03, 0.006, 12), P.water, [x, 0.003, 0]);
    parts.add(cylinder(0.005, 0.005, 0.06, 6), P.water, [x, 0.036, 0]);
    parts.add(cylinder(0.035, 0.022, 0.07, 12), P.water, [x, 0.1, 0]);
  }
  return parts.finish();
}

function coffee(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.07, 0.06, 0.01, 16), P.white, [0, 0.005, 0]);
  parts.add(cylinder(0.04, 0.032, 0.06, 14), P.white, [0, 0.04, 0]);
  parts.add(cylinder(0.036, 0.036, 0.004, 14), P.coffee, [0, 0.068, 0]);
  parts.add(new TorusGeometry(0.018, 0.006, 6, 10), P.white, [0.045, 0.042, 0]);
  return parts.finish();
}

function tea(): Built {
  const parts = new Parts();
  parts.add(ball(0.075, [1, 0.8, 1]), P.tea, [0, 0.065, 0]);
  parts.add(cylinder(0.04, 0.05, 0.02, 12), P.tea, [0, 0.125, 0]);
  parts.add(ball(0.012, [1, 1, 1], 0), P.tea, [0, 0.145, 0]);
  parts.add(cylinder(0.01, 0.016, 0.09, 8), P.tea, [0.09, 0.09, 0], [0, 0, -0.9]);
  parts.add(new TorusGeometry(0.035, 0.008, 6, 10), P.tea, [-0.08, 0.07, 0]);
  return parts.finish();
}

function cake(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.025, 0.04, 0.06, 10), P.white, [0, 0.03, 0]);
  parts.add(cylinder(0.15, 0.15, 0.012, 20), P.white, [0, 0.066, 0]);
  parts.add(cylinder(0.12, 0.12, 0.05, 20), P.bread, [0, 0.097, 0]);
  parts.add(cylinder(0.12, 0.12, 0.012, 20), P.cherry, [0, 0.128, 0]);
  parts.add(cylinder(0.122, 0.122, 0.04, 20), P.cream, [0, 0.154, 0]);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    parts.add(ball(0.014, [1, 1, 1], 0), P.cherry, [
      Math.cos(angle) * 0.08,
      0.18,
      Math.sin(angle) * 0.08,
    ]);
  }
  return parts.finish();
}

function juice(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.036, 0.032, 0.12, 12), P.water, [0, 0.06, 0]);
  parts.add(cylinder(0.033, 0.03, 0.1, 12), P.orange, [0, 0.052, 0]);
  parts.add(cylinder(0.004, 0.004, 0.14, 4), P.red, [0.012, 0.11, 0], [0, 0, -0.25]);
  return parts.finish();
}

function menu(): Built {
  const parts = new Parts();
  for (const side of [-1, 1])
    parts.box([0.16, 0.24, 0.008], P.menu, [0, 0.115, side * 0.035], [side * 0.3, 0, 0]);
  parts.box([0.1, 0.012, 0.004], archPalette.light, [0, 0.17, 0.075], [0.3, 0, 0]);
  return parts.finish();
}

function restaurantShell(): Built {
  const parts = new Parts();
  const [x0, x1] = roomLayouts.restaurant.x;
  const [z0, z1] = roomLayouts.restaurant.z;
  const height = 2.7;
  // Floorboards running front to back.
  const boards = Math.round((x1 - x0) / 0.35);
  for (let i = 0; i < boards; i++) {
    const width = (x1 - x0) / boards;
    parts.box([width, 0.1, z1 - z0], P.plank[i % 3]!, [
      x0 + width * (i + 0.5),
      -0.05,
      (z0 + z1) / 2,
    ]);
  }
  // Walls: green above wooden panelling.
  parts.box([x1 - x0, height, 0.1], P.wallGreen, [(x0 + x1) / 2, height / 2, z0 - 0.05]);
  parts.box([0.1, height, z1 - z0 + 0.1], P.wallGreen, [
    x0 - 0.05,
    height / 2,
    (z0 + z1) / 2 - 0.05,
  ]);
  parts.box([x1 - x0, 0.9, 0.03], P.woodDark, [(x0 + x1) / 2, 0.45, z0 + 0.015]);
  parts.box([0.03, 0.9, z1 - z0], P.woodDark, [x0 + 0.015, 0.45, (z0 + z1) / 2]);
  window(parts, [x0 + 0.01, 1.6, -0.5], [1.0, 1.0], Math.PI / 2);
  window(parts, [x0 + 0.01, 1.6, 1.6], [1.0, 1.0], Math.PI / 2);
  window(parts, [2.4, 1.6, z0 + 0.01], [1.2, 1.0]);
  // The bar along the back wall, and shelves of bottles behind it.
  const from = x0 + 0.2;
  const to = 0.75;
  const depth = 0.7;
  const z = z0 + 0.25 + depth / 2;
  parts.box([to - from, BAR_TOP - 0.05, depth], P.woodDark, [
    (from + to) / 2,
    (BAR_TOP - 0.05) / 2,
    z,
  ]);
  parts.box([to - from + 0.06, 0.05, depth + 0.08], P.wood, [(from + to) / 2, BAR_TOP - 0.025, z]);
  for (const y of [1.45, 1.85]) {
    parts.box([to - from, 0.03, 0.18], P.wood, [(from + to) / 2, y, z0 + 0.09]);
    for (let x = from + 0.1; x < to - 0.05; x += 0.16) {
      const color = [P.bottle, P.tea, P.water, P.menu][Math.round((x - from) / 0.16) % 4]!;
      parts.add(cylinder(0.03, 0.03, 0.2, 8), color, [x, y + 0.115, z0 + 0.09]);
    }
  }
  // A plant in the corner.
  parts.add(cylinder(0.16, 0.12, 0.32, 10), P.tea, [x1 - 0.5, 0.16, z0 + 0.4]);
  parts.add(ball(0.32, [1, 1.3, 1], 0), P.leaf, [x1 - 0.5, 0.65, z0 + 0.4]);
  return parts.finish();
}

// --- the city ------------------------------------------------------------------------------

function windowsAll(
  parts: Parts,
  footprint: { width: number; depth: number },
  storeys: number,
  from = 0,
) {
  for (const face of ["front", "back", "right", "left"] as const) {
    const length = face === "front" || face === "back" ? footprint.width : footprint.depth;
    for (const u of slots(length, 0.55))
      for (let s = from; s < storeys; s++)
        onWall(parts, footprint, face, u, s * 0.7 + 0.38, [0.26, 0.34, 0.04], archPalette.glass);
  }
}

function hospital(): Built {
  const parts = new Parts();
  const footprint = { width: 3.2, depth: 1.6 };
  parts.box([3.2, 2.1, 1.6], P.white, [0, 1.05, 0]);
  parts.box([3.3, 0.1, 1.7], archPalette.stoneDark, [0, 2.15, 0]);
  windowsAll(parts, footprint, 3, 1);
  onWall(parts, footprint, "front", 0, 0.3, [0.7, 0.55, 0.04], archPalette.glass);
  parts.box([1.1, 0.06, 0.6], P.steel, [0, 0.66, 1.1]);
  onWall(parts, footprint, "front", -0.9, 0.35, [0.26, 0.34, 0.04], archPalette.glass);
  onWall(parts, footprint, "front", 0.9, 0.35, [0.26, 0.34, 0.04], archPalette.glass);
  // A red cross on a white board over the entrance.
  parts.box([0.5, 0.5, 0.06], P.white, [0, 1.75, 0.85]);
  parts.box([0.36, 0.11, 0.03], P.red, [0, 1.75, 0.895]);
  parts.box([0.11, 0.36, 0.03], P.red, [0, 1.75, 0.895]);
  return parts.finish();
}

function office(): Built {
  const parts = new Parts();
  const footprint = { width: 2.8, depth: 1.6 };
  const wall = archPalette.walls[1];
  parts.box([2.8, 1.4, 1.6], wall, [0, 0.7, 0]);
  parts.box([2.86, 0.16, 1.66], archPalette.stoneDark, [0, 0.08, 0]);
  gableRoof(parts, { width: 2.8, depth: 1.6, base: 1.4, rise: 0.8, roof: archPalette.slate, wall });
  windowsAll(parts, footprint, 2);
  onWall(parts, footprint, "front", 0, 0.34, [0.42, 0.56, 0.06], archPalette.door);
  parts.box([1.0, 0.1, 0.4], archPalette.stone, [0, 0.05, 1.0]);
  // A flagpole with the German flag.
  parts.add(cylinder(0.02, 0.02, 2.4, 6), P.steel, [1.2, 1.2, 1.05]);
  P.flag.forEach((color, i) => parts.box([0.5, 0.1, 0.02], color, [1.47, 2.25 - i * 0.1, 1.05]));
  return parts.finish();
}

function pharmacy(): Built {
  const parts = new Parts();
  parts.include(
    buildHouse({
      width: 1.6,
      depth: 1.4,
      storeys: 2,
      wall: archPalette.walls[4],
      chimney: false,
      seed: 4,
    }),
    [0, 0, 0],
  );
  // The red sign every German pharmacy hangs out.
  parts.box([0.05, 0.05, 0.3], P.dark, [0.5, 1.15, 0.85]);
  parts.box([0.06, 0.34, 0.3], P.red, [0.5, 0.97, 0.95]);
  parts.box([0.07, 0.2, 0.05], P.white, [0.5, 0.97, 0.95]);
  return parts.finish();
}

function surgery(): Built {
  const parts = new Parts();
  parts.include(
    buildHouse({
      width: 1.6,
      depth: 1.4,
      storeys: 2,
      wall: archPalette.walls[5],
      timbered: true,
      chimney: false,
      seed: 6,
    }),
    [0, 0, 0],
  );
  // A brass plate beside the door.
  parts.box([0.16, 0.12, 0.02], archPalette.light, [0.32, 0.36, 0.72]);
  return parts.finish();
}

function cafe(): Built {
  const parts = new Parts();
  parts.include(
    buildHouse({
      width: 1.8,
      depth: 1.4,
      storeys: 2,
      wall: archPalette.walls[2],
      timbered: true,
      seed: 8,
    }),
    [0, 0, 0],
  );
  // A striped awning over the front.
  for (let i = 0; i < 8; i++)
    parts.box(
      [0.225, 0.03, 0.5],
      P.awning[i % 2]!,
      [-0.7875 + i * 0.225, 0.78, 0.92],
      [0.35, 0, 0],
    );
  for (const x of [-0.45, 0.45]) {
    parts.add(cylinder(0.16, 0.16, 0.02, 12), P.white, [x, 0.42, 1.45]);
    parts.add(cylinder(0.015, 0.015, 0.42, 6), P.dark, [x, 0.21, 1.45]);
    for (const side of [-1, 1])
      parts.add(cylinder(0.08, 0.08, 0.26, 8), P.wood, [x + side * 0.26, 0.13, 1.45]);
  }
  return parts.finish();
}

function market(): Built {
  const parts = new Parts();
  const produce = [P.apple, P.banana, P.tomato, P.leaf, P.carrot, P.pea];
  for (const [x, turn] of [
    [-0.75, 0.12],
    [0.75, -0.12],
  ] as const) {
    const stall = new Parts();
    stall.box([1.1, 0.7, 0.55], P.wood, [0, 0.35, 0]);
    for (const sx of [-0.52, 0.52])
      for (const sz of [-0.25, 0.25]) stall.box([0.04, 1.15, 0.04], P.woodDark, [sx, 0.575, sz]);
    for (let i = 0; i < 6; i++)
      stall.box([0.2, 0.03, 0.75], P.awning[i % 2]!, [-0.5 + i * 0.2, 1.2, 0.05], [0.2, 0, 0]);
    produce.forEach((color, i) =>
      stall.add(ball(0.06, [1, 0.7, 1], 0), color, [
        -0.42 + (i % 3) * 0.42 + (i > 2 ? 0.1 : 0),
        0.74,
        i > 2 ? 0.1 : -0.1,
      ]),
    );
    parts.include(stall.finish(), [x, 0, 0], turn);
  }
  return parts.finish();
}

function platform(): Built {
  const parts = new Parts();
  parts.box([3.4, 0.3, 1.0], archPalette.stone, [0, 0.15, 0]);
  parts.box([3.4, 0.02, 0.08], P.white, [0, 0.31, 0.44]);
  // Track along the open side.
  for (let x = -1.65; x <= 1.65; x += 0.3) parts.box([0.1, 0.05, 0.8], P.sleeper, [x, 0.025, 1.0]);
  for (const z of [0.75, 1.25]) parts.box([3.5, 0.06, 0.05], P.rail, [0, 0.08, z]);
  // A canopy on two posts, a bench and a station sign.
  for (const x of [-1.0, 1.0]) parts.add(cylinder(0.04, 0.04, 1.0, 8), P.dark, [x, 0.8, -0.2]);
  parts.box([2.8, 0.06, 0.9], archPalette.slate, [0, 1.32, -0.05], [-0.08, 0, 0]);
  parts.box([0.8, 0.05, 0.26], P.wood, [0.2, 0.55, -0.3]);
  for (const x of [-0.12, 0.52]) parts.box([0.04, 0.25, 0.22], P.dark, [x, 0.42, -0.3]);
  parts.box([0.7, 0.18, 0.03], P.milkBlue, [-0.4, 1.05, -0.2]);
  parts.box([0.6, 0.05, 0.035], P.white, [-0.4, 1.05, -0.2]);
  return parts.finish();
}

function streetClock(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.05, 0.07, 1.4, 8), P.dark, [0, 0.7, 0]);
  parts.add(cylinder(0.2, 0.2, 0.08, 20), P.dark, [0, 1.55, 0], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    parts.add(
      cylinder(0.17, 0.17, 0.01, 20),
      P.white,
      [0, 1.55, side * 0.045],
      [Math.PI / 2, 0, 0],
    );
    parts.box([0.015, 0.11, 0.01], P.dark, [0, 1.6, side * 0.052]);
    parts.box([0.08, 0.015, 0.01], P.dark, [0.035, 1.55, side * 0.052]);
  }
  return parts.finish();
}

function postbox(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.03, 0.03, 0.4, 6), P.dark, [0, 0.2, 0]);
  parts.box([0.34, 0.36, 0.22], P.yellow, [0, 0.56, 0]);
  parts.box([0.36, 0.04, 0.24], P.yellow, [0, 0.75, 0]);
  parts.box([0.2, 0.025, 0.01], P.dark, [0, 0.66, 0.112]);
  return parts.finish();
}

function bin(): Built {
  const parts = new Parts();
  parts.box([0.4, 0.52, 0.45], P.bin, [0, 0.3, 0]);
  parts.box([0.44, 0.04, 0.5], "#3D474B", [0, 0.58, 0.01]);
  for (const x of [-0.17, 0.17])
    parts.add(cylinder(0.05, 0.05, 0.04, 10), P.dark, [x, 0.05, -0.2], [0, 0, Math.PI / 2]);
  return parts.finish();
}

function trafficLights(): Built {
  const parts = new Parts();
  parts.add(cylinder(0.035, 0.04, 1.1, 8), P.dark, [0, 0.55, 0]);
  parts.box([0.16, 0.46, 0.12], P.dark, [0, 1.33, 0]);
  const lights: [string, boolean][] = [
    [P.red, true],
    ["#E8A33B", false],
    ["#3FA463", false],
  ];
  lights.forEach(([color, lit], i) =>
    parts.add(
      cylinder(0.045, 0.045, 0.02, 12),
      lit ? color : "#2A2F2C",
      [0, 1.48 - i * 0.14, 0.065],
      [Math.PI / 2, 0, 0],
      lit ? "glow" : "body",
    ),
  );
  return parts.finish();
}

function cityShell(detail: number): Built {
  const parts = new Parts();
  // The paved square.
  parts.add(cylinder(7.6, 7.6, 0.04, 40), archPalette.road, [0, 0.02, -0.5]);
  parts.add(cylinder(1.0, 1.0, 0.05, 24), archPalette.stone, [-2.0, 0.025, 1.4]);
  // Houses behind, and trees round the edge.
  const backdrop: [number, number, number, number][] = [
    [-7.0, -8.4, 0, 1],
    [-2.8, -8.0, 0, 3],
    [1.2, -8.2, 0, 5],
    [6.4, -7.8, 0, 2],
    [8.6, -3.6, -Math.PI / 2, 7],
    [-8.6, -3.8, Math.PI / 2, 9],
  ];
  backdrop.forEach(([x, z, turn, seed], i) =>
    parts.include(
      buildHouse({
        storeys: 2 + (i % 2),
        timbered: i % 3 === 0,
        wall: archPalette.walls[i % 6],
        roof: archPalette.roofs[i % 3],
        seed,
      }),
      [x, 0, z],
      turn,
    ),
  );
  const trees = Math.round(10 * detail);
  for (let i = 0; i < trees; i++) {
    const angle = Math.PI * (0.15 + (0.7 * i) / Math.max(1, trees - 1));
    parts.include(
      buildTree({
        kind: i % 2 ? "round" : "conifer",
        height: 1.3 + (i % 3) * 0.2,
        foliage: archPalette.foliage[i % 4],
      }),
      [Math.cos(angle) * 10.5, 0, -Math.sin(angle) * 9 - 1],
    );
  }
  return parts.finish();
}

// --- lookup --------------------------------------------------------------------------------

const builders: Record<RoomId, Record<string, () => Built>> = {
  kitchen: {
    fridge,
    stove,
    cupboard,
    shelf,
    washer,
    clock,
    table: () => table(1.4, 0.8),
    chair: () => chairs(0.75, "z"),
    lamp: () => lamp(archPalette.roofs[0]),
    bread,
    milk,
    bottle,
    apple,
    banana,
    tomato,
    egg: eggs,
  },
  restaurant: {
    table: () => table(1.2, 1.2, true),
    chair: () => chairs(0.85, "x", P.woodDark),
    lamp: () => lamp(archPalette.light),
    fish,
    meat,
    rice,
    vegetables,
    water,
    plate: plates,
    glass: glasses,
    coffee,
    tea,
    cake,
    juice,
    menu,
  },
  city: {
    hospital,
    office,
    church: () => buildChurch(),
    pharmacy,
    surgery,
    cafe,
    market,
    platform,
    clock: streetClock,
    postbox,
    bin,
    lights: trafficLights,
  },
};

/** Builds one object of a room, at the origin; the layout says where it goes. */
export function buildRoomObject(room: RoomId, key: string): Built {
  const build = builders[room][key];
  if (!build) throw new Error(`No object "${key}" in the ${room}`);
  return build();
}

/** Whether a room has a 3D object for `key` (every object the room model lists must). */
export function hasRoomObject(room: RoomId, key: string): boolean {
  return key in builders[room];
}

/** The room around the objects: floor and walls, or the city square and its backdrop. */
export function buildRoomShell(room: RoomId, detail = 1): Built {
  if (room === "kitchen") return kitchenShell();
  if (room === "restaurant") return restaurantShell();
  return cityShell(detail);
}
