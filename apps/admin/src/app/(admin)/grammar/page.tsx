"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Textarea } from "@deutschai/ui/textarea";
import { SpellCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { can, useCreate, useList, useMe, type GrammarTopic } from "@/lib/admin-api";

export default function GrammarPage() {
  const { data: me } = useMe();
  const topics = useList<GrammarTopic>("grammar-topics");
  const items = [...(topics.data?.items ?? [])].sort(
    (a, b) => a.cefr_level.localeCompare(b.cefr_level) || a.title.localeCompare(b.title),
  );
  return (
    <>
      <PageHeader
        title="Grammar Academy"
        description="Topics with an explanation, examples and practice drills."
      />
      {topics.isPending ? (
        <Skeleton className="h-40" />
      ) : topics.isError ? (
        <ErrorState error={topics.error} onRetry={() => void topics.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={SpellCheckIcon}
          title="No grammar topics yet"
          description="Create one below, or import the curriculum files."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((t) => (
            <li key={t.id} className="flex items-center gap-4 px-4 py-3">
              <span className="font-heading text-sm font-semibold text-muted-foreground">
                {t.cefr_level}
              </span>
              <Link
                href={`/grammar/${t.id}`}
                className="min-w-0 flex-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {t.title}
              </Link>
              <StatusBadge status={t.status} submittedAt={t.submitted_at} />
            </li>
          ))}
        </ul>
      )}
      {can(me, "content:write") && <NewTopicForm />}
    </>
  );
}

function NewTopicForm() {
  const router = useRouter();
  const create = useCreate<Record<string, unknown>, GrammarTopic>("grammar-topics");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [level, setLevel] = useState("A1");
  const [summary, setSummary] = useState("");
  const [explanation, setExplanation] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      {
        title,
        slug,
        cefr_level: level,
        summary: { en: summary },
        explanation: { en: explanation },
      },
      {
        onSuccess: (topic) => {
          toast.success("Topic created");
          router.push(`/grammar/${topic.id}`);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="mt-8 space-y-4 rounded-lg border border-dashed p-4">
      <h2 className="font-semibold">New topic</h2>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]">
        <div className="space-y-2">
          <Label htmlFor="topic-title">Title</Label>
          <Input
            id="topic-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="topic-slug">Address (lowercase-with-dashes)</Label>
          <Input
            id="topic-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="topic-level">Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id="topic-level" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cefrLevels.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="topic-summary">Summary (one sentence)</Label>
        <Input
          id="topic-summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="topic-explanation">Explanation (blank lines separate paragraphs)</Label>
        <Textarea
          id="topic-explanation"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          rows={6}
          required
        />
      </div>
      <Button type="submit" disabled={create.isPending}>
        Create topic
      </Button>
    </form>
  );
}
