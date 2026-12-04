import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { QuizPlayer } from "@/components/learning/quiz-player";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useGrammarTopic } from "@/lib/queries";

/** One grammar topic: the explanation, examples and its practice drill. */
export default function GrammarTopicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const topic = useGrammarTopic(id);
  if (topic.isPending)
    return <LoadingView label="Loading the topic" className="flex-1 bg-background" />;
  if (topic.isError)
    return (
      <Screen>
        <ErrorView error={topic.error} onRetry={() => void topic.refetch()} />
      </Screen>
    );
  const t = topic.data;
  return (
    <Screen>
      <Stack.Screen options={{ title: t.cefr_level }} />
      <Text variant="title">{t.title}</Text>
      <Text variant="body" className="text-lg leading-7">
        {t.summary.en}
      </Text>
      {(t.explanation.en ?? "").split(/\n{2,}/).map((p, i) => (
        <Text key={i} variant="body" className="leading-7">
          {p.trim()}
        </Text>
      ))}
      {t.examples.length > 0 && (
        <View className="gap-3">
          <Text variant="heading">Examples</Text>
          {t.examples.map((e, i) => (
            <View key={i} className="gap-1 border-l-2 border-primary pl-4">
              <Text variant="subheading" accessibilityLanguage="de-DE">
                {String(e.german ?? e.de ?? "")}
              </Text>
              <Text variant="muted">
                {String((e.translations as Record<string, string> | undefined)?.en ?? e.en ?? "")}
              </Text>
            </View>
          ))}
        </View>
      )}
      {t.exercises.map((ex) => (
        <View key={ex.id} className="gap-3">
          <Text variant="heading">Practice</Text>
          <QuizPlayer exerciseId={ex.id} />
        </View>
      ))}
    </Screen>
  );
}
