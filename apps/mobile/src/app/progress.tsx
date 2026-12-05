import { useRouter } from "expo-router";
import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { appRoute } from "@/lib/app-route";
import { useInsights, useRecommendations } from "@/lib/queries";
import { MistakeTrends, WeekCard } from "@/components/progress/week-card";

/** What DeutschAI knows about the learner, from checked results, and what to do next. */
export default function ProgressScreen() {
  const router = useRouter();
  const insights = useInsights();
  const recs = useRecommendations();
  if (insights.isPending)
    return (
      <Screen>
        <Skeleton className="h-72" />
      </Screen>
    );
  if (insights.isError)
    return (
      <Screen>
        <ErrorView error={insights.error} onRetry={() => void insights.refetch()} />
      </Screen>
    );
  const data = insights.data;
  return (
    <Screen refreshing={insights.isRefetching} onRefresh={() => void insights.refetch()}>
      <Card className="gap-1">
        <Text variant="subheading">Accuracy, last 30 days</Text>
        <Text variant="display">
          {data.accuracy_last_30_days.percent === null
            ? "–"
            : `${data.accuracy_last_30_days.percent}%`}
        </Text>
        <Text variant="muted">
          {data.accuracy_last_30_days.correct} of {data.accuracy_last_30_days.answers} answers right
        </Text>
      </Card>
      <WeekCard />
      <MistakeTrends />
      {recs.data && recs.data.length > 0 && (
        <View className="gap-3">
          <Text variant="heading" className="text-lg">
            What to do next
          </Text>
          <List>
            {recs.data.map((r, i) => (
              <ListRow
                key={`${r.kind}-${i}`}
                first={i === 0}
                title={r.title}
                description={r.reason}
                onPress={() => {
                  const path = appRoute(r.href);
                  if (path) router.push(path as never);
                }}
              />
            ))}
          </List>
        </View>
      )}
      {data.exam && (
        <View className="gap-3">
          <Text variant="heading" className="text-lg">
            {data.exam.short_name} readiness
          </Text>
          <List>
            {data.exam.modules.map((m, i) => (
              <ListRow
                key={m.key}
                first={i === 0}
                title={m.title}
                description={`Practice estimate · pass mark ${m.target_percent}%`}
                trailing={
                  m.latest_percent === null || m.latest_percent === undefined
                    ? "–"
                    : `${m.latest_percent}%`
                }
              />
            ))}
          </List>
          <Text variant="caption">{data.exam.note}</Text>
        </View>
      )}
      {data.skills && data.skills.length > 0 && (
        <View className="gap-3">
          <Text variant="heading" className="text-lg">
            Skills
          </Text>
          <List>
            {data.skills.map((s, i) => (
              <ListRow
                key={String(s.key)}
                first={i === 0}
                title={s.title}
                description={s.explanation}
                trailing={s.estimate_percent === null ? "–" : `${s.estimate_percent}%`}
              />
            ))}
          </List>
        </View>
      )}
      <Text variant="caption">{data.evidence_note}</Text>
    </Screen>
  );
}
