import { formatDate } from "@deutschai/domain";
import { Award } from "lucide-react-native";
import { View } from "react-native";

import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useAchievementCatalogue, useEarnedAchievements } from "@/lib/queries";

/** Milestones (PRD GAM-FR-05): earned ones with their date, and the ones still ahead. */
export default function AchievementsScreen() {
  const catalogue = useAchievementCatalogue();
  const earned = useEarnedAchievements();
  if (catalogue.isPending || earned.isPending)
    return (
      <Screen>
        <Skeleton className="h-64" />
      </Screen>
    );
  const failed = catalogue.error ?? earned.error;
  if (failed)
    return (
      <Screen>
        <ErrorView
          error={failed}
          onRetry={() => {
            void catalogue.refetch();
            void earned.refetch();
          }}
        />
      </Screen>
    );
  const when = new Map((earned.data ?? []).map((e) => [e.achievement.code, e.awarded_at]));
  const all = catalogue.data?.items ?? [];
  const reached = all.filter((a) => when.has(a.code));
  const ahead = all.filter((a) => !when.has(a.code));
  return (
    <Screen
      refreshing={earned.isRefetching}
      onRefresh={() => {
        void catalogue.refetch();
        void earned.refetch();
      }}
    >
      <Text variant="muted">
        Marks of real progress: lessons, unit tests, texts and spoken answers, mocks, words you know
        well, and days you met your goal.
      </Text>
      <Text variant="heading" className="text-lg">
        Earned ({reached.length})
      </Text>
      {reached.length === 0 ? (
        <Text variant="muted">None yet. Finishing your first lesson earns the first one.</Text>
      ) : (
        reached.map((a) => (
          <Card key={a.code} className="flex-row gap-3">
            <Icon as={Award} color="primary" />
            <View className="flex-1 gap-0.5">
              <Text variant="body" className="font-medium">
                {a.title}
              </Text>
              <Text variant="muted">{a.description}</Text>
              <Text variant="caption">{formatDate(when.get(a.code) ?? "")}</Text>
            </View>
          </Card>
        ))
      )}
      {ahead.length > 0 && (
        <>
          <Text variant="heading" className="text-lg">
            Still ahead
          </Text>
          {ahead.map((a) => (
            <Card key={a.code} className="gap-0.5 border-dashed bg-transparent">
              <Text variant="body" className="font-medium text-muted-foreground">
                {a.title}
              </Text>
              <Text variant="muted">{a.description}</Text>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
