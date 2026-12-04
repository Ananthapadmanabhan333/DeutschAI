import { cefrLevels, type CefrLevel } from "@deutschai/design-tokens";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";

import { FilterChip } from "@/components/ui/filter-chip";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { useGrammarTopics } from "@/lib/queries";

/** Grammar Academy: topics by level. */
export default function GrammarScreen() {
  const router = useRouter();
  const [level, setLevel] = useState<CefrLevel>("A1");
  const topics = useGrammarTopics(level);
  return (
    <Screen refreshing={topics.isRefetching} onRefresh={() => void topics.refetch()}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {cefrLevels.map((l) => (
          <FilterChip key={l} label={l} active={level === l} onPress={() => setLevel(l)} />
        ))}
      </ScrollView>
      {topics.isPending ? (
        <Skeleton className="h-60" />
      ) : topics.isError ? (
        <ErrorView error={topics.error} onRetry={() => void topics.refetch()} />
      ) : (
        <List>
          {topics.data.items.map((t, i) => (
            <ListRow
              key={t.id}
              first={i === 0}
              title={t.title}
              description={t.summary.en}
              onPress={() => router.push({ pathname: "/grammar/[id]", params: { id: t.id } })}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
