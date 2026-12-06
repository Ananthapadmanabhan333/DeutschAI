import { mistakeCategoryLabels } from "@deutschai/domain";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Bell, BookOpen, ListRestart } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { ContinueCard } from "@/components/continue-card";
import { GoalCard } from "@/components/goal-card";
import { ExamCountdownCard } from "@/components/motivation/exam-countdown";
import { TodayCard } from "@/components/motivation/today-card";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import {
  useCourses,
  useLessonProgress,
  useMe,
  useMistakeSummary,
  useUnreadCount,
} from "@/lib/queries";
import { ConsentPrompt } from "@/components/analytics/consent";

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

export default function HomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const profile = me.data?.profile;
  const courses = useCourses(profile?.target_level ?? undefined, 3);
  const summary = useMistakeSummary();
  const progress = useLessonProgress();
  const unread = useUnreadCount();
  const refreshing = courses.isRefetching || summary.isRefetching;
  if (!profile) return null;

  const open = (summary.data ?? [])
    .filter((s) => s.unresolved > 0)
    .sort((a, b) => b.unresolved - a.unresolved);
  const unreadLabel = unread.data?.count
    ? `Notifications, ${unread.data.count}${unread.data.more ? " or more" : ""} unread`
    : "Notifications";

  return (
    <Screen
      edgeTop
      refreshing={refreshing}
      onRefresh={() => {
        void courses.refetch();
        void summary.refetch();
        void progress.refetch();
        void unread.refetch();
        void queryClient.invalidateQueries({ queryKey: ["motivation"] });
        void queryClient.invalidateQueries({ queryKey: ["exams"] });
      }}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text variant="title">
            {profile.display_name ? `${greeting()}, ${profile.display_name}!` : `${greeting()}!`}
          </Text>
          <Text variant="muted">Continue your German where you left off.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unreadLabel}
          onPress={() => router.push("/notifications")}
          className="h-11 w-11 items-center justify-center rounded-full border border-border bg-card"
        >
          <Icon as={Bell} />
          {Boolean(unread.data?.count) && (
            <View className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-primary" />
          )}
        </Pressable>
      </View>

      <ContinueCard />
      <TodayCard />
      <ConsentPrompt />
      <ExamCountdownCard />
      <GoalCard profile={profile} />

      <Section
        title={profile.target_level ? `Courses for ${profile.target_level}` : "Courses"}
        href="/courses"
        linkLabel="All courses"
      >
        {courses.isPending ? (
          <Skeleton className="h-24" />
        ) : courses.isError ? (
          <ErrorView
            error={courses.error}
            onRetry={() => void courses.refetch()}
            retrying={courses.isFetching}
          />
        ) : courses.data.items.length === 0 ? (
          <EmptyView
            icon={BookOpen}
            title={
              profile.target_level ? `No ${profile.target_level} courses yet` : "No courses yet"
            }
            description="Courses appear here as soon as they're published. Browse every level in the meantime."
            action={
              <Button
                label="Browse all courses"
                variant="outline"
                size="sm"
                onPress={() => router.push("/courses")}
              />
            }
          />
        ) : (
          <List>
            {courses.data.items.map((course, index) => (
              <ListRow
                key={course.id}
                first={index === 0}
                leading={course.cefr_level}
                title={course.title}
                onPress={() => router.push(`/course/${course.id}`)}
              />
            ))}
          </List>
        )}
      </Section>

      <Section title="Mistakes to review" href="/mistakes" linkLabel="All mistakes">
        {summary.isPending ? (
          <Skeleton className="h-24" />
        ) : summary.isError ? (
          <ErrorView
            error={summary.error}
            onRetry={() => void summary.refetch()}
            retrying={summary.isFetching}
          />
        ) : open.length === 0 ? (
          <EmptyView
            icon={ListRestart}
            title="Nothing to review"
            description="When you get an answer wrong in an exercise, it's saved here by type, so you can see what you repeat."
          />
        ) : (
          <List>
            {open.slice(0, 4).map((item, index) => (
              <ListRow
                key={item.category}
                first={index === 0}
                title={mistakeCategoryLabels[item.category] ?? item.category}
                trailing={`${item.unresolved} to review`}
                onPress={() =>
                  router.push({ pathname: "/mistakes", params: { category: item.category } })
                }
              />
            ))}
          </List>
        )}
      </Section>

      {progress.data && progress.data.items.length > 0 && (
        <Section title="Your lessons">
          <View className="flex-row gap-3">
            <Card className="flex-1">
              <Text variant="muted">In progress</Text>
              <Text variant="title">
                {progress.data.items.filter((p) => p.status !== "completed").length}
              </Text>
            </Card>
            <Card className="flex-1">
              <Text variant="muted">Completed</Text>
              <Text variant="title">
                {progress.data.items.filter((p) => p.status === "completed").length}
              </Text>
            </Card>
          </View>
        </Section>
      )}
    </Screen>
  );
}
