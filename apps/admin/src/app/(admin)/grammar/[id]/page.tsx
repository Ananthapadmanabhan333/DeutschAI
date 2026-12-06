"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Textarea } from "@deutschai/ui/textarea";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ExerciseEditor, NewExerciseForm } from "@/components/exercise-editor";
import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  can,
  useItem,
  useList,
  useMe,
  useUpdate,
  type Exercise,
  type GrammarTopic,
} from "@/lib/admin-api";

interface Example {
  german: string;
  translations: Record<string, string>;
}

export default function GrammarTopicPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const topic = useItem<GrammarTopic>("grammar-topics", id);
  const drills = useList<Exercise>("exercises", {}, Boolean(topic.data));
  if (topic.isPending) return <Skeleton className="h-96" />;
  if (topic.isError)
    return (
      <ErrorState
        title="This topic didn't load"
        error={topic.error}
        onRetry={() => void topic.refetch()}
      />
    );
  const practice = (drills.data?.items ?? []).filter(
    (e) => e.grammar_topic_id === id && !e.lesson_id,
  );
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/grammar" className="underline-offset-4 hover:underline">
            Grammar Academy · {topic.data.cefr_level}
          </Link>
        }
        title={topic.data.title}
        actions={<StatusBadge status={topic.data.status} submittedAt={topic.data.submitted_at} />}
      />
      <LifecycleActions
        type="grammar-topics"
        item={topic.data}
        label={`"${topic.data.title}"`}
        onDeleted={() => router.replace("/grammar")}
      />
      {topic.data.review_note && (
        <p className="mt-2 text-sm text-muted-foreground">Review note: {topic.data.review_note}</p>
      )}
      {can(me, "content:write") && topic.data.status === "draft" ? (
        <TopicForm topic={topic.data} />
      ) : (
        <TopicPreview topic={topic.data} />
      )}
      <section aria-labelledby="practice-title" className="mt-10 space-y-4">
        <h2 id="practice-title" className="text-xl font-semibold">
          Practice drills
        </h2>
        {practice.map((exercise) => (
          <ExerciseEditor key={exercise.id} exercise={exercise} />
        ))}
        {practice.length === 0 && <p className="text-sm text-muted-foreground">No drills yet.</p>}
        {can(me, "content:write") && (
          <NewExerciseForm grammarTopicId={id} level={topic.data.cefr_level} />
        )}
      </section>
    </>
  );
}

function TopicPreview({ topic }: { topic: GrammarTopic }) {
  return (
    <div className="mt-6 space-y-3 rounded-2xl border bg-card p-6 shadow-card">
      <p className="font-medium">{topic.summary.en}</p>
      <p className="whitespace-pre-line text-sm">{topic.explanation.en}</p>
    </div>
  );
}

function TopicForm({ topic }: { topic: GrammarTopic }) {
  const update = useUpdate("grammar-topics", topic.id);
  const [summary, setSummary] = useState(topic.summary.en ?? "");
  const [explanation, setExplanation] = useState(topic.explanation.en ?? "");
  const [examples, setExamples] = useState(
    (topic.examples as unknown as Example[])
      .map((e) => `${e.german} | ${e.translations.en ?? ""}`)
      .join("\n"),
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = examples
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [german, english] = l.split("|").map((p) => p.trim());
        return { german, translations: { en: english || german } };
      });
    update.mutate(
      { summary: { en: summary }, explanation: { en: explanation }, examples: parsed },
      {
        onSuccess: () => toast.success("Topic saved"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border bg-card p-6 shadow-card">
      <div className="space-y-2">
        <Label htmlFor="topic-summary">Summary</Label>
        <Input
          id="topic-summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topic-explanation">Explanation</Label>
        <Textarea
          id="topic-explanation"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          rows={10}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topic-examples">Examples, one per line: German | English</Label>
        <Textarea
          id="topic-examples"
          lang="de"
          value={examples}
          onChange={(e) => setExamples(e.target.value)}
          rows={5}
        />
      </div>
      <Button type="submit" variant="outline" disabled={update.isPending}>
        Save topic
      </Button>
    </form>
  );
}
