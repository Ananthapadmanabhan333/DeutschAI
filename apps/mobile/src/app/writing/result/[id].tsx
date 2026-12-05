import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { ReportButton } from "@/components/report-button";
import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useWritingSubmission } from "@/lib/queries";

/** A writing result: the practice score, each criterion, corrections and a stronger version. */
export default function WritingResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const result = useWritingSubmission(id);
  if (result.isPending)
    return <LoadingView label="Loading your feedback" className="flex-1 bg-background" />;
  if (result.isError)
    return (
      <Screen>
        <ErrorView error={result.error} onRetry={() => void result.refetch()} />
      </Screen>
    );
  const r = result.data;
  return (
    <Screen>
      <Card className="gap-1">
        <Text variant="display">
          {r.score.points} / {r.score.max_points}
        </Text>
        <Text variant="muted">{r.score.note}</Text>
      </Card>
      <Text variant="body">{r.summary}</Text>
      <List>
        {r.criteria.map((c, i) => (
          <ListRow
            key={c.id}
            first={i === 0}
            title={c.name}
            description={c.justification}
            trailing={`${c.score}/${c.max}`}
          />
        ))}
      </List>
      {r.errors.length > 0 && (
        <View className="gap-2">
          <Text variant="heading" className="text-lg">
            Corrections
          </Text>
          {r.errors.map((e, i) => (
            <Text key={i} variant="body" accessibilityLanguage="de-DE">
              {e.wrong} → {e.right}: <Text variant="muted">{e.explanation}</Text>
            </Text>
          ))}
        </View>
      )}
      <View className="gap-2">
        <Text variant="heading" className="text-lg">
          A stronger version
        </Text>
        <Text variant="body" accessibilityLanguage="de-DE" className="leading-7">
          {r.improved_text}
        </Text>
      </View>
      <Text variant="caption">{r.level_estimate_note} Feedback is AI-generated.</Text>
      <ReportButton feature="writing" sourceId={r.id} />
    </Screen>
  );
}
