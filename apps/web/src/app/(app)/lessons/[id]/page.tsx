"use client";

import { ApiError } from "@deutschai/api-client";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { ArrowLeftIcon, ArrowRightIcon, CheckCircle2Icon, ClockIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useState } from "react";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Paragraphs } from "@/components/learning/paragraphs";
import { RecordingView } from "@/components/listening/recording-view";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { WordCard } from "@/components/learning/word-card";
import { useCompleteLesson, useLesson, useLessonProgress, type Lesson } from "@/lib/api/queries";

type Block = Lesson["contents"][number];

/** Reads a lesson top to bottom: explanations, examples, words, grammar, then the quiz. */
export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const lesson = useLesson(id);
  const progress = useLessonProgress();
  // Remounting Completion after a quiz result clears an earlier "pass the practice first" note.
  const [quizRound, setQuizRound] = useState(0);
  const onQuizResult = useCallback(() => setQuizRound((n) => n + 1), []);
  if (lesson.isPending) return <PageSkeleton />;
  if (lesson.isError)
    return (
      <ErrorState
        title="This lesson didn't load"
        error={lesson.error}
        onRetry={() => void lesson.refetch()}
      />
    );
  const data = lesson.data;
  const completed =
    progress.data?.items.some((p) => p.lesson_id === id && p.status === "completed") ?? false;
  const quizIds = new Set(
    data.contents.filter((b) => b.kind === "exercise").map((b) => String(b.body.exercise_id)),
  );
  // Exercises that no block places are shown at the end.
  const extraExercises = data.exercises.filter((e) => !quizIds.has(e.id));

  return (
    <article className="mx-auto max-w-3xl" aria-labelledby="lesson-title">
      <header className="mb-10 space-y-3">
        <p className="text-sm text-muted-foreground">
          <Link href={`/courses/${data.course_id}`} className="underline-offset-4 hover:underline">
            {data.course_title}
          </Link>{" "}
          · {data.module_title}
        </p>
        <h1 id="lesson-title" className="text-4xl font-semibold">
          {data.title}
        </h1>
        {data.objective && <p className="text-lg text-muted-foreground">{data.objective}</p>}
        <p className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon className="size-4" aria-hidden />
            About {data.estimated_minutes} minutes
          </span>
          {completed && (
            <span className="inline-flex items-center gap-1.5 text-success">
              <CheckCircle2Icon className="size-4" aria-hidden />
              Completed
            </span>
          )}
        </p>
      </header>

      <div className="space-y-10">
        {data.contents.map((block) => (
          <LessonBlock key={block.id} block={block} lesson={data} onQuizResult={onQuizResult} />
        ))}
        {extraExercises.map((exercise) => (
          <section key={exercise.id} aria-label={exercise.title}>
            <QuizPlayer exerciseId={exercise.id} onResult={onQuizResult} />
          </section>
        ))}
      </div>

      <Completion key={quizRound} lesson={data} completed={completed} />
    </article>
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
        <Paragraphs
          text={(body.text as Record<string, string>).en ?? ""}
          className="text-lg leading-relaxed"
        />
      );
    case "example": {
      const note = (body.note as Record<string, string> | null)?.en;
      return (
        <figure className="border-l-2 border-primary pl-5">
          <p lang="de" className="font-heading text-2xl font-semibold">
            {String(body.german)}
          </p>
          <figcaption className="mt-1 text-muted-foreground">
            {(body.translations as Record<string, string>).en}
            {note && <span className="mt-1 block text-sm">{note}</span>}
          </figcaption>
        </figure>
      );
    }
    case "vocabulary_list": {
      const ids = body.vocabulary_item_ids as string[];
      const words = ids
        .map((wid) => lesson.vocabulary.find((w) => w.id === wid))
        .filter((w) => w !== undefined);
      return (
        <section aria-labelledby={`words-${block.id}`}>
          <h2 id={`words-${block.id}`} className="mb-1 text-2xl font-semibold">
            Words in this lesson
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            They are added to your reviews when you complete the lesson.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {words.map((word) => (
              <li key={word.id}>
                <WordCard word={word} className="h-full" />
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "grammar_note": {
      const topic = lesson.grammar_topics.find((t) => t.id === body.grammar_topic_id);
      if (!topic) return null;
      return (
        <aside
          aria-label={`Grammar: ${topic.title}`}
          className="rounded-xl border bg-secondary/50 p-5"
        >
          <p className="text-sm font-medium text-secondary-foreground">Grammar</p>
          <h2 className="mt-1 text-xl font-semibold">{topic.title}</h2>
          <p className="mt-2">{topic.summary.en}</p>
          <Link
            href={`/grammar/${topic.id}`}
            className="mt-3 inline-block font-medium text-primary underline-offset-4 hover:underline"
          >
            Read the full explanation and practise
          </Link>
        </aside>
      );
    }
    case "audio": {
      const audio = (lesson.audio ?? []).find((a) => a.id === body.audio_asset_id);
      if (!audio) return null; // not published yet
      return (
        <RecordingView
          audio={audio}
          transcript={body.transcript === "always" ? "always" : "after_listening"}
          instructions={(body.instructions as Record<string, string> | null)?.en}
        />
      );
    }
    case "exercise":
      return (
        <section aria-label="Practice">
          <h2 className="mb-4 text-2xl font-semibold">Practice</h2>
          <QuizPlayer exerciseId={String(body.exercise_id)} onResult={onQuizResult} />
        </section>
      );
    default:
      return null;
  }
}

function Completion({ lesson, completed }: { lesson: Lesson; completed: boolean }) {
  const complete = useCompleteLesson(lesson.id);
  const [problem, setProblem] = useState<string | null>(null);
  const result = complete.data;

  if (result || completed) {
    return (
      <section
        aria-label="Lesson complete"
        role="status"
        className="mt-12 space-y-4 rounded-xl border bg-card p-6"
      >
        <p className="flex items-center gap-2 text-2xl font-semibold">
          <CheckCircle2Icon className="size-6 text-success" aria-hidden />
          Lesson complete
        </p>
        {result && (
          <p className="text-muted-foreground">
            {result.review_cards_added > 0
              ? `${result.review_cards_added} new review cards from this lesson are ready in Review.`
              : "Its words are already in your reviews."}
          </p>
        )}
        <LessonNav lesson={lesson} />
      </section>
    );
  }

  return (
    <section
      aria-label="Finish the lesson"
      className="mt-12 space-y-4 rounded-xl border border-dashed p-6"
    >
      <p className="text-lg font-semibold">Finished?</p>
      <p className="text-muted-foreground">
        Pass the practice above, then complete the lesson to add its words to your reviews.
      </p>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          disabled={complete.isPending}
          onClick={() =>
            complete.mutate(undefined, {
              onError: (e) =>
                setProblem(
                  e instanceof ApiError && e.code === "lesson_not_finished"
                    ? "Pass the practice first. Your best attempt counts."
                    : errorMessage(e),
                ),
            })
          }
        >
          {complete.isPending && <Spinner label="Completing" />}
          Complete lesson
        </Button>
        <LessonNav lesson={lesson} />
      </div>
    </section>
  );
}

function LessonNav({ lesson }: { lesson: Lesson }) {
  return (
    <nav aria-label="Lessons" className="flex flex-wrap gap-2">
      {lesson.previous_lesson_id && (
        <Button asChild variant="ghost">
          <Link href={`/lessons/${lesson.previous_lesson_id}`}>
            <ArrowLeftIcon aria-hidden />
            Previous lesson
          </Link>
        </Button>
      )}
      {lesson.next_lesson_id ? (
        <Button asChild variant="outline">
          <Link href={`/lessons/${lesson.next_lesson_id}`}>
            Next lesson
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href={`/courses/${lesson.course_id}`}>Back to the course</Link>
        </Button>
      )}
    </nav>
  );
}
