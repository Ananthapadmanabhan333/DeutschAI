import { useState } from "react";
import { View } from "react-native";

import { WordRow } from "@/components/learning/word-row";
import { Button } from "@/components/ui/button";
import { List } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { useAddCards, useVocabulary } from "@/lib/queries";

/** Look up words in German or English and add them to your reviews. */
export default function VocabularyScreen() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const words = useVocabulary(q.trim());
  const add = useAddCards();
  const items = words.data?.items ?? [];
  return (
    <Screen>
      <TextField
        label="Search words"
        value={q}
        onChangeText={setQ}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Haus, to go, schön…"
      />
      {words.isPending ? (
        <Skeleton className="h-60" />
      ) : words.isError ? (
        <ErrorView error={words.error} onRetry={() => void words.refetch()} />
      ) : items.length === 0 ? (
        <Text variant="muted">No words match.</Text>
      ) : (
        <View className="gap-3">
          <List>
            {items.map((w, i) => (
              <WordRow key={w.id} word={w} first={i === 0} />
            ))}
          </List>
          <Button
            label={`Add these ${items.length} words to my reviews`}
            variant="outline"
            loading={add.isPending}
            onPress={() =>
              add.mutate(
                items.map((w) => w.id),
                {
                  onSuccess: (r) => toast(`${r.added} added to your reviews`, "success"),
                  onError: (e) => toast(errorMessage(e), "error"),
                },
              )
            }
          />
        </View>
      )}
    </Screen>
  );
}
