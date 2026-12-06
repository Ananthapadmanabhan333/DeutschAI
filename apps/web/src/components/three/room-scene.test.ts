import { describe, expect, it } from "vitest";

import { rooms, type RoomId } from "@/lib/vocab-rooms";

import { pieceCentre, roomLayouts, TABLE_TOP } from "./architecture/room-layout";
import { buildRoomObject, buildRoomShell, hasRoomObject } from "./architecture/rooms";
import { roomFieldOfView, roomViewpoint } from "./scenes/room-scene";

/** Animation stage 7: the vocabulary rooms' objects, layouts and camera. */
const vertices = (geometry: { getAttribute(name: string): { count: number } } | null) =>
  geometry?.getAttribute("position").count ?? 0;
const ids: RoomId[] = ["kitchen", "restaurant", "city"];

describe("room objects", () => {
  it("exist in 3D, with a place, for every word a room lists", () => {
    for (const room of rooms) {
      for (const object of room.objects) {
        expect(hasRoomObject(room.id, object.key), `${room.id}: ${object.key}`).toBe(true);
        expect(roomLayouts[room.id].pieces[object.key], `${room.id}: ${object.key}`).toBeDefined();
      }
      expect(new Set(room.objects.map((o) => o.key)).size).toBe(room.objects.length);
    }
  });

  it("stand on their spot: nothing below it, nothing floating above it", () => {
    for (const room of rooms) {
      for (const { key } of room.objects) {
        const built = buildRoomObject(room.id, key);
        const box = built.body.boundingBox!;
        const glow = built.glow?.boundingBox;
        const bottom = Math.min(box.min.y, glow?.min.y ?? Infinity);
        expect(bottom, `${room.id}: ${key}`).toBeGreaterThan(-0.01);
        expect(bottom, `${room.id}: ${key}`).toBeLessThan(0.07);
        // The layout's height is roughly the object's own.
        const top = Math.max(box.max.y, glow?.max.y ?? 0);
        const { height } = roomLayouts[room.id].pieces[key]!;
        expect(top, `${room.id}: ${key}`).toBeGreaterThan(height * 0.6);
        expect(top, `${room.id}: ${key}`).toBeLessThan(height * 1.45 + 0.05);
      }
    }
  });

  it("put indoor objects inside the room, and table things on the table", () => {
    for (const id of ["kitchen", "restaurant"] as const) {
      const layout = roomLayouts[id];
      const table = layout.pieces.table!;
      for (const [key, spot] of Object.entries(layout.pieces)) {
        const [x, , z] = spot.at;
        expect(x, `${id}: ${key}`).toBeGreaterThan(layout.x[0]);
        expect(x, `${id}: ${key}`).toBeLessThan(layout.x[1]);
        expect(z, `${id}: ${key}`).toBeGreaterThan(layout.z[0]);
        expect(z, `${id}: ${key}`).toBeLessThan(layout.z[1]);
        if (spot.at[1] === TABLE_TOP) {
          expect(Math.abs(x - table.at[0]), `${id}: ${key}`).toBeLessThan(table.radius);
          expect(Math.abs(z - table.at[2]), `${id}: ${key}`).toBeLessThan(table.radius);
        }
      }
    }
  });

  it("keep each room, with every object, under 60,000 vertices", () => {
    for (const room of rooms) {
      const shell = buildRoomShell(room.id, 1);
      const total = room.objects.reduce(
        (sum, { key }) => {
          const built = buildRoomObject(room.id, key);
          return sum + vertices(built.body) + vertices(built.glow);
        },
        vertices(shell.body) + vertices(shell.glow),
      );
      expect(total, room.id).toBeLessThan(60_000);
    }
  });

  it("build the same room every time", () => {
    const a = buildRoomShell("city", 1);
    const b = buildRoomShell("city", 1);
    expect(Array.from(a.body.getAttribute("position").array)).toEqual(
      Array.from(b.body.getAttribute("position").array),
    );
  });
});

describe("room camera", () => {
  it("looks at each object from the open side of its room, above it", () => {
    for (const id of ids) {
      const layout = roomLayouts[id];
      for (const [key, spot] of Object.entries(layout.pieces)) {
        const { position, target } = roomViewpoint(id, key);
        expect(target).toEqual(pieceCentre(spot));
        expect(position[1], `${id}: ${key}`).toBeGreaterThan(target[1]);
        if (id !== "city") {
          // In front of the back wall and to the right of the side wall, under no ceiling.
          expect(position[0], `${id}: ${key}`).toBeGreaterThan(layout.x[0] + 0.3);
          expect(position[2], `${id}: ${key}`).toBeGreaterThan(layout.z[0] + 0.3);
        }
        const distance = Math.hypot(
          position[0] - target[0],
          position[1] - target[1],
          position[2] - target[2],
        );
        // Closer for a small thing than for a big one.
        expect(distance).toBeGreaterThan(spot.radius * 1.5);
      }
    }
    const small = roomViewpoint("kitchen", "apple");
    const big = roomViewpoint("kitchen", "fridge");
    const reach = ({ position, target }: typeof small) =>
      Math.hypot(...position.map((p, i) => p - target[i]!));
    expect(reach(small)).toBeLessThan(reach(big));
  });

  it("shows the whole room when nothing is chosen, or the choice is not in the room", () => {
    expect(roomViewpoint("restaurant", null)).toEqual(roomLayouts.restaurant.overview);
    expect(roomViewpoint("restaurant", "fridge")).toEqual(roomLayouts.restaurant.overview);
  });

  it("widens the view on tall panels, within limits", () => {
    expect(roomFieldOfView(4 / 3)).toBeLessThan(roomFieldOfView(3 / 4));
    expect(roomFieldOfView(0.3)).toBe(70);
    expect(roomFieldOfView(3)).toBe(42);
  });
});
