import type { ThemeColors } from "@deutschai/design-tokens";
import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, type PressableProps } from "react-native";

import { useAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Icon } from "./icon";
import { Text } from "./text";

const variants = {
  primary: { box: "bg-primary", text: "text-primary-foreground", tone: "primaryForeground" },
  secondary: {
    box: "bg-secondary",
    text: "text-secondary-foreground",
    tone: "secondaryForeground",
  },
  outline: { box: "border border-input bg-card", text: "text-foreground", tone: "foreground" },
  ghost: { box: "bg-transparent", text: "text-foreground", tone: "foreground" },
  stamp: { box: "bg-stamp", text: "text-stamp-foreground", tone: "stampForeground" },
  destructive: {
    box: "bg-destructive",
    text: "text-destructive-foreground",
    tone: "destructiveForeground",
  },
} as const satisfies Record<string, { box: string; text: string; tone: keyof ThemeColors }>;

const sizes = { md: "min-h-12 px-5", sm: "min-h-11 px-3.5" } as const;

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
}

/** A button with a visible label, a 44pt+ touch target and announced busy/disabled states. */
export function Button({
  label,
  variant = "primary",
  size = "md",
  icon,
  loading,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const { colors } = useAppTheme();
  const v = variants[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      className={cn(
        "flex-row items-center justify-center gap-2 rounded-full active:opacity-80",
        sizes[size],
        v.box,
        inactive && "opacity-50",
        className,
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[v.tone]} />
      ) : (
        icon && <Icon as={icon} color={v.tone} size={18} />
      )}
      <Text variant="label" className={cn("text-base", v.text)}>
        {label}
      </Text>
    </Pressable>
  );
}
