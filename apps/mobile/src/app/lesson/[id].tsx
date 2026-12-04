import { ApiError } from "@deutschai/api-client";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, Clock } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { RecordingPlayer, audioSource } from "@/components/audio/players";
import { OfflineQuiz, type OfflineResult } from "@/components/learning/offline-quiz";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { WordRow } from "@/components/learning/word-row";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { List } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth";
import { offlineLesson, type OfflineLesson } from "@/lib/offline/downloads";
import { useOffline, useSync } from "@/lib/offline/sync";
import { useCompleteLesson, useLesson, useLessonProgress, type Lesson } from "@/lib/queries";

type Block = Lesson["contents"][number];

/** A lesson top to bottom: explanations, examples, words, grammar, then the quiz. */
export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = useLesson(id);
  const progress = useLessonProgress();
  // Remounting Completion after a quiz result clears an earlier "pass the practice first" note.
  const [quizRound, setQuizRound] = useState(0);
  const onQuizResult = useCallback(() => setQuizRound((n) => n + 1), []);
  const { session } = useAuth();
  const offline = useOffline();
  const downloaded = useMemo(
    () => (session ? offlineLesson(session.user.id, id) : null),
    [session, id],
  );
  // Offline, a downloaded lesson is played from the phone; online, from the API as before.
  const unreachable = offline || lesson.isError || lesson.fetchStatus === "paused";
  if (downloaded && (unreachable || !lesson.data)) {
    return <OfflineLessonView offlineLesson={downloaded} />;
  }

  if (lesson.isPending && lesson.fetchStatus === "paused") {
    return (
      <Screen>
        <ErrorView
          title="This lesson isn't on your phone"
          error={
            new Error(
              "You're offline. Download its chapter from the course page to use it without a connection.",
            )
          }
        />
      </Screen>
    );
  }
  if (lesson.isPending)
    return <LoadingView label="Loading the lesson" className="flex-1 bg-background" />;
  if (lesson.isError) {
    return (
      <Screen>
        <ErrorView
          title="This lesson didn't load"
          error={lesson.error}
          onRetry={() => void lesson.refetch()}
          retrying={lesson.isFetching}
        />
      </Screen>
    );
  }
  const data = lesson.data;
  const completed =
    progress.data?.items.some((p) => p.lesson_id === id && p.status === "completed") ?? false;
  const placed = new Set(
    data.contents.filter((b) => b.kind === "exercise").map((b) => String(b.body.exercise_id)),
  );
  const extra = data.exercises.filter((e) => !placed.has(e.id));

  return (
    <Screen>
      <Stack.Screen options={{ title: data.module_title }} />
      <View className="gap-2">
        <Text variant="muted">{data.course_title}</Text>
        <Text variant="title" accessibilityRole="header">
          {data.title}
        </Text>
        {data.objective && (
          <Text variant="body" className="text-muted-foreground">
            {data.objective}
          </Text>
        )}
        <View className="flex-row items-center gap-4">
          <View className="flex-row items-center gap-1.5">
            <Icon as={Clock} color="mutedForeground" size={16} />
            <Text variant="muted">About {data.estimated_minutes} minutes</Text>
          </View>
          {completed && (
            <View className="flex-row items-center gap-1.5">
              <Icon as={CheckCircle2} color="success" size={16} />
              <Text variant="muted" className="text-success">
                Completed
              </Text>
            </View>
          )}
        </View>
      </View>

      {data.contents.map((block) => (
        <LessonBlock key={block.id} block={block} lesson={data} onQuizResult={onQuizResult} />
      ))}
      {extra.map((exercise) => (
        <QuizPlayer key={exercise.id} exerciseId={exercise.id} onResult={onQuizResult} />
      ))}

      <Completion key={quizRound} lesson={data} completed={completed} />
    </Screen>
  );
}

function AudioBlock({ lesson, assetId }: { lesson: Lesson; assetId: string }) {
  const audio = (lesson.audio ?? []).find((a) => a.id === assetId);
  if (!audio) return null;
  const source = audioSource(audio.id, audio.url);
  if (!source)
    return <Text variant="muted">This recording isn&apos;t on your phone. Connect to listen.</Text>;
  return (
    <RecordingPlayer
      source={source}
      title={audio.title}
      transcript={audio.transcript}
      credit={audio.attribution ?? `${audio.licence}`}
    />
  );
}

/** A downloaded lesson without a connection: the same blocks, quizzes checked on the phone,
 * and completion queued until the device is online (docs/OFFLINE.md). */
