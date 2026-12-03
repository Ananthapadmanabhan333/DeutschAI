import { ApiError } from "@deutschai/api-client";
import { AlertTriangle, type LucideIcon } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, View } from "react-native";

import { useAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

/** A spinner with a label that screen readers announce. */
export function LoadingView({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      className={cn("items-center justify-center gap-3 py-10", className)}
    >
      <ActivityIndicator color={colors.primary} accessibilityLabel={label} />
      <Text variant="muted">{label}</Text>
    </View>
  );
}

/** Says what failed, offers a retry and shows the support reference. */
export function ErrorView({
  title = "This didn't load",
  error,
  onRetry,
  retrying,
}: {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const reference = error instanceof ApiError ? error.correlationId : null;
  return (
    <View
      accessibilityRole="alert"
      className="gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
    >
      <View className="flex-row gap-3">
        <Icon as={AlertTriangle} color="destructive" size={18} />
        <View className="flex-1 gap-1">
          <Text variant="subheading" className="text-base">
            {title}
          </Text>
          <Text variant="muted">{errorMessage(error)}</Text>
          {reference && <Text variant="caption">Reference: {reference}</Text>}
        </View>
      </View>
      {onRetry && (
        <Button
          label="Try again"
          variant="outline"
          size="sm"
          onPress={onRetry}
          loading={retrying}
          className="self-start"
        />
      )}
    </View>
  );
}

/** An empty list: what will appear here, and what to do next. */
export function EmptyView({
  icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <View className="items-start gap-3 rounded-lg border border-dashed border-input p-5">
      {icon && (
        <View className="h-9 w-9 items-center justify-center rounded-md bg-secondary">
          <Icon as={icon} color="secondaryForeground" size={18} />
        </View>
      )}
      <View className="gap-1">
        <Text variant="subheading" className="text-base">
          {title}
        </Text>
        <Text variant="muted">{description}</Text>
      </View>
      {action}
    </View>
  );
}

/** A pulsing placeholder. Holds still when the device asks for reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  const [opacity] = useState(() => new Animated.Value(0.6));
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
  }, []);
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, still]);
  return <Animated.View style={{ opacity }} className={cn("rounded-md bg-muted", className)} />;
}
