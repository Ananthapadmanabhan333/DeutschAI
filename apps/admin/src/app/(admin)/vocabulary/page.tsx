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
import { LanguagesIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { wordLabel } from "@/components/block-form";
import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { can, useCreate, useList, useMe, type Word } from "@/lib/admin-api";

const POS = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "pronoun",
  "preposition",
  "conjunction",
  "article",
  "numeral",
  "phrase",
  "other",
];

export default function VocabularyPage() {
  return (
    <>
      <PageHeader
        title="Vocabulary"
        description="Every word, in every status. Search German or English."
      />
      <Suspense fallback={<Skeleton className="h-40" />}>
        <VocabularyList />
      </Suspense>
    </>
  );
}

function VocabularyList() {
  const { data: me } = useMe();
  const [q, setQ] = useState(useSearchParams().get("q") ?? "");
  const words = useList<Word>("vocabulary", { q: q.trim() || undefined });
  const items = words.data?.items ?? [];
  return (
    <>
      <div className="mb-4 max-w-sm space-y-2">
        <Label htmlFor="vocab-search">Search</Label>
        <Input
          id="vocab-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Haus, house …"
        />
      </div>
      {words.isPending ? (
        <Skeleton className="h-40" />
      ) : words.isError ? (
        <ErrorState error={words.error} onRetry={() => void words.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={LanguagesIcon}
          title="No words found"
          description="Try another search, or add the word below."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="w-8 font-heading text-sm font-semibold text-muted-foreground">
                {w.cefr_level}
              </span>
              <div className="min-w-0 flex-1">
                <p lang="de" className="font-medium">
                  {wordLabel(w)}
                  {w.plural && <span className="text-muted-foreground">, die {w.plural}</span>}
                </p>
                <p className="text-sm text-muted-foreground">
                  {w.part_of_speech} · {w.translations.en}
                </p>
              </div>
              <StatusBadge status={w.status} submittedAt={w.submitted_at} />
              <LifecycleActions
                type="vocabulary"
                item={w}
                label={`"${w.lemma}"`}
                onDeleted={() => undefined}
              />
            </li>
          ))}
        </ul>
      )}
      {can(me, "content:write") && <NewWordForm />}
    </>
  );
}

function NewWordForm() {
  const create = useCreate("vocabulary");
  const [lemma, setLemma] = useState("");
  const [pos, setPos] = useState("noun");
  const [article, setArticle] = useState("der");
  const [plural, setPlural] = useState("");
  const [level, setLevel] = useState("A1");
  const [meaning, setMeaning] = useState("");
  const [example, setExample] = useState("");
  const [exampleEn, setExampleEn] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    const noun = pos === "noun";
    create.mutate(
      {
        lemma,
        part_of_speech: pos,
        article: noun ? article : null,
        plural: noun && plural ? plural : null,
        cefr_level: level,
        translations: { en: meaning },
        example_de: example || null,
        example_translations: exampleEn ? { en: exampleEn } : {},
      },
      {
        onSuccess: () => {
          toast.success("Word added");
          setLemma("");
          setPlural("");
          setMeaning("");
          setExample("");
          setExampleEn("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="mt-8 space-y-4 rounded-lg border border-dashed p-4">
      <h2 className="font-semibold">New word</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="word-lemma">Word</Label>
          <Input
            id="word-lemma"
            lang="de"
            value={lemma}
            onChange={(e) => setLemma(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="word-pos">Part of speech</Label>
          <Select value={pos} onValueChange={setPos}>
            <SelectTrigger id="word-pos" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="word-level">Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id="word-level" className="w-full">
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
        {pos === "noun" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="word-article">Article</Label>
              <Select value={article} onValueChange={setArticle}>
                <SelectTrigger id="word-article" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["der", "die", "das"].map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="word-plural">Plural (without article)</Label>
              <Input
                id="word-plural"
                lang="de"
                value={plural}
                onChange={(e) => setPlural(e.target.value)}
              />
            </div>
          </>
        )}
        <div className="space-y-2">
          <Label htmlFor="word-meaning">English meaning</Label>
          <Input
            id="word-meaning"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="word-example">Example sentence</Label>
          <Input
            id="word-example"
            lang="de"
            value={example}
            onChange={(e) => setExample(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="word-example-en">Example in English</Label>
          <Input
            id="word-example-en"
            value={exampleEn}
            onChange={(e) => setExampleEn(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={create.isPending}>
        Add word
      </Button>
    </form>
  );
}
