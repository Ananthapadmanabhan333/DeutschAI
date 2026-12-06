import { useRouter } from "expo-router";
import { View } from "react-native";

import { useLesson, useLessonProgress } from "@/lib/queries";

import { Button } from "./ui/button";
import { Text } from "./ui/text";

/**
 * The emerald "Continue learning" card on Home, as on the web dashboard: the lesson worked on
 * last, or the one after the last completed lesson. Hidden until the learner has started one.
 */
export function ContinueCard() {
  const router = useRouter();
  const progress = useLessonProgress();
  const last = [...(progress.data?.items ?? [])].sort((a, b) =>
    b.last_activity_at.localeCompare(a.last_activity_at),
  )[0];
  const lesson = useLesson(last?.lesson_id ?? "", Boolean(last));
  if (!last || !lesson.data) return null;
  const finished = last.status === "completed";
  const target = finished ? lesson.data.next_lesson_id : lesson.data.id;
  if (!target) return null; // the course is done; its page says so
  return (
    <View className="gap-3 rounded-3xl bg-sidebar p-5">
      <Text variant="heading" className="text-2xl text-sidebar-foreground">
        Continue learning
      </Text>
      <View className="gap-1">
        <Text variant="muted" className="text-sidebar-muted-foreground">
          {lesson.data.course_title}
        </Text>
        <Text variant="subheading" className="font-heading text-xl text-sidebar-foreground">
          {finished ? `Next after “${lesson.data.title}”` : lesson.data.title}
        </Text>
      </View>
      <Button
        label={finished ? "Start the next lesson" : "Continue lesson"}
        variant="stamp"
        onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: target } })}
        className="self-start"
      />
    </View>
  );
}
