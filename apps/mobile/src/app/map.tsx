import {
  buildWorld,
  districtSummary,
  type District,
  type World,
  type WorldLevel,
} from "@deutschai/domain";
import { useRouter } from "expo-router";
import { ArrowRight, BookOpen, Check, Lock } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, Text as Span, View } from "react-native";

import { Enter, ProgressFill } from "@/components/motion/enter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { FlatMap } from "@/components/world/flat-map";
import { useCourseDetails, useCourses, useLessonProgress, useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";

/**
 * The learning map (animation stage 9): the five districts from A1 to C1 on a path, opened by
 * the learner's own course progress with the same rule as the web map (`buildWorld` in
 * @deutschai/domain), and the chosen district's courses with the next lesson in each. The
 * district list is the control; the map above it is a picture that can also be tapped.
 */
export default function MapScreen() {
  const me = useMe();
  const courses = useCourses(undefined, 50);
  const ids = courses.data?.items.map((course) => course.id) ?? [];
  const details = useCourseDetails(ids);
  const progress = useLessonProgress();

  const detailKey = details.map((d) => d.dataUpdatedAt).join();
  const world = useMemo<World | null>(() => {
    if (!courses.data || !progress.data) return null;
    const completed = new Set(
      progress.data.items.filter((p) => p.status === "completed").map((p) => p.lesson_id),
    );
    return buildWorld({
      currentLevel: me.data?.profile?.current_level,
      completed,
      courses: courses.data.items.map((course, index) => {
        const detail = details[index]?.data;
        return {
          id: course.id,
          title: course.title,
          level: course.cefr_level,
          lessons: detail
            ? detail.modules.flatMap((m) => m.lessons).map(({ id, title }) => ({ id, title }))
            : null,
        };
      }),
    });
    // `details` is a new array every render; its update times say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses.data, progress.data, me.data, detailKey]);

  const [chosen, setChosen] = useState<WorldLevel | null>(null);
  const error = courses.error ?? progress.error;
  const refresh = () => {
    void courses.refetch();
    void progress.refetch();
  };

  if (error && !world)
    return (
      <Screen>
        <ErrorView
          title="The map didn't load"
          error={error}
          onRetry={refresh}
          retrying={courses.isFetching || progress.isFetching}
        />
      </Screen>
    );
  if (!world)
    return (
      <Screen>
        <View accessibilityLabel="Loading your map" className="gap-4">
          <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
          <Skeleton className="h-64" />
        </View>
      </Screen>
    );

  const level = chosen ?? world.focus;
  const district = world.districts.find((d) => d.level === level)!;

  return (
    <Screen refreshing={courses.isRefetching} onRefresh={refresh}>
      <Enter index={0} className="gap-1">
        <Text variant="muted" className="text-base">
          Five districts from A1 to C1. Each one opens with your progress in the level before it.
        </Text>
      </Enter>
      <Enter index={1}>
        <FlatMap districts={world.districts} chosen={level} onChoose={setChosen} />
      </Enter>
      <Enter index={2}>
        <DistrictList districts={world.districts} chosen={level} onChoose={setChosen} />
      </Enter>
      {/* One entrance per screen, as on the web: choosing a district swaps the panel at once. */}
      <Enter index={3}>
        <DistrictPanel district={district} />
      </Enter>
    </Screen>
  );
}

function DistrictList({
  districts,
  chosen,
  onChoose,
}: {
  districts: District[];
  chosen: WorldLevel;
  onChoose: (level: WorldLevel) => void;
}) {
  return (
    <View accessibilityLabel="Districts, A1 to C1" className="gap-2">
      {districts.map((d) => {
        const isChosen = d.level === chosen;
        return (
          <Pressable
            key={d.level}
            accessibilityRole="button"
            accessibilityLabel={districtSummary(d)}
            accessibilityState={{ selected: isChosen }}
            onPress={() => onChoose(d.level)}
            className={cn(
              "min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card p-2.5 active:opacity-80",
              isChosen && "border-primary",
            )}
          >
            <View
              className={cn(
                "size-10 items-center justify-center rounded-full",
                d.state === "locked"
                  ? "bg-muted"
                  : d.state === "done"
                    ? "bg-primary"
                    : "bg-stamp/30",
              )}
            >
              <Text
                variant="label"
                className={cn(
                  "font-heading text-base",
                  d.state === "locked" && "text-muted-foreground",
                  d.state === "done" && "text-primary-foreground",
                )}
              >
                {d.level}
              </Text>
            </View>
            <View className="flex-1 gap-1">
              <Text variant="body" className="font-medium">
                <Span className="text-muted-foreground">{d.article}</Span> {d.noun}
              </Text>
              {d.lessons > 0 ? (
                <ProgressFill
                  value={d.done / d.lessons}
                  tone={d.state === "locked" ? "muted" : "primary"}
                />
              ) : (
                <Text variant="caption">No courses yet</Text>
              )}
            </View>
            {d.state === "locked" ? (
              <Icon as={Lock} size={16} color="mutedForeground" />
            ) : d.state === "done" ? (
              <Icon as={Check} size={16} color="primary" />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function DistrictPanel({ district }: { district: District }) {
  const router = useRouter();
  const locked = district.state === "locked";
  const openLesson = (id: string) => router.push({ pathname: "/lesson/[id]", params: { id } });
  return (
    <Card className="gap-4 p-5">
      <View className="gap-1">
        <Text variant="caption">
          {district.level} · the {district.english}
        </Text>
        <Text variant="heading">
          <Span className="text-muted-foreground">{district.article}</Span> {district.noun}
        </Text>
        <Text variant="muted">
          {district.scene.charAt(0).toUpperCase() + district.scene.slice(1)}.
        </Text>
        {district.lessons > 0 && (
          <Text variant="muted">
            {district.done} of {district.lessons} lessons completed
          </Text>
        )}
      </View>

      {locked && district.opensWhen && (
        <View className="flex-row gap-2 rounded-xl bg-muted p-3">
          <Icon as={Lock} size={16} color="mutedForeground" />
          <Text variant="body" className="flex-1 text-sm">
            {district.opensWhen}
          </Text>
        </View>
      )}

      {district.courses.length === 0 ? (
        <EmptyView
          icon={BookOpen}
          title={`No ${district.level} course yet`}
          description="Courses appear here once teachers have written and reviewed them."
        />
      ) : (
        <View accessibilityLabel={`${district.level} courses`} className="gap-3">
          {district.courses.map((course) => (
            <View key={course.id} className="gap-2 rounded-xl border border-border p-3.5">
              <View className="flex-row items-baseline justify-between gap-3">
                <Pressable
                  accessibilityRole="link"
                  accessibilityHint="Shows the modules and lessons"
                  onPress={() => router.push(`/course/${course.id}`)}
                  className="min-h-11 flex-1 justify-center"
                >
                  <Text variant="body" className="font-medium">
                    {course.title}
                  </Text>
                </Pressable>
                <Text variant="caption">
                  {course.loading ? "…" : `${course.done} of ${course.lessons}`}
                </Text>
              </View>
              {course.loading ? (
                <Skeleton className="h-2" />
              ) : (
                <ProgressFill value={course.lessons ? course.done / course.lessons : 0} />
              )}
              {!locked && course.next && (
                <Button
                  size="sm"
                  icon={ArrowRight}
                  className="self-start"
                  label={`${course.done > 0 ? "Continue" : "Start"}: ${course.next.title}`}
                  onPress={() => openLesson(course.next!.id)}
                />
              )}
              {!course.loading && course.lessons > 0 && !course.next && (
                <View className="flex-row items-center gap-1.5">
                  <Icon as={Check} size={16} color="primary" />
                  <Text variant="label" className="text-primary">
                    Finished
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
