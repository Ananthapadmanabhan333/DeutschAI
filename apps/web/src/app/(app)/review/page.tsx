"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, LayersIcon, XCircleIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import {
  answerCard,
  useReviewQueue,
  useReviewStats,
  type Card,
  type CardResult,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

type Mode = "all" | "meaning" | "article";
const MODES: { value: Mode; label: string }[] = [
  { value: "all", label: "Everything due" },
  { value: "meaning", label: "Meanings" },
  { value: "article", label: "der, die, das" },
];
const RATINGS = [
  { value: "again", label: "Again", hint: "I forgot" },
  { value: "hard", label: "Hard", hint: "With effort" },
  { value: "good", label: "Good", hint: "I knew it" },
  { value: "easy", label: "Easy", hint: "Instantly" },
] as const;
const ARTICLES = ["der", "die", "das"] as const;

export default function ReviewPage() {
  const [mode, setMode] = useState<Mode>("all");
  const stats = useReviewStats();
  return (
    <>
      <PageHeader
        title="Review"
        description="Words come back just before you would forget them. Rate each one honestly; the schedule adapts."
      />
      <dl className="mb-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Due now", stats.data?.due_now],
          ["Due today", stats.data?.due_today],
          ["Reviewed today", stats.data?.reviewed_today],
          ["Cards in total", stats.data?.total_cards],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border bg-card px-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-heading text-2xl font-semibold">{value ?? "–"}</dd>
          </div>
        ))}
      </dl>
      <div
        role="tablist"
        aria-label="What to review"
        className="mb-6 inline-flex flex-wrap rounded-md border bg-card p-1"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            role="tab"
            type="button"
            aria-selected={mode === m.value}
            onClick={() => setMode(m.value)}
            className={cn(
              "h-9 rounded-sm px-4 text-sm font-medium text-muted-foreground hover:text-foreground",
              mode === m.value && "bg-secondary text-secondary-foreground",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <ReviewSession key={mode} kind={mode === "all" ? undefined : mode} />
      </div>
    </>
  );
}

function ReviewSession({ kind }: { kind?: Card["kind"] }) {
  const queue = useReviewQueue(kind);
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const cards = queue.data ?? [];
  const card = cards[index];

  const advance = useCallback(() => {
    setReviewed((n) => n + 1);
    setIndex((i) => i + 1);
    void queryClient.invalidateQueries({ queryKey: ["review", "stats"] });
  }, [queryClient]);

  if (queue.isPending) return <Skeleton className="h-72 max-w-2xl" />;
  if (queue.isError)
    return (
      <ErrorState
        error={queue.error}
        onRetry={() => void queue.refetch()}
        retrying={queue.isFetching}
      />
    );
  if (!card) {
    return reviewed > 0 ? (
      <div role="status" className="max-w-2xl space-y-4 rounded-xl border bg-card p-6">
        <p className="flex items-center gap-2 text-2xl font-semibold">
          <CheckCircle2Icon className="size-6 text-success" aria-hidden />
          Done for now
        </p>
        <p className="text-muted-foreground">
          You reviewed {reviewed} {reviewed === 1 ? "card" : "cards"}. Come back when more are due.
        </p>
        <Button
          variant="outline"
          onClick={() => {
            setIndex(0);
            setReviewed(0);
            void queue.refetch();
          }}
        >
          Check for more
        </Button>
      </div>
    ) : (
      <EmptyState
        icon={LayersIcon}
        title="Nothing to review right now"
        description="Complete a lesson or press Study on a word to add cards. Cards you've learned come back when they're due."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/vocabulary">Find words to study</Link>
          </Button>
        }
        className="max-w-2xl"
      />
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Card {index + 1} of {cards.length}
        </p>
        <Progress value={(index / cards.length) * 100} aria-label="Review progress" />
      </div>
      {card.kind === "article" ? (
        <ArticleCard key={card.id} card={card} onDone={advance} />
      ) : (
        <MeaningCard key={card.id} card={card} onDone={advance} />
      )}
    </div>
  );
}

