import { Pressable } from "react-native";

import { cn } from "@/lib/utils";

import { Text } from "./text";

/** A toggle chip for filtering a list. Announced as a button with a selected state. */
export function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={cn(
        "min-h-11 justify-center rounded-full border px-4",
        active ? "border-primary bg-secondary" : "border-border bg-card",
      )}
    >
      <Text variant="label" className={active ? "text-secondary-foreground" : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}
