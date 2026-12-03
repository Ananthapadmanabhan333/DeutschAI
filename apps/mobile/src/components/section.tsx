import { Link, type Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "./ui/text";

export function Section({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href?: Href;
  linkLabel?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="heading" className="text-lg">
          {title}
        </Text>
        {href && linkLabel && (
          <Link href={href} asChild>
            <Pressable accessibilityRole="link" className="min-h-11 justify-center">
              <Text variant="label" className="text-primary">
                {linkLabel}
              </Text>
            </Pressable>
          </Link>
        )}
      </View>
      {children}
    </View>
  );
}
