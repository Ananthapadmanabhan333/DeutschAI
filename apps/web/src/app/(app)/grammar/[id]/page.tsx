"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { IconTile } from "@deutschai/ui/icon-tile";
import { ArrowLeftIcon, BookOpenIcon, LightbulbIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Paragraphs } from "@/components/learning/paragraphs";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { topicIcon } from "@/components/learning/topic-icon";
import { useGrammarTopic } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";

interface Example {
  german: string;
  translations: Record<string, string>;
  note?: Record<string, string> | null;
}

export default function GrammarTopicPage() {
  const { id } = useParams<{ id: string }>();
  const topic = useGrammarTopic(id);
  if (topic.isPending) return <PageSkeleton />;
  if (topic.isError)
    return (
      <ErrorState
        title="This topic didn't load"
        error={topic.error}
        onRetry={() => void topic.refetch()}
      />
    );
  const data = topic.data;
  const examples = data.examples as unknown as Example[];
  return (
    <article aria-labelledby="topic-title">
      <Link
        href="/grammar"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        Grammar Academy
      </Link>
      <header className="mb-10 flex items-start gap-4">
        <IconTile icon={topicIcon(data.slug)} tone="emerald" size="lg" />
        <div>
          <p className="text-sm text-muted-foreground">
            {data.cefr_level} · {levelNames[data.cefr_level]}
          </p>
          <h1 id="topic-title" className="mt-1 text-3xl font-semibold sm:text-[2.5rem]">
            {data.title}
          </h1>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="max-w-3xl min-w-0">
          <Paragraphs text={data.explanation.en ?? ""} className="text-lg leading-relaxed" />

          {examples.length > 0 && (
            <section aria-labelledby="examples-title" className="mt-12">
              <h2 id="examples-title" className="mb-4 text-2xl font-semibold">
                Examples
              </h2>
              <ul className="space-y-3">
                {examples.map((example, i) => (
                  <li
                    key={i}
                    className="rounded-2xl border border-l-4 border-l-primary bg-card px-5 py-4 shadow-card"
                  >
                    <p lang="de" className="font-heading text-xl font-semibold">
                      {example.german}
                    </p>
                    <p className="mt-1 text-muted-foreground">{example.translations.en}</p>
                    {example.note?.en && (
                      <p className="mt-2 flex gap-2 text-sm text-muted-foreground">
                        <LightbulbIcon
                          className="mt-0.5 size-4 shrink-0 text-stamp-foreground dark:text-stamp"
                          aria-hidden
                        />
                        {example.note.en}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.exercises.map((exercise) => (
            <section key={exercise.id} aria-label={exercise.title} className="mt-12">
              <h2 className="mb-4 text-2xl font-semibold">Practice</h2>
              <QuizPlayer exerciseId={exercise.id} />
            </section>
          ))}
        </div>

        <aside
          className="order-first space-y-4 lg:sticky lg:top-24 lg:order-none"
          aria-label="About this topic"
        >
          <section
            aria-labelledby="in-short"
            className="rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-raised"
          >
            <h2
              id="in-short"
              className="font-sans text-sm font-semibold text-sidebar-muted-foreground"
            >
              In short
            </h2>
            <p className="mt-2 font-heading text-lg leading-snug">{data.summary.en}</p>
          </section>
          {data.lessons.length > 0 && (
            <section
              aria-labelledby="lessons-title"
              className="rounded-2xl border bg-card p-5 shadow-card"
            >
              <h2 id="lessons-title" className="font-sans text-sm font-semibold">
                Lessons that teach this
              </h2>
              <ul className="mt-3 space-y-1">
                {data.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <Link
                      href={`/lessons/${lesson.id}`}
                      className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-accent"
                    >
                      <BookOpenIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {lesson.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
