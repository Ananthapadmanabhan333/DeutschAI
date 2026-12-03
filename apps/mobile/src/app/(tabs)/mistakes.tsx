import { formatRelative, mistakeCategoryLabels } from "@deutschai/domain";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, ListRestart } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, Switch, View } from "react-native";

import { Button } from "@/components/ui/button";
import { FilterChip } from "@/components/ui/filter-chip";
import { Icon } from "@/components/ui/icon";
import { List } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import {
  useMistakeSummary,
  useMistakes,
  useResolveMistake,
  type Mistake,
  type MistakeCategory,
} from "@/lib/queries";
import { useAppTheme } from "@/lib/theme";

export default function MistakesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ category?: MistakeCategory }>();
  const category = params.category || undefined;
  const [includeReviewed, setIncludeReviewed] = useState(false);
  const summary = useMistakeSummary();
  const mistakes = useMistakes({ category, unresolved: includeReviewed ? undefined : true });
  const items = mistakes.data?.pages.flatMap((page) => page.items) ?? [];
  const choose = (next?: MistakeCategory) => router.setParams({ category: next ?? "" });

  return (
    <Screen edgeTop refreshing={mistakes.isRefetching} onRefresh={() => void mistakes.refetch()}>
      <View className="gap-1">
        <Text variant="title">Mistakes</Text>
        <Text variant="muted">Wrong answers from your exercises, grouped by type.</Text>
      </View>
      {summary.data && summary.data.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          accessibilityLabel="Filter by type"
        >
          <FilterChip label="All types" active={!category} onPress={() => choose()} />
          {[...summary.data]
            .sort((a, b) => a.category.localeCompare(b.category))
            .map((item) => (
              <FilterChip
                key={item.category}
                label={`${mistakeCategoryLabels[item.category] ?? item.category} ${item.unresolved}`}
                active={category === item.category}
                onPress={() => choose(item.category)}
              />
            ))}
        </ScrollView>
      )}
      <View className="flex-row items-center justify-between">
        <Text variant="body" nativeID="include-reviewed-label">
          Include reviewed mistakes
        </Text>
        <Switch
          accessibilityLabel="Include reviewed mistakes"
          value={includeReviewed}
          onValueChange={setIncludeReviewed}
          trackColor={{ true: colors.primary, false: colors.input }}
          thumbColor={colors.card}
        />
      </View>
      {mistakes.isPending ? (
        <Skeleton className="h-40" />
      ) : mistakes.isError ? (
        <ErrorView
          error={mistakes.error}
          onRetry={() => void mistakes.refetch()}
          retrying={mistakes.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyView
          icon={ListRestart}
          title={
            category
              ? `No ${mistakeCategoryLabels[category]?.toLowerCase()} mistakes to review`
              : "No mistakes to review"
          }
          description="When you get an answer wrong in an exercise, it appears here with the correct answer."
          action={
            category ? (
              <Button label="Show all types" variant="outline" size="sm" onPress={() => choose()} />
            ) : undefined
          }
        />
      ) : (
        <>
          <List>
            {items.map((mistake, index) => (
              <MistakeRow key={mistake.id} mistake={mistake} first={index === 0} />
            ))}
          </List>
          {mistakes.hasNextPage && (
            <Button
              label="Load more"
              variant="outline"
              onPress={() => void mistakes.fetchNextPage()}
              loading={mistakes.isFetchingNextPage}
            />
          )}
        </>
      )}
    </Screen>
  );
}

function MistakeRow({ mistake, first }: { mistake: Mistake; first: boolean }) {
  const resolve = useResolveMistake();
  const toast = useToast();
  return (
    <View className={first ? "gap-3 p-4" : "gap-3 border-t border-border p-4"}>
      <Text variant="muted">
        {mistakeCategoryLabels[mistake.category] ?? mistake.category},{" "}
        {formatRelative(mistake.occurred_at)}
      </Text>
      <View className="gap-1">
        <Text
          variant="body"
          accessibilityLabel={`You wrote: ${mistake.learner_text || "no answer"}`}
        >
          <Text variant="muted" className="text-base">
            You wrote{" "}
          </Text>
          <Text className="text-destructive line-through">
            {mistake.learner_text || "No answer"}
          </Text>
        </Text>
        <Text
          variant="body"
          accessibilityLabel={`Correct: ${mistake.expected_text || "see the exercise"}`}
        >
          <Text variant="muted" className="text-base">
            Correct{" "}
          </Text>
          <Text className="font-semibold">{mistake.expected_text || "See the exercise"}</Text>
        </Text>
      </View>
      {mistake.resolved_at ? (
        <View className="flex-row items-center gap-1.5">
          <Icon as={Check} color="success" size={16} />
          <Text variant="label" className="text-success">
            Reviewed
          </Text>
        </View>
      ) : (
        <Button
          label="Mark as reviewed"
          variant="outline"
          size="sm"
          icon={Check}
          loading={resolve.isPending}
          className="self-start"
          onPress={() =>
            resolve.mutate(mistake.id, {
              onSuccess: () => toast("Marked as reviewed"),
              onError: (e) => toast(errorMessage(e), "error"),
            })
          }
        />
      )}
    </View>
  );
}
