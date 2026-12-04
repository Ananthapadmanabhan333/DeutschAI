import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { ExamNotice, STATUS_LABELS } from "@/components/exams/exam-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterChip } from "@/components/ui/filter-chip";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { useOffline } from "@/lib/offline/sync";
import {
  useExamBlueprints,
  useExamPapers,
  useExamPlan,
  useExamReadiness,
  useSetExamPlan,
} from "@/lib/queries";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Exam preparation (phase 13 on mobile): the plan, readiness and the practice papers. */
export default function ExamsScreen() {
  const offline = useOffline();
  const plan = useExamPlan();
  const blueprints = useExamBlueprints();
  const readiness = useExamReadiness();
  const blueprintId = plan.data?.blueprint_id ?? undefined;
  const papers = useExamPapers(blueprintId);
  const blueprint = blueprints.data?.find((b) => b.id === blueprintId);

  return (
    <Screen
      edgeTop
      refreshing={plan.isRefetching}
      onRefresh={() => {
        void plan.refetch();
        void readiness.refetch();
        void papers.refetch();
      }}
    >
      <Text variant="title">Exams</Text>
      <ExamNotice />
      {offline && (
        <Text variant="muted">
          Mock exams need a connection: the server keeps the time so it stays fair.
        </Text>
      )}
      {plan.isPending || blueprints.isPending ? (
        <Skeleton className="h-40" />
      ) : plan.isError || blueprints.isError ? (
        <ErrorView error={plan.error ?? blueprints.error} onRetry={() => void plan.refetch()} />
      ) : (
        <>
          <PlanCard
            key={`${plan.data.blueprint_id}-${plan.data.exam_date}`}
            plan={plan.data}
            blueprints={blueprints.data}
          />
          {readiness.data && readiness.data.modules.length > 0 && (
            <View className="gap-3">
              <Text variant="heading" className="text-lg">
                Readiness
              </Text>
              <List>
                {readiness.data.modules.map((m, i) => (
                  <ListRow
                    key={m.key}
                    first={i === 0}
                    title={m.title}
                    description={`${STATUS_LABELS[m.status]} · practice estimate · pass mark ${m.target_percent}%${m.gaps[0] ? ` · weakest: ${m.gaps[0].title} ${m.gaps[0].percent}%` : ""}`}
                    trailing={
                      m.latest_percent !== null && m.latest_percent !== undefined
                        ? `${m.latest_percent}%`
                        : "–"
                    }
                  />
                ))}
              </List>
            </View>
          )}
          {blueprint && (
            <View className="gap-3">
              <Text variant="heading" className="text-lg">
                {blueprint.short_name} practice papers
              </Text>
              {papers.data?.length ? (
                <PapersList papers={papers.data} minutes={blueprint.total_minutes} />
              ) : (
                <Text variant="muted">
                  No {blueprint.short_name} practice paper yet. Practise its writing and speaking
                  under Practice.
                </Text>
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function PapersList({
  papers,
  minutes,
}: {
  papers: NonNullable<ReturnType<typeof useExamPapers>["data"]>;
  minutes: number;
}) {
  const router = useRouter();
  return (
    <List>
      {papers.map((p, i) => (
        <ListRow
          key={p.id}
          first={i === 0}
          title={p.title}
          description={`${minutes} minutes${p.synthetic_voices ? " · computer voices in listening" : ""} · ${
            p.mocks_taken ? `taken ${p.mocks_taken}×` : "not taken yet"
          }`}
          onPress={() => router.push({ pathname: "/exams/paper/[id]", params: { id: p.id } })}
        />
      ))}
    </List>
  );
}

function PlanCard({
  plan,
  blueprints,
}: {
  plan: NonNullable<ReturnType<typeof useExamPlan>["data"]>;
  blueprints: NonNullable<ReturnType<typeof useExamBlueprints>["data"]>;
}) {
  const toast = useToast();
  const save = useSetExamPlan();
  const [format, setFormat] = useState(plan.blueprint_id ?? plan.suggested_blueprint_id ?? "");
  const [date, setDate] = useState(plan.exam_date ?? "");
  const dateOk = date === "" || DATE.test(date);
  const days = plan.days_left;
  return (
    <Card className="gap-4">
      <Text variant="subheading">
        {plan.short_name ? `Preparing for ${plan.short_name}` : "Which exam are you preparing for?"}
      </Text>
      {plan.phase === "sprint" && days !== null && days !== undefined && (
        <Text variant="body">
          {days} days to go: exam sprint. One timed mock a week and your weakest part.
        </Text>
      )}
      {plan.phase === "final_days" && (
        <Text variant="body">Almost there. Keep it light: review and rest.</Text>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {blueprints.map((b) => (
          <FilterChip
            key={b.id}
            label={b.short_name}
            active={format === b.id}
            onPress={() => setFormat(b.id)}
          />
        ))}
      </ScrollView>
      <TextField
        label="Exam date (YYYY-MM-DD, optional)"
        value={date}
        onChangeText={setDate}
        keyboardType="numbers-and-punctuation"
        error={dateOk ? undefined : "Write the date as 2027-03-15."}
      />
      <Button
        label="Save my exam plan"
        disabled={!format || !dateOk}
        loading={save.isPending}
        onPress={() =>
          save.mutate(
            { blueprint_id: format, exam_date: date || null, focus_modules: plan.focus_modules },
            {
              onSuccess: () => toast("Exam plan saved", "success"),
              onError: (e) => toast(errorMessage(e), "error"),
            },
          )
        }
      />
    </Card>
  );
}
