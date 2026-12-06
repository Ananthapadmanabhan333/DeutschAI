import { motion as tokens } from "@deutschai/design-tokens";
import type { Transition, Variants } from "motion/react";

/**
 * Motion presets (docs/animation/ANIMATION_ARCHITECTURE.md). One easing curve and five
 * durations from the design tokens, in seconds for Motion. Only types come from Motion here,
 * so importing this file adds no animation library to a page.
 */
export const durations = {
  fast: tokens.fast / 1000,
  base: tokens.base / 1000,
  slow: tokens.slow / 1000,
  progress: tokens.progress / 1000,
  celebrate: tokens.celebrate / 1000,
} as const;

/** The token curve `cubic-bezier(0.2, 0, 0, 1)` as Motion's four numbers. */
export const ease = [0.2, 0, 0, 1] as const;

export const transitions = {
  base: { duration: durations.base, ease } satisfies Transition,
  slow: { duration: durations.slow, ease } satisfies Transition,
  progress: { duration: durations.progress, ease } satisfies Transition,
  /** A short spring for things that land: badges, XP chips, the correct-answer tick. */
  pop: { type: "spring", stiffness: 420, damping: 28, mass: 0.8 } satisfies Transition,
};

/** Named variants: `initial="hidden" animate="shown" exit="gone"`. */
export const variants = {
  /** Content entering: a small rise and fade. */
  fadeUp: {
    hidden: { opacity: 0, y: 8 },
    shown: { opacity: 1, y: 0, transition: transitions.slow },
    gone: { opacity: 0, y: -8, transition: transitions.base },
  },
  /** A question or card replacing another: slides in the direction of travel. */
  slide: {
    hidden: (direction: 1 | -1 = 1) => ({ opacity: 0, x: 24 * direction }),
    shown: { opacity: 1, x: 0, transition: transitions.slow },
    gone: (direction: 1 | -1 = 1) => ({
      opacity: 0,
      x: -24 * direction,
      transition: transitions.base,
    }),
  },
  /** Something earned appearing: scale from slightly small with a spring. */
  pop: {
    hidden: { opacity: 0, scale: 0.85 },
    shown: { opacity: 1, scale: 1, transition: transitions.pop },
    gone: { opacity: 0, scale: 0.95, transition: transitions.base },
  },
  /** A flashcard turning over (rotateY); the parent needs `perspective`. */
  flip: {
    front: { rotateY: 0, transition: transitions.slow },
    back: { rotateY: 180, transition: transitions.slow },
  },
} satisfies Record<string, Variants>;

/** Children entering one after another, 60 ms apart, at most eight steps. */
export function stagger(index: number, step = 0.06): number {
  return Math.min(index, 8) * step;
}

/**
 * The CSS entrance for the nth block of a page (`animate-enter` in globals.css): put
 * `enterClass` on the block and `enterDelay(n)` in its style. One staggered sequence per page.
 */
export const enterClass = "motion-safe:animate-enter";

export function enterDelay(index: number): { animationDelay: string } {
  return { animationDelay: `${Math.round(stagger(index) * 1000)}ms` };
}

/** The user's reduced-motion setting, read once (for code outside React). */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
