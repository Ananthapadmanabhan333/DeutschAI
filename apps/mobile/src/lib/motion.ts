import { motion as tokens } from "@deutschai/design-tokens";
import {
  Easing,
  ReduceMotion,
  type WithSpringConfig,
  type WithTimingConfig,
} from "react-native-reanimated";

/**
 * Reanimated presets with the same timing as the web app (docs/animation/ANIMATION_ARCHITECTURE.md):
 * one easing curve and the token durations in milliseconds. Every preset follows the
 * device's reduce-motion setting, so animations jump to their end when it is on.
 */
export const durations = {
  fast: tokens.fast,
  base: tokens.base,
  slow: tokens.slow,
  progress: tokens.progress,
  celebrate: tokens.celebrate,
} as const;

/** The token curve `cubic-bezier(0.2, 0, 0, 1)`. */
export const ease = Easing.bezier(0.2, 0, 0, 1);

export const timing = {
  base: { duration: durations.base, easing: ease, reduceMotion: ReduceMotion.System },
  slow: { duration: durations.slow, easing: ease, reduceMotion: ReduceMotion.System },
  progress: { duration: durations.progress, easing: ease, reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithTimingConfig>;

/** The web app's `pop` spring: things that land, such as badges and the correct-answer tick. */
export const pop: WithSpringConfig = {
  stiffness: 420,
  damping: 28,
  mass: 0.8,
  reduceMotion: ReduceMotion.System,
};

/** Children entering one after another, 60 ms apart, at most eight steps. */
export function stagger(index: number, step = 60): number {
  return Math.min(index, 8) * step;
}
