import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { cn } from "@/lib/utils";

import { Text } from "./ui/text";

/** The flag coin: German black, red and gold, rounded by its container (no SVG clip ids). */
export function FlagMark({ size = 24 }: { size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="overflow-hidden"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect width={24} height={8} y={0} fill="#1D1D1B" />
        <Rect width={24} height={8} y={8} fill="#C8202F" />
        <Rect width={24} height={8} y={16} fill="#E9B934" />
      </Svg>
    </View>
  );
}

/** The DeutschAI wordmark: the flag coin and the name in the heading face. `onDark` is for
 * the emerald welcome panel. */
export function Logo({ onDark = false, size = 24 }: { onDark?: boolean; size?: number }) {
  return (
    <View accessible accessibilityLabel="DeutschAI" className="flex-row items-center gap-2.5">
      <FlagMark size={size} />
      <Text
        variant="subheading"
        className={cn("font-heading-bold text-xl", onDark && "text-sidebar-foreground")}
      >
        DeutschAI
      </Text>
    </View>
  );
}
