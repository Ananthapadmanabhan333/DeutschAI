import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Clock } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { ExamNotice, points } from "@/components/exams/exam-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { startExamAttempt, useExamBlueprints, useExamPapers, useExamPlan } from "@/lib/queries";

const TASK_NAMES: Record<string, string> = { writing: "Write a text", speaking: "Speak" };

/** A paper: start a timed mock, or practise one part without a clock. */
export default function PaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const papers = useExamPapers();
  const blueprints = useExamBlueprints();
  const plan = useExamPlan();
  const [starting, setStarting] = useState<string | null>(null);
  if (papers.isPending || blueprints.isPending)
    return <LoadingView label="Loading the paper" className="flex-1 bg-background" />;
  const paper = papers.data?.find((p) => p.id === id);
  const blueprint = blueprints.data?.find((b) => b.id === paper?.blueprint_id);
  if (!paper || !blueprint)
    return (
      <Screen>
        <ErrorView
          error={papers.error ?? blueprints.error ?? new Error("This paper isn't available.")}
        />
      </Screen>
    );
  const focus =
    plan.data?.blueprint_id === blueprint.id && plan.data.focus_modules.length
      ? plan.data.focus_modules
      : null;
  const mockModules = focus ?? blueprint.modules.map((m) => m.key);
  const mockMinutes = blueprint.blocks
    .filter((b) => b.modules.some((m) => mockModules.includes(m)))
    .reduce((sum, b) => sum + b.minutes, 0);

  async function start(key: string, body: Parameters<typeof startExamAttempt>[0]) {
    setStarting(key);
    try {
      const attempt = await startExamAttempt(body);
      router.replace({ pathname: "/exams/attempt/[id]", params: { id: attempt.id } });
    } catch (e) {
      toast(errorMessage(e), "error");
      setStarting(null);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: paper.title }} />
      <Text variant="muted">
        An original DeutschAI paper in the {blueprint.short_name} format. Its texts and items are
        not from any official exam.
      </Text>
      <ExamNotice />
      <Card className="gap-3">
        <Text variant="subheading">Timed mock exam</Text>
        <Text variant="body">
          {focus
            ? `• Your plan focuses on ${focus.join(", ")}: the mock includes only those (${mockMinutes} minutes).`
            : `• All ${blueprint.blocks.length} timed parts, ${mockMinutes} minutes in all, in the exam's order.`}
        </Text>
        <Text variant="body">
          • Each part&apos;s clock starts when you start it and keeps running if you close the app.
        </Text>
        <Text variant="body">
          • Listening texts play as often as in the exam, without pausing or skipping back.
        </Text>
        <Text variant="body">
          • Speaking needs your microphone and consent to voice processing.
        </Text>
        {paper.synthetic_voices && (
          <Text variant="body">• The listening texts are read by computer-generated voices.</Text>
        )}
        {paper.mocks_taken > 0 && (
          <Text variant="body">
            • You have taken this paper before; a repeat doesn&apos;t count for your readiness.
          </Text>
        )}
        <Button
          icon={Clock}
          label="Start the mock exam"
          loading={starting === "mock"}
          disabled={starting !== null}
          onPress={() =>
            void start("mock", { paper_id: paper.id, mode: "mock", modules: focus ?? undefined })
          }
        />
      </Card>
      <View className="gap-1">
        <Text variant="heading" className="text-lg">
          Practise one part
        </Text>
        <Text variant="muted">
          No timer and no play limit. When you check your answers you see the right ones, why, and
          the transcripts.
        </Text>
      </View>
      {blueprint.modules.map((m) => (
        <View key={m.key} className="gap-2">
          <Text variant="subheading">{m.title}</Text>
          {m.parts.map((p) => {
            const key = `${m.key}.${p.key}`;
            return (
              <Card key={p.key} className="gap-2">
                <Text variant="body" className="font-medium">
                  {p.title}
                  {paper.practised_parts.includes(key) ? "  (practised)" : ""}
                </Text>
                <Text variant="muted">{p.description}</Text>
                <Text variant="caption">
                  {TASK_NAMES[p.task] ?? `${p.items} items`}, {points(p.max_points)} points
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  label="Practise"
                  accessibilityLabel={`Practise ${m.title} ${p.title}`}
                  loading={starting === key}
                  disabled={starting !== null}
                  onPress={() =>
                    void start(key, {
                      paper_id: paper.id,
                      mode: "practice",
                      module_key: m.key,
                      part_key: p.key,
                    })
                  }
                />
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
