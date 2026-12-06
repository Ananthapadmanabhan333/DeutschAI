import type { RoomId } from "@/lib/vocab-rooms";

/**
 * Where each object of the vocabulary rooms stands (animation stage 7). Plain numbers, no
 * three.js, so the flat fallback can draw the same plan the 3D scene builds. Metres; y is up,
 * the open side of a room faces +z, where the camera stands.
 */

export type Vec3 = [number, number, number];

export interface PieceSpot {
  /** Base centre: the floor, a counter or a wall the object stands or hangs on. */
  at: Vec3;
  /** Turn about the vertical axis; 0 faces the open side (+z). */
  rotationY?: number;
  /** About how tall the object is, for its label and the camera. */
  height: number;
  /** About how far it reaches from its centre, for the camera and the flat plan. */
  radius: number;
}

export interface RoomLayout {
  /** Floor plan extent: x from `x[0]` to `x[1]`, z from `z[0]` to `z[1]`. */
  x: [number, number];
  z: [number, number];
  /** The camera over the whole room. */
  overview: { position: Vec3; target: Vec3 };
  pieces: Record<string, PieceSpot>;
}

export const TABLE_TOP = 0.75;
export const COUNTER_TOP = 0.9;
export const BAR_TOP = 1.05;

export const roomLayouts: Record<RoomId, RoomLayout> = {
  kitchen: {
    x: [-3, 3],
    z: [-2.5, 2.5],
    overview: { position: [3.6, 3.9, 6.2], target: [-0.2, 0.75, -0.5] },
    pieces: {
      fridge: { at: [-2.55, 0, -2.1], height: 1.85, radius: 0.45 },
      stove: { at: [-2.65, 0, -0.3], rotationY: Math.PI / 2, height: 0.95, radius: 0.4 },
      cupboard: { at: [-0.9, 1.45, -2.32], height: 0.7, radius: 0.7 },
      shelf: { at: [0.75, 1.35, -2.37], height: 0.85, radius: 0.5 },
      washer: { at: [1.8, 0, -2.18], height: 0.88, radius: 0.35 },
      clock: { at: [-2.95, 1.75, 1.0], rotationY: Math.PI / 2, height: 0.36, radius: 0.18 },
      table: { at: [0.7, 0, 0.6], height: TABLE_TOP, radius: 0.75 },
      chair: { at: [0.7, 0, 0.6], height: 0.95, radius: 0.9 },
      lamp: { at: [0.7, 1.55, 0.6], height: 1.05, radius: 0.25 },
      bread: { at: [0.25, TABLE_TOP, 0.55], height: 0.16, radius: 0.16 },
      milk: { at: [0.7, TABLE_TOP, 0.42], height: 0.24, radius: 0.06 },
      bottle: { at: [1.1, TABLE_TOP, 0.72], height: 0.32, radius: 0.05 },
      apple: { at: [-1.55, COUNTER_TOP, -2.15], height: 0.09, radius: 0.05 },
      banana: { at: [-1.15, COUNTER_TOP, -2.15], height: 0.06, radius: 0.12 },
      tomato: { at: [-0.75, COUNTER_TOP, -2.15], height: 0.08, radius: 0.05 },
      egg: { at: [-0.35, COUNTER_TOP, -2.15], height: 0.08, radius: 0.08 },
    },
  },
  restaurant: {
    x: [-3.5, 3.5],
    z: [-2.75, 2.75],
    overview: { position: [3.4, 4.1, 6.6], target: [-0.3, 0.8, -0.5] },
    pieces: {
      table: { at: [1.3, 0, 0.6], height: TABLE_TOP, radius: 0.65 },
      chair: { at: [1.3, 0, 0.6], height: 0.95, radius: 1.0 },
      lamp: { at: [1.3, 1.6, 0.6], height: 1.1, radius: 0.25 },
      fish: { at: [1.0, TABLE_TOP, 0.32], height: 0.06, radius: 0.13 },
      meat: { at: [1.6, TABLE_TOP, 0.32], height: 0.06, radius: 0.13 },
      rice: { at: [1.0, TABLE_TOP, 0.9], height: 0.08, radius: 0.1 },
      vegetables: { at: [1.6, TABLE_TOP, 0.9], height: 0.07, radius: 0.13 },
      water: { at: [1.3, TABLE_TOP, 0.6], height: 0.26, radius: 0.06 },
      plate: { at: [-2.9, BAR_TOP, -2.15], height: 0.1, radius: 0.13 },
      glass: { at: [-2.35, BAR_TOP, -2.15], height: 0.14, radius: 0.1 },
      coffee: { at: [-1.8, BAR_TOP, -2.15], height: 0.08, radius: 0.08 },
      tea: { at: [-1.25, BAR_TOP, -2.15], height: 0.18, radius: 0.1 },
      cake: { at: [-0.65, BAR_TOP, -2.15], height: 0.2, radius: 0.15 },
      juice: { at: [-0.1, BAR_TOP, -2.15], height: 0.14, radius: 0.05 },
      menu: { at: [0.4, BAR_TOP, -2.15], height: 0.24, radius: 0.1 },
    },
  },
  city: {
    x: [-7, 7],
    z: [-6, 5],
    overview: { position: [7.5, 7.2, 11.5], target: [0, 0.8, -0.8] },
    pieces: {
      hospital: { at: [-4.6, 0, -4.2], height: 2.3, radius: 1.6 },
      office: { at: [-0.6, 0, -4.6], height: 2.2, radius: 1.4 },
      church: { at: [3.6, 0, -4.6], height: 5, radius: 1.4 },
      pharmacy: { at: [5.6, 0, -0.6], rotationY: -Math.PI / 2, height: 1.9, radius: 0.9 },
      surgery: { at: [-5.6, 0, -0.6], rotationY: Math.PI / 2, height: 1.9, radius: 0.9 },
      cafe: { at: [-5.6, 0, 2.4], rotationY: Math.PI / 2, height: 1.9, radius: 1.1 },
      market: { at: [0.6, 0, -0.4], height: 1.2, radius: 1.5 },
      platform: { at: [5.2, 0, 3.2], rotationY: -Math.PI / 2, height: 1.3, radius: 1.7 },
      clock: { at: [-2.0, 0, 1.4], height: 1.7, radius: 0.2 },
      postbox: { at: [-3.0, 0, 3.0], height: 0.75, radius: 0.2 },
      bin: { at: [-3.6, 0, 3.0], height: 0.6, radius: 0.22 },
      lights: { at: [2.6, 0, 2.6], height: 1.6, radius: 0.15 },
    },
  },
};

/** Where an object's label floats and the camera looks: just above its middle. */
export function pieceCentre(spot: PieceSpot): Vec3 {
  const [x, y, z] = spot.at;
  return [x, y + spot.height * 0.55, z];
}
