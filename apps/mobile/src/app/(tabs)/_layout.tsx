import { Tabs } from "expo-router";
import {
  BookOpen,
  Home,
  Layers,
  ListRestart,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import type { ColorValue } from "react-native";

import { useAppTheme } from "@/lib/theme";

function tabIcon(Glyph: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Glyph color={String(color)} size={size} strokeWidth={1.75} />;
  };
}

/** The signed-in learner's tabs. Every tab is a working screen backed by the API. */
export default function TabsLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: "Archivo_500Medium", fontSize: 12 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: tabIcon(Home) }} />
      <Tabs.Screen name="courses" options={{ title: "Courses", tabBarIcon: tabIcon(BookOpen) }} />
      <Tabs.Screen name="review" options={{ title: "Review", tabBarIcon: tabIcon(Layers) }} />
      <Tabs.Screen
        name="mistakes"
        options={{ title: "Mistakes", tabBarIcon: tabIcon(ListRestart) }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: tabIcon(UserRound) }} />
    </Tabs>
  );
}
