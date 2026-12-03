import { Stack } from "expo-router";

import { useAppTheme } from "@/lib/theme";

export default function AuthLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTitle: "",
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