/** See the German word, recall the meaning, then rate how well you remembered. */
function MeaningCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);
  const word = card.word;

  const rate = useCallback(
    async (rating: (typeof RATINGS)[number]["value"]) => {
      setBusy(true);
      try {
        await answerCard(card.id, { rating });
        onDone();
      } catch (e) {
        toast.error(errorMessage(e));
        setBusy(false);
      }
    },
    [card.id, onDone],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
        return;
      if (!revealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        setRevealed(true);
      } else if (revealed && !busy && ["1", "2", "3", "4"].includes(event.key)) {
        void rate(RATINGS[Number(event.key) - 1]!.value);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, busy, rate]);

  useEffect(() => {
    if (revealed) revealRef.current?.focus();
  }, [revealed]);

  return (
    <div className="space-y-6 rounded-xl border bg-card p-6 sm:p-8">
      <p className="text-sm text-muted-foreground">What does this mean?</p>
      <p lang="de" className="font-heading text-4xl font-semibold">
        {word.article && <span className="text-muted-foreground">{word.article} </span>}
        {word.lemma}
      </p>
      {word.plural && (
        <p lang="de" className="text-muted-foreground">
          Plural: die {word.plural}
        </p>
      )}
      {!revealed ? (
        <Button size="lg" onClick={() => setRevealed(true)}>
          Show meaning
        </Button>
      ) : (
        <div ref={revealRef} tabIndex={-1} className="space-y-6 outline-none">
          <div className="space-y-1 border-t pt-5">
            <p className="text-2xl font-semibold">{word.translations.en}</p>
            {word.example_de && (
              <p className="text-muted-foreground">
                <span lang="de" className="italic">
                  {word.example_de}
                </span>
                {word.example_translations.en && (
                  <span className="block">{word.example_translations.en}</span>
                )}
              </p>
            )}
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">How well did you remember?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {RATINGS.map((r, i) => (
                <Button
                  key={r.value}
                  variant={r.value === "good" ? "default" : "outline"}
                  className="h-auto flex-col py-2"
                  disabled={busy}
                  onClick={() => void rate(r.value)}
                >
                  <span>{r.label}</span>
                  <span className="text-xs font-normal opacity-80">
                    {r.hint} · {i + 1}
                  </span>
                </Button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Keyboard: Space shows the meaning, 1–4 rate it.
      </p>
    </div>
  );
}

/** See a noun, choose der, die or das. Checked by the server. */
function ArticleCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const [result, setResult] = useState<CardResult | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const word = card.word;

  const choose = useCallback(
    async (article: (typeof ARTICLES)[number]) => {
      setBusy(true);
      setPicked(article);
      try {
        setResult(await answerCard(card.id, { article }));
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setBusy(false);
      }
    },
    [card.id],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!result && !busy && ["1", "2", "3"].includes(event.key))
        void choose(ARTICLES[Number(event.key) - 1]!);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result, busy, choose]);

  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  return (
    <div className="space-y-6 rounded-xl border bg-card p-6 sm:p-8">
      <p className="text-sm text-muted-foreground">Which article?</p>
      <p lang="de" className="font-heading text-4xl font-semibold">
        <span className="text-muted-foreground">___ </span>
        {word.lemma}
      </p>
      <p className="text-muted-foreground">{word.translations.en}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Choose the article">
        {ARTICLES.map((article, i) => (
          <Button
            key={article}
            lang="de"
            size="lg"
            variant="outline"
            disabled={busy || result !== null}
            onClick={() => void choose(article)}
            className={cn(
              "h-14 text-xl disabled:opacity-100",
              result && article === result.correct_article && "border-success bg-success/10",
              result &&
                !result.correct &&
                article === picked &&
                "border-destructive bg-destructive/10",
            )}
          >
            {article} <span className="sr-only">(key {i + 1})</span>
          </Button>
        ))}
      </div>
      {result && (
        <div role="status" className="space-y-4">
          <p className="flex items-center gap-2 text-lg font-semibold">
            {result.correct ? (
              <CheckCircle2Icon className="size-5 text-success" aria-hidden />
            ) : (
              <XCircleIcon className="size-5 text-destructive" aria-hidden />
            )}
            {result.correct ? "Correct:" : "Not quite:"}
            <span lang="de">
              {result.correct_article} {word.lemma}
            </span>
          </p>
          {word.plural && (
            <p lang="de" className="text-muted-foreground">
              Plural: die {word.plural}
            </p>
          )}
          <Button ref={nextRef} size="lg" onClick={onDone}>
            Next card
          </Button>
        </div>
      )}
      {!result && <p className="text-xs text-muted-foreground">Keyboard: 1 der, 2 die, 3 das.</p>}
    </div>
  );
}
