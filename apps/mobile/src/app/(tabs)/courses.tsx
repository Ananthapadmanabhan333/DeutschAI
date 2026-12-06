import { cefrLevels, type CefrLevel } from "@deutschai/design-tokens";
import { useRouter } from "expo-router";
import { BookOpen } from "lucide-react-native";
import { useState } from "react";
import { ScrollView } from "react-native";

import { Button } from "@/components/ui/button";
import { FilterChip } from "@/components/ui/filter-chip";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useCourses } from "@/lib/queries";

const ALL = "all";

export default function CoursesScreen() {
  const router = useRouter();
  const [level, setLevel] = useState<CefrLevel | typeof ALL>(ALL);
  const courses = useCourses(level === ALL ? undefined : level, 50);
  return (
    <Screen edgeTop refreshing={courses.isRefetching} onRefresh={() => void courses.refetch()}>
      <Text variant="title">Learn</Text>
      <List>
        <ListRow
          first
          title="Learning map"
          description="Five districts, A1 to C1, opened by your progress"
          onPress={() => router.push("/map")}
        />
        <ListRow
          title="Grammar"
          description="Topics with explanations and drills"
          onPress={() => router.push("/grammar")}
        />
        <ListRow
          title="Vocabulary"
          description="Look up words, add them to reviews"
          onPress={() => router.push("/vocabulary")}
        />
        <ListRow
          title="Listening"
          description="Native-speaker recordings"
          onPress={() => router.push("/listening")}
        />
        <ListRow
          title="Downloads"
          description="Chapters on this phone for offline use"
          onPress={() => router.push("/downloads")}
        />
      </List>
      <Text variant="heading" className="text-lg">
        Courses
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        accessibilityLabel="Filter by level"
      >
        {[ALL, ...cefrLevels].map((l) => (
          <FilterChip
            key={l}
            label={l === ALL ? "All levels" : l}
            active={level === l}
            onPress={() => setLevel(l as CefrLevel | typeof ALL)}
          />
        ))}
      </ScrollView>
      {courses.isPending ? (
        <Skeleton className="h-40" />
      ) : courses.isError ? (
        <ErrorView
          error={courses.error}
          onRetry={() => void courses.refetch()}
          retrying={courses.isFetching}
        />
      ) : courses.data.items.length === 0 ? (
        <EmptyView
          icon={BookOpen}
          title={level === ALL ? "No courses published yet" : `No ${level} courses yet`}
          description={
            level === ALL
              ? "Courses appear here as soon as the content team publishes them."
              : "Try another level, or check back once more courses are published."
          }
          action={
            level !== ALL ? (
              <Button
                label="Show all levels"
                variant="outline"
                size="sm"
                onPress={() => setLevel(ALL)}
              />
            ) : undefined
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
              description={course.description ?? undefined}
              onPress={() => router.push(`/course/${course.id}`)}
              accessibilityHint="Shows the modules and lessons"
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
