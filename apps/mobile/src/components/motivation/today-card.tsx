import { streakLine } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { Check, Snowflake } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { useMotivation } from "@/lib/queries";
import { cn } from "@/lib/utils";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parts(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  return { weekday: d.getUTCDay(), day: d.getUTCDate(), month: d.getUTCMonth() };
}

/**
 * Today on the home tab (PRD GAM-FR-01, 02, 04): practice minutes against the daily goal, the
 * streak with its free freezes, the last seven days and XP. Works offline from the last copy.
 */
export function TodayCard() {
  const router = useRouter();
  const toast = useToast();
  const motivation = useMotivation();
  const announced = useRef(new Set<string>());
  const milestones = motivation.data?.new_milestones;
  useEffect(() => {
    for (const m of milestones ?? []) {
      if (announced.current.has(m.code)) continue;
      announced.current.add(m.code);
      toast(`Milestone: ${m.title}`);
    }
  }, [milestones, toast]);

  if (motivation.isPending) return <Skeleton className="h-48" />;
  if (motivation.isError)
    return <ErrorView error={motivation.error} onRetry={() => void motivation.refetch()} />;
  const { today, streak, week, xp_total } = motivation.data;
  const percent = Math.min(100, Math.round((today.minutes / today.goal_minutes) * 100));
  return (
    <Card className="gap-4 p-5">
      <View className="flex-row items-baseline justify-between">
        <Text variant="heading">Today</Text>
        <Text variant="muted">
          {today.xp} XP today, {xp_total.toLocaleString("en")} in all
        </Text>
      </View>
      <View className="gap-2">
        <Text variant="body" className="font-heading text-4xl">
          {today.minutes}
          <Text variant="muted"> of {today.goal_minutes} minutes</Text>
        </Text>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Today's practice"
          accessibilityValue={{
            min: 0,
            max: today.goal_minutes,
            now: Math.min(today.minutes, today.goal_minutes),
            text: `${today.minutes} of ${today.goal_minutes} minutes`,
          }}
          className="h-2.5 overflow-hidden rounded-full bg-muted"
        >
          <View
            className={cn("h-full rounded-full", today.goal_met ? "bg-success" : "bg-primary")}
            style={{ width: `${percent}%` }}
          />
        </View>
        <Text variant="body">
          {today.goal_met
            ? "Today's goal is met."
            : `${today.minutes_left} ${today.minutes_left === 1 ? "minute" : "minutes"} to go.`}
        </Text>
      </View>
      <View className="gap-2">
        <Text variant="label">{streak.current} day streak</Text>
        <Text variant="muted">{streakLine(streak)}</Text>
        <View accessibilityLabel="The last seven days" className="flex-row justify-between">
          {week.map((d) => {
            const p = parts(d.date);
            const isToday = d.date === today.date;
            const state = d.goal_met
              ? "goal met"
              : d.frozen
                ? "covered by a free freeze"
                : d.minutes > 0
                  ? `${d.minutes} of ${d.goal_minutes} minutes`
                  : isToday
                    ? "not yet"
                    : "no practice";
            return (
              <View
                key={d.date}
                accessible
                accessibilityLabel={`${LONG[p.weekday]}, ${MONTH[p.month]} ${p.day}: ${state}`}
                className="items-center gap-1"
              >
                <View
                  className={cn(
                    "h-9 w-9 items-center justify-center rounded-full border border-border",
                    d.goal_met && "border-success bg-success",
                    d.frozen && "border-dashed border-primary",
                    !d.goal_met && !d.frozen && d.minutes > 0 && "border-primary",
                  )}
                >
                  {d.goal_met ? (
                    <Icon as={Check} size={16} color="successForeground" />
                  ) : d.frozen ? (
                    <Icon as={Snowflake} size={16} color="primary" />
                  ) : null}
                </View>
                <Text variant="caption">{WEEKDAY[p.weekday]}</Text>
              </View>
            );
          })}
        </View>
        <Text variant="caption">
          {streak.freezes_left} of {streak.freezes_per_month} free freezes left this month. A freeze
          covers a missed day automatically; freezes are never sold.
        </Text>
      </View>
      <Text variant="caption">
        Minutes come from work you finish (lessons, answers, reviews, writing, speaking, mocks), not
        time in the app.
      </Text>
      <View className="flex-row gap-2">
        <Button
          label="Milestones"
          variant="outline"
          size="sm"
          onPress={() => router.push("/achievements")}
        />
        <Button
          label="Change daily goal"
          variant="ghost"
          size="sm"
          onPress={() => router.push("/edit-profile")}
        />
      </View>
    </Card>
  );
}
