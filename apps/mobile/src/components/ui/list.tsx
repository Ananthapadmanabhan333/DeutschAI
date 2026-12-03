import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn } from "@/lib/utils";

import { Icon } from "./icon";
import { Text } from "./text";

/** A bordered list. Rows are separated by hairlines. */
export function List({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <View className={cn("overflow-hidden rounded-lg border border-border bg-card", className)}>
      {children}
    </View>
  );
}

interface ListRowProps {
  title: string;
  description?: string;
  leading?: string;
  trailing?: string;
  onPress?: () => void;
  accessibilityHint?: string;
  first?: boolean;
}

/** One row. Pressable rows show a chevron and are announced as buttons. */
export function ListRow({
  title,
  description,
  leading,
  trailing,
  onPress,
  accessibilityHint,
  first,
}: ListRowProps) {
  const body = (
    <>
      {leading && (
        <Text variant="label" className="w-7 font-heading text-muted-foreground">
          {leading}
        </Text>
      )}
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-medium" numberOfLines={2}>
          {title}
        </Text>
        {description && <Text variant="muted">{description}</Text>}
      </View>
      {trailing && <Text variant="muted">{trailing}</Text>}
      {onPress && <Icon as={ChevronRight} color="mutedForeground" size={18} />}
    </>
  );
  const className = cn(
    "min-h-12 flex-row items-center gap-3 px-4 py-3",
    !first && "border-t border-border",
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      className={cn(className, "active:bg-accent")}
    >
      {body}
    </Pressable>
  ) : (
    <View className={className}>{body}</View>
  );
}
