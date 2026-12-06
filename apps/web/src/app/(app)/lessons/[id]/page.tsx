"use client";

import { ApiError } from "@deutschai/api-client";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  TargetIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Paragraphs } from "@/components/learning/paragraphs";
import { RecordingView } from "@/components/listening/recording-view";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { WordCard } from "@/components/learning/word-card";
import {
  useCompleteLesson,
  useCourse,
  useLesson,
  useLessonProgress,
  type Lesson,
} from "@/lib/api/queries";
import { lessonParts, type Part } from "@/components/learning/lesson-parts";
import { cn } from "@/lib/utils";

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

  const parts = lessonParts(data.contents, extraExercises.length > 0);

  return (
    <article aria-labelledby="lesson-title">
      <header className="mb-8 space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link href={`/courses/${data.course_id}`} className="underline-offset-4 hover:underline">
            {data.course_title}
          </Link>{" "}
          · <span lang="de">{data.module_title}</span>
        </p>
        <h1 id="lesson-title" className="text-3xl font-semibold sm:text-[2.5rem]">
          {data.title}
        </h1>
        <p className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        <LessonOutline lesson={data} parts={parts} completed={completed} />
        <div className="max-w-3xl min-w-0">
          {data.objective && (
            <section
              aria-labelledby="lernziel"
              className="mb-10 flex gap-4 rounded-2xl border bg-secondary/50 p-5"
            >
              <TargetIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 id="lernziel" className="font-sans text-base font-semibold">
                  <span lang="de">Lernziel</span>{" "}
                  <span className="font-normal text-muted-foreground">(learning goal)</span>
                </h2>
                <p className="mt-1">{data.objective}</p>
              </div>
            </section>
          )}
          <div className="space-y-10">
            {parts.map((part) => (
              <div key={part.id} id={part.id} className="scroll-mt-24 space-y-10">
                {part.blocks.map((block) => (
                  <LessonBlock
                    key={block.id}
                    block={block}
                    lesson={data}
                    onQuizResult={onQuizResult}
                  />
                ))}
                {part.extra &&
                  extraExercises.map((exercise) => (
                    <section key={exercise.id} aria-label={exercise.title}>
                      <QuizPlayer exerciseId={exercise.id} onResult={onQuizResult} />
                    </section>
                  ))}
              </div>
            ))}
          </div>

          <div id="finish" className="scroll-mt-24">
            <Completion key={quizRound} lesson={data} completed={completed} />
          </div>
        </div>
      </div>
    </article>
  );
}

/** The outline beside the lesson: where it sits in its chapter, and its parts to jump to. */
function LessonOutline({
  lesson,
  parts,
  completed,
}: {
  lesson: Lesson;
  parts: Part[];
  completed: boolean;
}) {
  const course = useCourse(lesson.course_id, true);
  const chapter = course.data?.modules.find((m) => m.id === lesson.module_id);
  const index = chapter ? chapter.lessons.findIndex((l) => l.id === lesson.id) : -1;
  const items = [
    ...parts.map((p) => ({ id: p.id, label: p.label })),
    { id: "finish", label: "Finish" },
  ];
  const active = useActivePart(items.map((i) => i.id));
  return (
    <nav
      aria-label="Lesson outline"
      className="min-w-0 rounded-2xl border bg-card p-3 shadow-card lg:sticky lg:top-24 lg:p-4"
    >
      <p className="rounded-lg bg-muted px-3 py-2 text-center text-sm font-medium">
        {chapter && index >= 0 ? `Lesson ${index + 1} of ${chapter.lessons.length}` : "This lesson"}
      </p>
      <ol className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
        {items.map((item, i) => {
          const current = active === item.id;
          return (
            <li key={item.id} className="shrink-0">
              <a
                href={`#${item.id}`}
                aria-current={current ? "location" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm whitespace-nowrap transition-colors hover:bg-accent lg:gap-3",
                  current && "bg-secondary font-medium text-secondary-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                    completed && "border-primary bg-primary text-primary-foreground",
                    !completed && current && "border-primary text-primary",
                  )}
                  aria-hidden
                >
                  {completed ? <CheckIcon className="size-3.5" /> : i + 1}
                </span>
                {item.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The part of the lesson nearest the top of the screen, for the outline's current item. */
function useActivePart(ids: string[]) {
  const key = ids.join(",");
  const [active, setActive] = useState<string | undefined>(ids[0]);
  useEffect(() => {
    const elements = key
      .split(",")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    elements.forEach((el) => observer.observe(el));
    // The last part may never reach the band near the top: at the end of the page, it is current.
    const atEnd = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4)
        setActive(elements.at(-1)?.id);
    };
    window.addEventListener("scroll", atEnd, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", atEnd);
    };
  }, [key]);
  return active;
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
        className="mt-12 space-y-4 rounded-2xl bg-sidebar p-6 text-sidebar-foreground shadow-raised sm:p-8"
      >
        <p className="flex items-center gap-3 font-heading text-3xl font-semibold">
          <span className="grid size-10 place-items-center rounded-full bg-stamp text-stamp-foreground">
            <CheckIcon className="size-5" aria-hidden />
          </span>
          Lesson complete
        </p>
        {result && (
          <p className="text-sidebar-muted-foreground">
            {result.review_cards_added > 0
              ? `${result.review_cards_added} new review cards from this lesson are ready in Review.`
              : "Its words are already in your reviews."}
          </p>
        )}
        <LessonNav lesson={lesson} onDark />
      </section>
    );
  }

  return (
    <section
      aria-label="Finish the lesson"
      className="mt-12 space-y-4 rounded-2xl border bg-card p-6 shadow-card sm:p-8"
    >
      <p className="font-heading text-2xl font-semibold">Finished?</p>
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
          className="rounded-full px-6"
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

function LessonNav({ lesson, onDark = false }: { lesson: Lesson; onDark?: boolean }) {
  return (
    <nav aria-label="Lessons" className="flex flex-wrap gap-2">
      {lesson.previous_lesson_id && (
        <Button
          asChild
          variant="ghost"
          className={cn(onDark && "text-sidebar-foreground hover:bg-sidebar-accent")}
        >
          <Link href={`/lessons/${lesson.previous_lesson_id}`}>
            <ArrowLeftIcon aria-hidden />
            Previous lesson
          </Link>
        </Button>
      )}
      {lesson.next_lesson_id ? (
        <Button asChild variant={onDark ? "stamp" : "outline"} className="rounded-full">
          <Link href={`/lessons/${lesson.next_lesson_id}`}>
            Next lesson
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button asChild variant={onDark ? "stamp" : "outline"} className="rounded-full">
          <Link href={`/courses/${lesson.course_id}`}>Back to the course</Link>
        </Button>
      )}
    </nav>
  );
}
