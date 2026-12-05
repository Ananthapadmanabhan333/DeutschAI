import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useHistory, useMotivation } from "@/lib/queries";

/** What the learner did, day by day, over the last 30 days. */
export default function HistoryScreen() {
  const history = useHistory(30);
  const motivation = useMotivation();
  if (history.isPending)
    return (
      <Screen>
        <Skeleton className="h-60" />
      </Screen>
    );
  if (history.isError)
    return (
      <Screen>
        <ErrorView error={history.error} onRetry={() => void history.refetch()} />
      </Screen>
    );
  const h = history.data;
  const active = h.days.filter(
    (d) => d.lessons_completed || d.exercises_submitted || d.cards_reviewed,
  );
  return (
    <Screen refreshing={history.isRefetching} onRefresh={() => void history.refetch()}>
      <Card className="flex-row justify-between">
        <View>
          <Text variant="display">{motivation.data?.streak.current ?? "–"}</Text>
          <Text variant="muted">day streak</Text>
        </View>
        <View>
          <Text variant="display">{h.lessons_completed_total}</Text>
          <Text variant="muted">lessons</Text>
        </View>
        <View>
          <Text variant="display">{h.cards_reviewed_total}</Text>
          <Text variant="muted">reviews</Text>
        </View>
      </Card>
      {active.length === 0 ? (
        <Text variant="muted">Nothing in the last 30 days yet.</Text>
      ) : (
        <List>
          {[...active].reverse().map((d, i) => (
            <ListRow
              key={d.date}
              first={i === 0}
              title={new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
              description={[
                d.lessons_completed && `${d.lessons_completed} lessons`,
                d.exercises_submitted && `${d.exercises_submitted} exercises`,
                d.cards_reviewed && `${d.cards_reviewed} reviews`,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
