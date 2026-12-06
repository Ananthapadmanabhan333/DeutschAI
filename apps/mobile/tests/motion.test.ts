import { motion as tokens } from "@deutschai/design-tokens";

import { durations, ease, pop, stagger, timing } from "@/lib/motion";

// Reanimated starts its native runtime on import, even through its own mock; the presets
// only need these two exports.
jest.mock("react-native-reanimated", () => ({
  Easing: { bezier: (...points: number[]) => ({ points }) },
  ReduceMotion: { System: "system" },
}));

/** Animation stage 2: mobile presets share the web timing and follow reduce motion. */
describe("mobile motion presets", () => {
  it("uses the token durations", () => {
    expect(durations).toEqual({
      fast: tokens.fast,
      base: tokens.base,
      slow: tokens.slow,
      progress: tokens.progress,
      celebrate: tokens.celebrate,
    });
    expect(timing.progress.duration).toBe(tokens.progress);
    expect(ease).toEqual({ points: [0.2, 0, 0, 1] });
  });

  it("follows the device's reduce-motion setting", () => {
    for (const preset of [timing.base, timing.slow, timing.progress, pop]) {
      expect(preset.reduceMotion).toBe("system");
    }
  });

  it("staggers 60 ms apart and stops after eight steps", () => {
    expect(stagger(0)).toBe(0);
    expect(stagger(3)).toBe(180);
    expect(stagger(20)).toBe(480);
  });
});
