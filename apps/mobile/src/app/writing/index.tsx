import { useRouter } from "expo-router";

import { List, ListRow } from "@/components/ui/list";
import { FeaturePaused } from "@/components/feature-paused";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useWritingTasks } from "@/lib/queries";

const EXAM: Record<string, string> = {
  general: "Everyday",
  goethe: "Goethe-style",
  telc: "telc-style",
  testdaf: "TestDaF-style",
  osd: "ÖSD-style",
};

/** Writing tasks, scored by AI on DeutschAI's own exam-style rubrics (practice scores). */
export default function WritingScreen() {
  const router = useRouter();
  const tasks = useWritingTasks();
  return (
    <Screen>
      <FeaturePaused feature="writing" />
      <Text variant="muted">
        Scores are practice scores on DeutschAI&apos;s own rubrics, given by AI. They are not exam
        results.
      </Text>
      {tasks.isPending ? (
        <Skeleton className="h-60" />
      ) : tasks.isError ? (
        <ErrorView error={tasks.error} onRetry={() => void tasks.refetch()} />
      ) : (
        <List>
          {tasks.data.map((t, i) => (
            <ListRow
              key={t.id}
              first={i === 0}
              leading={t.level}
              title={t.title}
              description={`${EXAM[t.exam] ?? t.exam} · ${t.min_words}–${t.max_words} words`}
              onPress={() =>
                router.push({ pathname: "/writing/[taskId]", params: { taskId: t.id } })
              }
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
