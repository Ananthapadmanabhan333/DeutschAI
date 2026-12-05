import { categoryLabel, doneLine, planLine, topMistakes, trendText } from "@deutschai/domain";
import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { useMistakeSummary, useWeeklySummary } from "@/lib/queries";

/** This week against the plan and last week's summary (PRD ANL-FR-04, 05). */
export function WeekCard() {
  const current = useWeeklySummary("current");
  const last = useWeeklySummary("last");
  if (!current.data || !last.data) return null;
  return (
    <View className="gap-3">
      <Text variant="heading" className="text-lg">
        Your weeks
      </Text>
      <Card className="gap-1">
        <Text variant="subheading">This week so far</Text>
        <Text variant="body">{planLine(current.data)}</Text>
        <Text variant="muted">{doneLine(current.data)}</Text>
      </Card>
      <Card className="gap-1">
        <Text variant="subheading">Last week</Text>
        <Text variant="body">{planLine(last.data)}</Text>
        <Text variant="muted">{doneLine(last.data)}</Text>
        {last.data.focus && (
          <Text variant="body">
            Focus this week: {categoryLabel(last.data.focus).toLowerCase()}
          </Text>
        )}
      </Card>
    </View>
  );
}

/** The most frequent mistake types with their trend (PRD ANL-FR-03). */
export function MistakeTrends() {
  const summary = useMistakeSummary();
  const top = topMistakes(summary.data ?? []);
  if (top.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="heading" className="text-lg">
        Your most frequent mistakes
      </Text>
      <Card className="gap-3">
        {top.map((item) => (
          <View key={item.category} className="gap-0.5">
            <Text variant="body" className="font-medium">
              {categoryLabel(item.category)}
            </Text>
            <Text variant="muted">{trendText(item)}</Text>
          </View>
        ))}
      </Card>
    </View>
  );
}
