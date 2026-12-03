import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { useAppTheme } from "@/lib/theme";

import { Text } from "./ui/text";

/** The DeutschAI wordmark: an exam-form checkbox, ticked. */
export function Logo() {
  const { colors } = useAppTheme();
  return (
    <View accessible accessibilityLabel="DeutschAI" className="flex-row items-center gap-2">
      <Svg width={22} height={22} viewBox="0 0 20 20">
        <Rect x={1} y={1} width={18} height={18} rx={4} fill={colors.primary} />
        <Path
          d="M5.5 10.5l3 3 6-7"
          fill="none"
          stroke={colors.primaryForeground}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text variant="subheading" className="font-heading-bold text-xl">
        DeutschAI
      </Text>
    </View>
  );
}
