import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface ScreenProps {
  children: ReactNode;
  /** Pad for the status bar (screens without a navigation header). */
  edgeTop?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
}

/** A scrolling page with consistent padding, safe areas and keyboard avoidance. */
export function Screen({
  children,
  edgeTop,
  onRefresh,
  refreshing = false,
  className,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: (edgeTop ? insets.top : 0) + 16,
          paddingBottom: insets.bottom + 32,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          ) : undefined
        }
      >
        <View className={cn("w-full max-w-xl gap-6 self-center px-5", className)}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
