"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import Link from "next/link";
import { useParams } from "next/navigation";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { Paragraphs } from "@/components/learning/paragraphs";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { useGrammarTopic } from "@/lib/api/queries";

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
    <article className="mx-auto max-w-3xl" aria-labelledby="topic-title">
      <header className="mb-8 space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link href="/grammar" className="underline-offset-4 hover:underline">
            Grammar Academy
          </Link>{" "}
          · {data.cefr_level}
        </p>
        <h1 id="topic-title" className="text-4xl font-semibold">
          {data.title}
        </h1>
        <p className="text-lg text-muted-foreground">{data.summary.en}</p>
      </header>
      <Paragraphs text={data.explanation.en ?? ""} className="text-lg leading-relaxed" />

      {examples.length > 0 && (
        <section aria-labelledby="examples-title" className="mt-10">
          <h2 id="examples-title" className="mb-4 text-2xl font-semibold">
            Examples
          </h2>
          <ul className="space-y-4">
            {examples.map((example, i) => (
              <li key={i} className="border-l-2 border-primary pl-5">
                <p lang="de" className="font-heading text-xl font-semibold">
                  {example.german}
                </p>
                <p className="text-muted-foreground">{example.translations.en}</p>
                {example.note?.en && (
                  <p className="text-sm text-muted-foreground">{example.note.en}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.exercises.map((exercise) => (
        <section key={exercise.id} aria-label={exercise.title} className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Practice</h2>
          <QuizPlayer exerciseId={exercise.id} />
        </section>
      ))}

      {data.lessons.length > 0 && (
        <section aria-labelledby="lessons-title" className="mt-10">
          <h2 id="lessons-title" className="mb-3 text-lg font-semibold">
            Lessons that teach this
          </h2>
          <ul className="divide-y rounded-lg border bg-card">
            {data.lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link
                  href={`/lessons/${lesson.id}`}
                  className="block px-4 py-3 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {lesson.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
