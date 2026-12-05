import { phaseText, whenText } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { View } from "react-native";

import { STATUS_LABELS } from "@/components/exams/exam-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Text } from "@/components/ui/text";
import { appRoute } from "@/lib/app-route";
import { useExamPlan, useExamReadiness, useRecommendations } from "@/lib/queries";

/** The exam countdown (PRD GAM-FR-03): days to the exam, the phase, readiness per module and
 * today's tasks. Shown only while an exam date lies ahead. */
export function ExamCountdownCard() {
  const router = useRouter();
  const plan = useExamPlan();
  const readiness = useExamReadiness();
  const recs = useRecommendations();
  const p = plan.data;
  if (!p?.exam_date || p.days_left === null || p.days_left === undefined || p.days_left < 0)
    return null;
  const tasks = (recs.data ?? []).slice(0, 3);
  return (
    <Card className="gap-3 p-5">
      <Text variant="heading">
        {p.short_name ?? "Your exam"} {whenText(p.days_left)}
      </Text>
      {phaseText(p) && <Text variant="muted">{phaseText(p)}</Text>}
      {readiness.data && readiness.data.modules.length > 0 && (
        <View className="flex-row flex-wrap gap-2">
          {readiness.data.modules.map((m) => (
            <Text
              key={m.key}
              variant="label"
              className="rounded-full border border-border px-3 py-1"
            >
              {m.title}: {STATUS_LABELS[m.status]}
            </Text>
          ))}
        </View>
      )}
      {tasks.length > 0 && (
        <View className="gap-2">
          <Text variant="subheading">Today&apos;s tasks</Text>
          <List>
            {tasks.map((r, i) => (
              <ListRow
                key={`${r.kind}-${i}`}
                first={i === 0}
                title={r.title}
                description={r.reason}
                onPress={() => {
                  const path = appRoute(r.href);
                  if (path) router.push(path as never);
                }}
              />
            ))}
          </List>
        </View>
      )}
      <Button
        label="Exam preparation"
        variant="outline"
        size="sm"
        className="self-start"
        onPress={() => router.push("/exams")}
      />
    </Card>
  );
}
