import { learnerRoutes, type RouteId } from "@deutschai/domain";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, View } from "react-native";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LevelLadder } from "@/components/ui/level-ladder";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";

const routes = learnerRoutes.filter((route) => route.id !== "general");

/** The signed-out welcome screen: what DeutschAI is for, and the level each route needs. */
export default function WelcomeScreen() {
  const router = useRouter();
  const [selected, setSelected] = useState<RouteId>("nursing");
  const route = routes.find((r) => r.id === selected) ?? routes[0]!;
  return (
    <Screen edgeTop>
      <View className="overflow-hidden rounded-3xl bg-sidebar">
        <View className="gap-3 px-6 pb-6 pt-7">
          <Logo onDark size={28} />
          <Text variant="display" className="pt-3 text-sidebar-foreground">
            Learn German with clarity, confidence and joy
          </Text>
          <Text variant="muted" className="text-base text-sidebar-muted-foreground">
            Lessons, an AI tutor and Goethe and telc practice for the German level your visa, job or
            degree asks for.
          </Text>
        </View>
        <Image
          source={require("../../assets/images/welcome-castle.jpg")}
          accessibilityIgnoresInvertColors
          accessible
          accessibilityLabel="Neuschwanstein Castle above an autumn forest"
          resizeMode="cover"
          style={{ width: "100%", height: 176 }}
        />
      </View>

      <Card className="gap-5 p-5">
        <Text variant="label" className="text-muted-foreground">
          Why are you learning German?
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Why are you learning German?"
          className="flex-row flex-wrap gap-2"
        >
          {routes.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: r.id === selected }}
              onPress={() => setSelected(r.id)}
              className={cn(
                "min-h-11 justify-center rounded-full border px-3.5",
                r.id === selected ? "border-primary bg-secondary" : "border-border bg-card",
              )}
            >
              <Text
                variant="label"
                className={r.id === selected ? "text-secondary-foreground" : undefined}
              >
                {r.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View accessibilityLiveRegion="polite" className="gap-3">
          <LevelLadder target={route.level} alsoAccepted={route.alsoAccepted} />
          <Text variant="heading" className="text-2xl">
            {route.level ? `Most applicants need ${route.level}.` : "No fixed level."}
          </Text>
          <Text variant="muted">{route.note}</Text>
          <Text variant="caption">
            Rules change. Confirm with the German mission or authority handling your application.
          </Text>
        </View>
        <Button
          label="Start with this goal"
          onPress={() => router.push({ pathname: "/sign-up", params: { route: route.id } })}
        />
      </Card>

      <View className="gap-3">
        <Button label="Create account" variant="stamp" onPress={() => router.push("/sign-up")} />
        <Link href="/sign-in" asChild>
          <Pressable accessibilityRole="link" className="min-h-11 items-center justify-center">
            <Text variant="label" className="text-base text-primary">
              I already have an account
            </Text>
          </Pressable>
        </Link>
      </View>

      {config.problems.length > 0 && (
        <View accessibilityRole="alert" className="gap-1 rounded-lg border border-warning/40 p-4">
          <Text variant="label">This build isn&apos;t fully configured</Text>
          {config.problems.map((problem) => (
            <Text key={problem} variant="muted">
              {problem}
            </Text>
          ))}
        </View>
      )}
    </Screen>
  );
}
