import { countWords } from "@deutschai/domain";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { submitWriting, useWritingTasks } from "@/lib/queries";

/** Write the text for a task; it is evaluated on the task's rubric (takes some seconds). */
export default function WritingTaskScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const router = useRouter();
  const tasks = useWritingTasks();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (tasks.isPending)
    return <LoadingView label="Loading the task" className="flex-1 bg-background" />;
  const task = tasks.data?.find((t) => t.id === taskId);
  if (tasks.isError || !task)
    return (
      <Screen>
        <ErrorView error={tasks.error ?? new Error("This task isn't available.")} />
      </Screen>
    );
  const words = countWords(text);
  return (
    <Screen>
      <FeaturePaused feature="writing" />
      <Stack.Screen options={{ title: task.title }} />
      <Card className="gap-2">
        <Text variant="body" accessibilityLanguage="de-DE" className="font-medium">
          {task.prompt_de}
        </Text>
        {task.content_points.map((p) => (
          <Text key={p} variant="body" accessibilityLanguage="de-DE">
            • {p}
          </Text>
        ))}
        <Text variant="muted">
          {task.instructions} {task.min_words}–{task.max_words} words, about {task.minutes} minutes.
        </Text>
      </Card>
      <TextField
        label="Your text"
        value={text}
        onChangeText={setText}
        multiline
        autoCorrect={false}
        spellCheck={false}
        className="min-h-48"
        textAlignVertical="top"
        hint={`${words} ${words === 1 ? "word" : "words"}`}
      />
      {problem && (
        <Text variant="body" accessibilityRole="alert" className="text-destructive">
          {problem}
        </Text>
      )}
      <View className="gap-2">
        <Button
          label={busy ? "Evaluating your text…" : "Get feedback"}
          loading={busy}
          disabled={words < 5}
          onPress={async () => {
            setBusy(true);
            setProblem(null);
            try {
              const result = await submitWriting(task.id, text);
              router.replace({ pathname: "/writing/result/[id]", params: { id: result.id } });
            } catch (e) {
              setProblem(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Text variant="caption">Feedback is written by AI and can contain mistakes.</Text>
      </View>
    </Screen>
  );
}
