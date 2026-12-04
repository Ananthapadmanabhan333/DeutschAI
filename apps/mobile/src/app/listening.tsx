import { useRouter } from "expo-router";

import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useListeningLessons } from "@/lib/queries";

function minutes(ms: number) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}`.trim();
}

/** Listening lessons with native-speaker recordings (phase 12 on mobile). */
export default function ListeningScreen() {
  const router = useRouter();
  const lessons = useListeningLessons();
  return (
    <Screen refreshing={lessons.isRefetching} onRefresh={() => void lessons.refetch()}>
      <Text variant="muted">
        Listen at your own speed, read the transcript after listening, write what you hear.
      </Text>
      {lessons.isPending ? (
        <Skeleton className="h-60" />
      ) : lessons.isError ? (
        <ErrorView error={lessons.error} onRetry={() => void lessons.refetch()} />
      ) : (
        <List>
          {lessons.data.map((l, i) => (
            <ListRow
              key={l.lesson_id}
              first={i === 0}
              leading={l.cefr_level}
              title={l.title}
              description={`${l.recordings} ${l.recordings === 1 ? "recording" : "recordings"}, ${minutes(l.duration_ms)} · ${
                l.lesson_status === "completed"
                  ? "Completed"
                  : `listened to ${l.listened} of ${l.recordings}`
              }`}
              onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: l.lesson_id } })}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
