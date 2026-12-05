import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Recorder } from "@/components/audio/recorder";
import { ReportButton } from "@/components/report-button";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { submitTaskAnswer, useSpeakingTasks, type SpeechAttempt } from "@/lib/queries";

/** Answer a speaking task out loud; AI feedback on each point, with unclear words left alone. */
export default function SpeakingTaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tasks = useSpeakingTasks();
  const [result, setResult] = useState<SpeechAttempt | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (tasks.isPending)
    return <LoadingView label="Loading the task" className="flex-1 bg-background" />;
  const task = tasks.data?.find((t) => t.id === id);
  if (!task)
    return (
      <Screen>
        <ErrorView error={tasks.error ?? new Error("This task isn't available.")} />
      </Screen>
    );
  const feedback = result?.feedback;
  return (
    <Screen>
      <FeaturePaused feature="speaking" />
      <Stack.Screen options={{ title: task.title }} />
      <Card className="gap-2">
        <Text variant="heading" accessibilityLanguage="de-DE">
          {task.prompt_de}
        </Text>
        <Text variant="muted">{task.instructions}</Text>
        <View className="flex-row flex-wrap gap-2">
          {task.content_points.map((p) => (
            <Text key={p} variant="label" className="rounded-md border border-border px-2 py-1">
              {p}
            </Text>
          ))}
        </View>
      </Card>
      <Recorder
        maxSeconds={task.max_seconds}
        busy={busy}
        label="Record my answer"
        onRecorded={async (uri) => {
          setBusy(true);
          setProblem(null);
          try {
            setResult(await submitTaskAnswer(task.id, uri));
          } catch (e) {
            setProblem(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      />
      {busy && <Text variant="muted">Listening to your answer…</Text>}
      {problem && (
        <Text variant="body" accessibilityRole="alert" className="text-destructive">
          {problem}
        </Text>
      )}
      {result && (
        <Card className="gap-2" accessibilityLiveRegion="polite">
          <Text variant="muted">Heard: {result.transcript || "nothing clear"}</Text>
          {feedback ? (
            <>
              <Text variant="body">{feedback.summary}</Text>
              {feedback.content_points.map((p) => (
                <Text key={p.point} variant="body">
                  {p.status === "covered" ? "✓" : p.status === "partly" ? "~" : "✗"} {p.point}:{" "}
                  {p.note}
                </Text>
              ))}
              {feedback.corrections.map((c, i) => (
                <Text key={i} variant="body" accessibilityLanguage="de-DE">
                  {c.wrong} → {c.right}
                </Text>
              ))}
              <Text variant="subheading">A natural answer</Text>
              <Text variant="body" accessibilityLanguage="de-DE">
                {feedback.better_version}
              </Text>
              <Text variant="caption">Feedback is AI-generated.</Text>
              <ReportButton feature="speaking" sourceId={result.id} />
            </>
          ) : (
            <Text variant="muted">{result.hint ?? result.note}</Text>
          )}
        </Card>
      )}
    </Screen>
  );
}
