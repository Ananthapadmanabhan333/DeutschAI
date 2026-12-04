import { useLocalSearchParams, useRouter } from "expo-router";
import { Platform, View } from "react-native";

import { DownloadButton } from "@/components/download-button";
import { Button } from "@/components/ui/button";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useCourse, useLessonProgress } from "@/lib/queries";

/** A published course's modules and lessons. */
export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const course = useCourse(id);
  const progress = useLessonProgress();
  if (course.isPending)
    return <LoadingView label="Loading the course" className="flex-1 bg-background" />;
  if (course.isError) {
    return (
      <Screen>
        <ErrorView
          title="This course didn't load"
          error={course.error}
          onRetry={() => void course.refetch()}
          retrying={course.isFetching}
        />
      </Screen>
    );
  }
  const { data } = course;
  const status = new Map((progress.data?.items ?? []).map((p) => [p.lesson_id, p.status]));
  const lessons = data.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => status.get(l.id) === "completed").length;
  const next = lessons.find((l) => status.get(l.id) !== "completed");
  const open = (lessonId: string) =>
    router.push({ pathname: "/lesson/[id]", params: { id: lessonId } });
  return (
    <Screen>
      <View className="gap-2">
        <Text variant="label" className="font-heading text-muted-foreground">
          {data.cefr_level}
        </Text>
        <Text variant="title">{data.title}</Text>
        {data.description && (
          <Text variant="muted" className="text-base">
            {data.description}
          </Text>
        )}
        <Text variant="muted">
          {done} of {lessons.length} lessons completed
        </Text>
      </View>
      {next && (
        <Button
          label={done === 0 ? "Start the course" : "Continue"}
          onPress={() => open(next.id)}
        />
      )}
      {data.modules.length === 0 ? (
        <Text variant="muted">This course has no published modules yet.</Text>
      ) : (
        data.modules.map((module) => (
          <View key={module.id} className="gap-3">
            <Text variant="heading" className="text-lg">
              {module.title}
            </Text>
            {Platform.OS !== "web" && <DownloadButton moduleId={module.id} title={module.title} />}
            <List>
              {module.lessons.map((lesson, index) => (
                <ListRow
                  key={lesson.id}
                  first={index === 0}
                  title={lesson.title}
                  description={lesson.objective ?? undefined}
                  trailing={
                    status.get(lesson.id) === "completed"
                      ? "Done"
                      : `${lesson.estimated_minutes} min`
                  }
                  onPress={() => open(lesson.id)}
                  accessibilityHint="Opens the lesson"
                />
              ))}
            </List>
          </View>
        ))
      )}
    </Screen>
  );
}
