import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";

const INCLUDED = [
  "Full A1–C1 German curriculum, lessons, quizzes, and flashcards",
  "AI German Tutor with corrections, role-plays, and grammar help",
  "Speaking, listening, writing feedback, and timed mock exams",
  "Interactive German learning map and offline chapter downloads",
];

/**
 * DeutschAI is 100% free with no paid tiers, subscriptions, or in-app purchases.
 */
export default function PlanScreen() {
  return (
    <Screen>
      <Card className="gap-3">
        <Text variant="heading" className="text-xl">
          100% Free Access
        </Text>
        <Text variant="body">
          DeutschAI is completely free. Every course, AI tutor session, speaking and writing lab,
          and mock exam is unlocked with no subscriptions or paid tiers.
        </Text>
      </Card>
      <Card className="gap-2">
        <Text variant="heading" className="text-base">
          Included for every learner
        </Text>
        <View className="gap-2 pt-1">
          {INCLUDED.map((item) => (
            <Text key={item} variant="muted">
              • {item}
            </Text>
          ))}
        </View>
      </Card>
      <Button label="Open Learning Map" onPress={() => router.push("/map")} />
    </Screen>
  );
}
