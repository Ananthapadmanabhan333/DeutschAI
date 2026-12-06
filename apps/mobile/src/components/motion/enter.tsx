import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  FadeInUp,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { durations, ease, stagger, timing } from "@/lib/motion";
import { useAppTheme } from "@/lib/theme";

/** Motion building blocks for mobile screens (animation stage 9), all on the shared presets. */

function enterFrom(delay: number) {
  // A predefined animation, because the web build of Reanimated only runs those. It rises
  // 6 px like the web's `fadeUp`; the presets' curve, duration and reduce-motion setting.
  return FadeInUp.duration(durations.slow)
    .delay(delay)
    .easing(ease)
    .withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] })
    .reduceMotion(ReduceMotion.System);
}

/**
 * The web's entrance on mobile: a fade and a 6 px rise over 320 ms, 60 ms after the block
 * before it. Under the phone's Reduce Motion setting there is no fade, rise or delay.
 */
export function Enter({
  index = 0,
  children,
  className,
}: {
  /** Position in reading order; sets the delay. */
  index?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Animated.View entering={enterFrom(stagger(index))}>
      <View className={className}>{children}</View>
    </Animated.View>
  );
}

/**
 * A progress bar that fills from empty when it appears (600 ms) and eases to a new value
 * later, like the web's ring and bar fills. Reduce Motion shows the value at once. Hidden from
 * screen readers: the text beside it says the figure.
 */
export function ProgressFill({
  value,
  tone = "primary",
}: {
  /** 0 to 1. */
  value: number;
  tone?: "primary" | "success" | "muted";
}) {
  const { colors } = useAppTheme();
  const share = Math.max(0, Math.min(1, value));
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(share, timing.progress));
  }, [fill, share]);
  const style = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const color =
    tone === "success"
      ? colors.success
      : tone === "muted"
        ? colors.mutedForeground
        : colors.primary;
  return (
    <View className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
      <Animated.View
        style={[{ height: "100%", borderRadius: 999, backgroundColor: color }, style]}
      />
    </View>
  );
}