function OfflineLessonView({ offlineLesson: data }: { offlineLesson: OfflineLesson }) {
  const lesson = data.lesson;
  const sync = useSync();
  const [results, setResults] = useState<Record<string, OfflineResult>>({});
  const [completed, setCompleted] = useState(false);
  const exercises = new Map(data.exercises.map((e) => [e.exercise.id, e]));
  const allPassed = data.exercises.every(
    (e) => results[e.exercise.id]?.passed !== false && results[e.exercise.id] !== undefined,
  );
  const onResult = (r: OfflineResult) => setResults((all) => ({ ...all, [r.exerciseId]: r }));
  return (
    <Screen>
      <Stack.Screen options={{ title: lesson.module_title }} />
      <View className="gap-2">
        <Text variant="muted">{lesson.course_title} · downloaded</Text>
        <Text variant="title" accessibilityRole="header">
          {lesson.title}
        </Text>
        {lesson.objective && (
          <Text variant="body" className="text-muted-foreground">
            {lesson.objective}
          </Text>
        )}
      </View>
      {lesson.contents.map((block) => {
        if (block.kind === "exercise") {
          const ex = exercises.get(String((block.body as Record<string, unknown>).exercise_id));
          return ex ? (
            <View key={block.id} className="gap-3">
              <Text variant="heading" accessibilityRole="header">
                Practice
              </Text>
              <OfflineQuiz data={ex} onResult={onResult} />
            </View>
          ) : null;
        }
        return (
          <LessonBlock
            key={block.id}
            block={block}
            lesson={lesson}
            onQuizResult={() => undefined}
          />
        );
      })}
      {completed ? (
        <Card accessibilityLiveRegion="polite" className="gap-2">
          <View className="flex-row items-center gap-2">
            <Icon as={CheckCircle2} color="success" />
            <Text variant="heading">Lesson complete</Text>
          </View>
          <Text variant="muted" className="text-base">
            Saved on your phone. It counts once it uploads and DeutschAI has checked your answers.
          </Text>
        </Card>
      ) : (
        <View className="gap-3 rounded-lg border border-dashed border-input p-4">
          <Text variant="subheading">Finished?</Text>
          <Text variant="muted" className="text-base">
            Pass the practice above, then complete the lesson. It uploads when you&apos;re online.
          </Text>
          <Button
            label="Complete lesson"
            disabled={!allPassed}
            onPress={() => {
              sync.record("lesson.completed", { lesson_id: lesson.id });
              setCompleted(true);
            }}
          />
        </View>
      )}
    </Screen>
  );
}

function LessonBlock({
  block,
  lesson,
  onQuizResult,
}: {
  block: Block;
  lesson: Lesson;
  onQuizResult: () => void;
}) {
  const body = block.body as Record<string, unknown>;
  switch (block.kind) {
    case "text":
      return (
        <View className="gap-3">
          {String((body.text as Record<string, string>).en ?? "")
            .split(/\n{2,}/)
            .map((paragraph, i) => (
              <Text key={i} variant="body" className="text-lg leading-7">
                {paragraph.trim()}
              </Text>
            ))}
        </View>
      );
    case "example": {
      const note = (body.note as Record<string, string> | null)?.en;
      return (
        <View className="gap-1 border-l-2 border-primary pl-4">
          <Text variant="heading">{String(body.german)}</Text>
          <Text variant="muted" className="text-base">
            {(body.translations as Record<string, string>).en}
          </Text>
          {note && <Text variant="caption">{note}</Text>}
        </View>
      );
    }
    case "vocabulary_list": {
      const ids = body.vocabulary_item_ids as string[];
      const words = ids
        .map((wid) => lesson.vocabulary.find((w) => w.id === wid))
        .filter((w) => w !== undefined);
      return (
        <View className="gap-3">
          <View className="gap-1">
            <Text variant="heading" accessibilityRole="header">
              Words in this lesson
            </Text>
            <Text variant="muted">
              They are added to your reviews when you complete the lesson.
            </Text>
          </View>
          <List>
            {words.map((word, i) => (
              <WordRow key={word.id} word={word} first={i === 0} />
            ))}
          </List>
        </View>
      );
    }
    case "grammar_note": {
      const topic = lesson.grammar_topics.find((t) => t.id === body.grammar_topic_id);
      if (!topic) return null;
      return (
        <Card className="gap-1 bg-secondary/50">
          <Text variant="label" className="text-secondary-foreground">
            Grammar
          </Text>
          <Text variant="subheading">{topic.title}</Text>
          <Text variant="body">{topic.summary.en}</Text>
        </Card>
      );
    }
    case "exercise":
      return (
        <View className="gap-3">
          <Text variant="heading" accessibilityRole="header">
            Practice
          </Text>
          <QuizPlayer exerciseId={String(body.exercise_id)} onResult={onQuizResult} />
        </View>
      );
    case "audio":
      return <AudioBlock lesson={lesson} assetId={String(body.audio_asset_id)} />;
    default:
      return null;
  }
}

function Completion({ lesson, completed }: { lesson: Lesson; completed: boolean }) {
  const router = useRouter();
  const complete = useCompleteLesson(lesson.id);
  const [problem, setProblem] = useState<string | null>(null);
  const result = complete.data;
  const next = lesson.next_lesson_id;
  const goNext = next ? (
    <Button
      label="Next lesson"
      variant={result || completed ? "primary" : "outline"}
      onPress={() => router.replace({ pathname: "/lesson/[id]", params: { id: next } })}
    />
  ) : null;

  if (result || completed) {
    return (
      <Card accessibilityLiveRegion="polite" className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon as={CheckCircle2} color="success" />
          <Text variant="heading">Lesson complete</Text>
        </View>
        {result && (
          <Text variant="muted" className="text-base">
            {result.review_cards_added > 0
              ? `${result.review_cards_added} new review cards from this lesson are ready in Review.`
              : "Its words are already in your reviews."}
          </Text>
        )}
        {goNext}
        {result && result.review_cards_added > 0 && (
          <Button label="Review now" variant="outline" onPress={() => router.navigate("/review")} />
        )}
      </Card>
    );
  }

  return (
    <View className="gap-3 rounded-lg border border-dashed border-input p-4">
      <Text variant="subheading">Finished?</Text>
      <Text variant="muted" className="text-base">
        Pass the practice above, then complete the lesson to add its words to your reviews.
      </Text>
      {problem && (
        <Text accessibilityRole="alert" variant="body" className="text-destructive">
          {problem}
        </Text>
      )}
      <Button
        label="Complete lesson"
        loading={complete.isPending}
        onPress={() =>
          complete.mutate(undefined, {
            onError: (e) =>
              setProblem(
                e instanceof ApiError && e.code === "lesson_not_finished"
                  ? "Pass the practice first. Your best attempt counts."
                  : errorMessage(e),
              ),
          })
        }
      />
      {goNext}
    </View>
  );
}
