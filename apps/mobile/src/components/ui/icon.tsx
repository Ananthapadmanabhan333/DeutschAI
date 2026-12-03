import type { ThemeColors } from "@deutschai/design-tokens";
import type { LucideIcon } from "lucide-react-native";
import { Platform } from "react-native";

import { useAppTheme } from "@/lib/theme";

// Hide decorative icons from assistive technology, with the props each platform understands.
const hidden =
  Platform.OS === "web"
    ? ({ "aria-hidden": true } as const)
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants",
      } as const);

/** A Lucide icon in a token colour. Decorative: hidden from screen readers. */
export function Icon({
  as: Glyph,
  color = "foreground",
  size = 20,
}: {
  as: LucideIcon;
  color?: keyof ThemeColors;
  size?: number;
}) {
  const { colors } = useAppTheme();
  return <Glyph color={colors[color]} size={size} strokeWidth={1.75} {...hidden} />;
}
