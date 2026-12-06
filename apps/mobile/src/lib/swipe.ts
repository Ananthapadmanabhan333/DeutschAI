import type { ReviewRating } from "@deutschai/domain";

/**
 * Flashcard swipe rules (animation stage 9). Pure worklets, so the gesture runs them on the UI
 * thread and the tests run them in Node. Right means "Good" (I knew it), left means "Again"
 * (I forgot); "Hard" and "Easy" stay on the buttons, which are always there as well.
 */
export const SWIPE = {
  /** A card graded by distance must travel this share of its width... */
  distanceRatio: 0.35,
  /** ...and never less than this, so a narrow card still needs a deliberate move. */
  minDistance: 96,
  /** A quick flick grades from a shorter distance when it is at least this fast (pt/s)... */
  flingVelocity: 900,
  /** ...and has moved at least this far in the same direction. */
  flingDistance: 48,
} as const;

export type SwipeGrade = Extract<ReviewRating, "again" | "good">;

/** The distance a card must travel to be graded. */
export function swipeThreshold(width: number): number {
  "worklet";
  return Math.max(SWIPE.minDistance, width * SWIPE.distanceRatio);
}

/**
 * The grade a released card earns, or null to snap it back. Graded when it travelled past the
 * threshold, or when flicked fast in the direction it moved.
 */
export function swipeGrade(dx: number, vx: number, width: number): SwipeGrade | null {
  "worklet";
  const far = Math.abs(dx) >= swipeThreshold(width);
  const flung =
    Math.abs(vx) >= SWIPE.flingVelocity &&
    Math.abs(dx) >= SWIPE.flingDistance &&
    Math.sign(vx) === Math.sign(dx);
  if (!far && !flung) return null;
  return dx > 0 ? "good" : "again";
}

/** How close the card is to grading, 0 to 1, for the hint's strength; signed by direction. */
export function swipeProgress(dx: number, width: number): number {
  "worklet";
  const share = dx / swipeThreshold(width);
  return Math.max(-1, Math.min(1, share));
}

/** A card's tilt while dragged: up to 8 degrees at the threshold. */
export function swipeTilt(dx: number, width: number): number {
  "worklet";
  return swipeProgress(dx, width) * 8;
}
