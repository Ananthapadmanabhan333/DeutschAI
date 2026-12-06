import { useCallback, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Text } from "@/components/ui/text";
import { pop, timing } from "@/lib/motion";
import { swipeGrade, swipeProgress, swipeTilt, type SwipeGrade } from "@/lib/swipe";

/**
 * A flashcard that can be swiped to grade it (animation stage 9): right for "Good", left for
 * "Again". Under the threshold it springs back. The rating buttons stay on the card as the
 * accessible way to do the same, and both call the same `onGrade`.
 *
 * Under Reduce Motion the card still follows the finger (that is the learner moving it), but
 * on release it doesn't fly off or spring: it is graded or put back at once.
 */
export function SwipeCard({
  enabled,
  onGrade,
  children,
}: {
  /** Only once the meaning is shown and nothing is being saved. */
  enabled: boolean;
  /** Saves the grade. Resolves false when it failed, and the card comes back. */
  onGrade: (grade: SwipeGrade) => Promise<boolean>;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(340);
  const x = useSharedValue(0);

  const grade = useCallback(
    async (rating: SwipeGrade) => {
      const saved = await onGrade(rating);
      if (!saved) x.set(reduceMotion ? 0 : withSpring(0, pop));
    },
    [onGrade, reduceMotion, x],
  );

  const pan = usePanGesture({
    enabled,
    // Horizontal only: a vertical move fails the gesture so the screen still scrolls.
    activeOffsetX: [-12, 12],
    failOffsetY: [-16, 16],
    onUpdate: (event) => {
      "worklet";
      x.set(event.translationX);
    },
    onDeactivate: (event) => {
      "worklet";
      const result = event.canceled
        ? null
        : swipeGrade(event.translationX, event.velocityX, width.get());
      if (result === null) {
        x.set(reduceMotion ? 0 : withSpring(0, pop));
        return;
      }
      if (reduceMotion) {
        scheduleOnRN(grade, result);
        return;
      }
      const away = (event.translationX > 0 ? 1 : -1) * width.get() * 1.3;
      x.set(
        withTiming(away, timing.base, (finished) => {
          "worklet";
          if (finished) scheduleOnRN(grade, result);
        }),
      );
    },
  });

  const card = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { rotate: `${swipeTilt(x.get(), width.get())}deg` }],
  }));
  const goodHint = useAnimatedStyle(() => ({
    opacity: Math.max(0, swipeProgress(x.get(), width.get())),
  }));
  const againHint = useAnimatedStyle(() => ({
    opacity: Math.max(0, -swipeProgress(x.get(), width.get())),
  }));

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => {
        width.set(e.nativeEvent.layout.width);
      }}
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={card}>
          {children}
          {/* What letting go would do. Decorative: the buttons say the same to screen readers. */}
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", top: 16, right: 16 }, goodHint]}
            aria-hidden
          >
            <View className="rounded-md border-2 border-success bg-card px-3 py-1">
              <Text variant="label" className="text-success">
                Good
              </Text>
            </View>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", top: 16, left: 16 }, againHint]}
            aria-hidden
          >
            <View className="rounded-md border-2 border-destructive bg-card px-3 py-1">
              <Text variant="label" className="text-destructive">
                Again
              </Text>
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
