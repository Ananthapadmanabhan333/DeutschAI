import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

export function AuthHeader({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <View className="gap-2 pt-4">
      <Text variant="title">{title}</Text>
      {description && (
        <Text variant="muted" className="text-base">
          {description}
        </Text>
      )}
    </View>
  );
}
