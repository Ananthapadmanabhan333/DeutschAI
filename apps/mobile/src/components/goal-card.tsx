import { daysUntil, examLabel, findRoute, formatDate, type Profile } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { View } from "react-native";

import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { LevelLadder } from "./ui/level-ladder";
import { Text } from "./ui/text";

export function examLine(profile: Profile): string {
  const exam = examLabel(profile.target_exam);
  const level = profile.target_level;
  const name = exam
    ? `${exam}${level ? ` ${level}` : ""}`
    : level
      ? `Level ${level}`
      : "No exam chosen yet";
  if (!profile.exam_date) return name;
  const days = daysUntil(profile.exam_date);
  const when =
    days > 1
      ? `in ${days} days`
      : days === 1
        ? "tomorrow"
        : days === 0
          ? "today"
          : "date has passed";
  return `${name} on ${formatDate(profile.exam_date)}, ${when}`;
}

/** Route, level ladder, exam countdown and daily practice: the learner's goal at a glance. */
export function GoalCard({ profile }: { profile: Profile }) {
  const router = useRouter();
  return (
    <Card className="gap-4 p-5">
      <View className="gap-1">
        <Text variant="heading">{findRoute(profile.route)?.label ?? "Your goal"}</Text>
        <Text variant="muted">{examLine(profile)}</Text>
        <Text variant="muted">{profile.daily_goal_minutes} minutes of practice a day</Text>
      </View>
      <LevelLadder current={profile.current_level ?? null} target={profile.target_level ?? null} />
      <Button
        label="Change goal"
        variant="outline"
        size="sm"
        onPress={() => router.push("/edit-profile")}
        className="self-start"
      />
    </Card>
  );
}
