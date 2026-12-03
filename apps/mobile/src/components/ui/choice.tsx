import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn } from "@/lib/utils";

import { Text } from "./text";

/** A group of single-choice options, announced as a radio group. */
export function ChoiceGroup({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className={cn("gap-2", className)}
    >
      {children}
    </View>
  );
}

interface ChoiceItemProps {
  title: string;
  description?: string;
  aside?: string;
  selected: boolean;
  onSelect: () => void;
  className?: string;
}

/** One option: the whole row is the touch target, with a radio mark and checked state. */
export function ChoiceItem({
  title,
  description,
  aside,
  selected,
  onSelect,
  className,
}: ChoiceItemProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[title, description].filter(Boolean).join(", ")}
      onPress={onSelect}
      className={cn(
        "min-h-12 flex-row items-center gap-3 rounded-lg border bg-card px-4 py-3 active:opacity-80",
        selected ? "border-primary bg-secondary" : "border-border",
        className,
      )}
    >
      <View
        className={cn(
          "h-5 w-5 items-center justify-center rounded-full border",
          selected ? "border-primary" : "border-input",
        )}
      >
        {selected && <View className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </View>
      <View className="flex-1">
        <Text variant="body" className="font-medium">
          {title}
        </Text>
        {description && <Text variant="muted">{description}</Text>}
      </View>
      {aside && (
        <Text variant="label" className="font-heading text-muted-foreground">
          {aside}
        </Text>
      )}
    </Pressable>
  );
}
