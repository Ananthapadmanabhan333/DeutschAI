import { Tabs } from "expo-router";
import {
  BookOpen,
  Dumbbell,
  GraduationCap,
  Home,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import type { ColorValue } from "react-native";

import { useAppTheme } from "@/lib/theme";
import { AnalyticsConsentSync } from "@/components/analytics/consent";
import { LevelUpHaptic } from "@/lib/haptics";

function tabIcon(Glyph: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Glyph color={String(color)} size={size} strokeWidth={1.75} />;
  };
}

/** The signed-in learner's tabs. Every tab is a working screen backed by the API. */
export default function TabsLayout() {
  const { colors } = useAppTheme();
  return (
    <>
      <AnalyticsConsentSync />
      <LevelUpHaptic />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.mutedForeground,
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            height: 64,
            paddingTop: 6,
          },
          tabBarItemStyle: { paddingBottom: 6 },
          tabBarActiveBackgroundColor: colors.secondary,
          tabBarLabelStyle: { fontFamily: "Inter_500Medium", fontSize: 12 },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: tabIcon(Home) }} />
        <Tabs.Screen name="courses" options={{ title: "Learn", tabBarIcon: tabIcon(BookOpen) }} />
        <Tabs.Screen
          name="practice"
          options={{ title: "Practice", tabBarIcon: tabIcon(Dumbbell) }}
        />
        <Tabs.Screen
          name="exams"
          options={{ title: "Exams", tabBarIcon: tabIcon(GraduationCap) }}
        />
        <Tabs.Screen name="profile" options={{ title: "Me", tabBarIcon: tabIcon(UserRound) }} />
      </Tabs>
    </>
  );
}
