import { useRouter } from "expo-router";
import { useState } from "react";
import { Switch, View } from "react-native";

import { Button } from "@/components/ui/button";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import {
  useSentenceSets,
  useSetSpeechConsent,
  useSpeakingTasks,
  useSpeechConsent,
} from "@/lib/queries";

/** Speaking (phase 11 on mobile): consent first, then sounds, repeating and spoken answers. */
export default function SpeakingScreen() {
  const router = useRouter();
  const consent = useSpeechConsent();
  const sets = useSentenceSets();
  const tasks = useSpeakingTasks();
  if (consent.isPending)
    return (
      <Screen>
        <Skeleton className="h-40" />
      </Screen>
    );
  if (consent.isError)
    return (
      <Screen>
        <ErrorView error={consent.error} onRetry={() => void consent.refetch()} />
      </Screen>
    );
  if (!consent.data.processing) return <ConsentCard consent={consent.data} />;
  return (
    <Screen>
      <FeaturePaused feature="speaking" />
      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Sounds and sentences
        </Text>
        <List>
          {(sets.data ?? []).map((s, i) => (
            <ListRow
              key={s.id}
              first={i === 0}
              leading={s.level}
              title={s.title}
              description={s.kind === "pronunciation" ? "Read aloud" : "Listen and repeat"}
              onPress={() => router.push({ pathname: "/speaking/set/[id]", params: { id: s.id } })}
            />
          ))}
        </List>
      </View>
      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Speaking tasks
        </Text>
        <List>
          {(tasks.data ?? []).map((t, i) => (
            <ListRow
              key={t.id}
              first={i === 0}
              leading={t.level}
              title={t.title}
              description={t.instructions}
              onPress={() => router.push({ pathname: "/speaking/task/[id]", params: { id: t.id } })}
            />
          ))}
        </List>
      </View>
    </Screen>
  );
}

function ConsentCard({
  consent,
}: {
  consent: NonNullable<ReturnType<typeof useSpeechConsent>["data"]>;
}) {
  const save = useSetSpeechConsent();
  const [keep, setKeep] = useState(true);
  return (
    <Screen>
      <Card className="gap-3">
        <Text variant="subheading">Before you start speaking</Text>
        {consent.text.map((t) => (
          <Text key={t} variant="body">
            • {t}
          </Text>
        ))}
        <View className="flex-row items-center gap-3">
          <Text variant="body" className="flex-1">
            Keep my recordings for {consent.retention_days} days so I can replay them
          </Text>
          <Switch accessibilityLabel="Keep my recordings" value={keep} onValueChange={setKeep} />
        </View>
        <Button
          label="Allow voice processing"
          loading={save.isPending}
          onPress={() => save.mutate({ processing: true, keep_recordings: keep })}
        />
      </Card>
    </Screen>
  );
}
