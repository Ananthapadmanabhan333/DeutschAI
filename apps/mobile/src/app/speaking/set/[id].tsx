import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Recorder } from "@/components/audio/recorder";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { submitSentence, useSentenceSets, type SpeechAttempt } from "@/lib/queries";

/** Read each sentence aloud; it is recognised and each word scored for clarity. */
export default function SentenceSetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sets = useSentenceSets();
  const [results, setResults] = useState<Record<number, SpeechAttempt | string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  if (sets.isPending)
    return <LoadingView label="Loading the sentences" className="flex-1 bg-background" />;
  const set = sets.data?.find((s) => s.id === id);
  if (!set)
    return (
      <Screen>
        <ErrorView error={sets.error ?? new Error("This set isn't available.")} />
      </Screen>
    );
  return (
    <Screen>
      <FeaturePaused feature="speaking" />
      <Stack.Screen options={{ title: set.title }} />
      <Text variant="muted">{set.focus}</Text>
      {set.sentences.map((sentence, index) => {
        const r = results[index];
        return (
          <Card key={index} className="gap-3">
            <Text variant="heading" accessibilityLanguage="de-DE">
              {sentence}
            </Text>
            <Recorder
              maxSeconds={15}
              busy={busy === index}
              onRecorded={async (uri) => {
                setBusy(index);
                try {
                  const attempt = await submitSentence(set.id, index, uri);
                  setResults((all) => ({ ...all, [index]: attempt }));
                } catch (e) {
                  setResults((all) => ({ ...all, [index]: errorMessage(e) }));
                } finally {
                  setBusy(null);
                }
              }}
            />
            {typeof r === "string" && (
              <Text variant="body" className="text-destructive">
                {r}
              </Text>
            )}
            {r && typeof r !== "string" && (
              <View accessibilityLiveRegion="polite" className="gap-1">
                {r.outcome === "scored" ? (
                  <Text variant="subheading">Clarity {r.clarity_percent}%</Text>
                ) : (
                  <Text variant="subheading">
                    {r.hint ?? "Try again a little closer to the phone."}
                  </Text>
                )}
                <Text variant="muted">Heard: {r.transcript || "nothing clear"}</Text>
                {r.words
                  ?.filter((w) => w.status !== "clear")
                  .map((w, i) => (
                    <Text key={i} variant="muted">
                      {w.word}:{" "}
                      {w.status === "missing"
                        ? "not heard"
                        : w.status === "unsure"
                          ? "unclear"
                          : `heard "${w.heard}"`}
                    </Text>
                  ))}
              </View>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}
