import { articles, reviewRatings, type GermanArticle, type ReviewRating } from "@deutschai/domain";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { CheckCircle2, Layers, XCircle } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, Text as Span, ScrollView, View } from "react-native";

import { Enter, ProgressFill } from "@/components/motion/enter";
import { SwipeCard } from "@/components/motion/swipe-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterChip } from "@/components/ui/filter-chip";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/ui/screen";
import { EmptyView, ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import {
  answerCard,
  useReviewQueue,
  useReviewStats,
  type Card as ReviewCard,
  type CardResult,
} from "@/lib/queries";
import { useAuth } from "@/lib/auth";
import { playHaptic } from "@/lib/haptics";
import { pending } from "@/lib/offline/outbox";
import { useSync } from "@/lib/offline/sync";
import { cn } from "@/lib/utils";
import type { SwipeGrade } from "@/lib/swipe";

type Mode = "all" | "meaning" | "article";

/**
 * Answers a card online, or queues the answer while offline (docs/OFFLINE.md). A queued
 * review is scheduled by the server from the time it was made. A request that fails on the
 * network is queued too; an answer the server refused is not.
 */
function useAnswerCard() {
  const sync = useSync();
  return useCallback(
    async (
      card: ReviewCard,
      body: { rating?: ReviewRating; article?: GermanArticle },
    ): Promise<CardResult> => {
      const queueIt = (): CardResult => {
        sync.record("review.answered", { card_id: card.id, ...body });
        const correct = body.article ? body.article === card.word.article : null;
        return {
          card,
          rating: body.article ? (correct ? "good" : "again") : body.rating!,
          correct,
          correct_article: body.article ? (card.word.article ?? null) : null,
        };
      };
      if (sync.online === false) return queueIt();
      try {
        return await answerCard(card.id, body);
      } catch (e) {
        if (e instanceof TypeError) return queueIt(); // fetch failed: no network
        throw e;
      }
    },
    [sync],
  );
}

/** Cards already answered offline and waiting to upload, so they aren't shown twice. */
function useQueuedCardIds(): Set<string> {
  const { session } = useAuth();
  const { pendingCount } = useSync();
  return useMemo(() => {
    if (!session) return new Set<string>();
    return new Set(
      pending(session.user.id)
        .filter((e) => e.type === "review.answered")
        .map((e) => String(e.payload.card_id)),
    );
    // pendingCount changes when the outbox does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, pendingCount]);
}
const MODES: { value: Mode; label: string }[] = [
  { value: "all", label: "Everything due" },
  { value: "meaning", label: "Meanings" },
  { value: "article", label: "der, die, das" },
];

/** Spaced-repetition reviews: meaning flashcards and the der/die/das trainer. */
export default function ReviewScreen() {
  const [mode, setMode] = useState<Mode>("all");
  const stats = useReviewStats();
  const queryClient = useQueryClient();
  return (
    <Screen
      edgeTop
      onRefresh={() => void queryClient.invalidateQueries({ queryKey: ["review"] })}
      refreshing={stats.isRefetching}
    >
      <View className="gap-1">
        <Text variant="title" accessibilityRole="header">
          Review
        </Text>
        <Text variant="muted" className="text-base">
          Words come back just before you would forget them. Rate each one honestly.
        </Text>
      </View>
      <View className="flex-row gap-3">
        {(
          [
            ["Due now", stats.data?.due_now],
            ["Due today", stats.data?.due_today],
            ["Done today", stats.data?.reviewed_today],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} accessible className="flex-1 gap-0.5 p-3">
            <Text variant="caption">{label}</Text>
            <Text variant="heading">{value ?? "–"}</Text>
          </Card>
        ))}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2"
      >
        {MODES.map((m) => (
          <FilterChip
            key={m.value}
            label={m.label}
            active={mode === m.value}
            onPress={() => setMode(m.value)}
          />
        ))}
      </ScrollView>
      <ReviewSession key={mode} kind={mode === "all" ? undefined : mode} />
    </Screen>
  );
}

function ReviewSession({ kind }: { kind?: ReviewCard["kind"] }) {
  const router = useRouter();
  const queue = useReviewQueue(kind);
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const queued = useQueuedCardIds();
  // Fixed for the session: answering offline mustn't shift the cards still to come.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cards = useMemo(() => (queue.data ?? []).filter((c) => !queued.has(c.id)), [queue.data]);
  const card = cards[index];

  const advance = useCallback(() => {
    setReviewed((n) => n + 1);
    setIndex((i) => i + 1);
    void queryClient.invalidateQueries({ queryKey: ["review", "stats"] });
    void queryClient.invalidateQueries({ queryKey: ["motivation"] });
  }, [queryClient]);

  if (queue.isPending) return <Skeleton className="h-72" />;
  if (queue.isError)
    return (
      <ErrorView
        error={queue.error}
        onRetry={() => void queue.refetch()}
        retrying={queue.isFetching}
      />
    );
  if (!card) {
    return reviewed > 0 ? (
      <Card accessibilityLiveRegion="polite" className="gap-3">
        <View className="flex-row items-center gap-2">
          <Icon as={CheckCircle2} color="success" />
          <Text variant="heading">Done for now</Text>
        </View>
        <Text variant="muted" className="text-base">
          You reviewed {reviewed} {reviewed === 1 ? "card" : "cards"}. Come back when more are due.
        </Text>
        <Button
          label="Check for more"
          variant="outline"
          onPress={() => {
            setIndex(0);
            setReviewed(0);
            void queue.refetch();
          }}
        />
      </Card>
    ) : (
      <EmptyView
        icon={Layers}
        title="Nothing to review right now"
        description="Complete a lesson to add its words. Cards you've learned come back when they're due."
        action={
          <Button
            label="Go to courses"
            variant="outline"
            size="sm"
            onPress={() => router.navigate("/courses")}
          />
        }
      />
    );
  }

  return (
    <View className="gap-3">
      <View className="gap-2">
        <Text variant="muted">
          Card {index + 1} of {cards.length}
        </Text>
        <ProgressFill value={index / cards.length} />
      </View>
      <Enter key={card.id}>
        {card.kind === "article" ? (
          <ArticleCard card={card} onDone={advance} />
        ) : (
          <MeaningCard card={card} onDone={advance} />
        )}
      </Enter>
    </View>
  );
}

/**
 * See the German word, recall the meaning, reveal it, then rate how well you remembered: with
 * the four buttons, or by swiping the card right ("Good") or left ("Again"). Both save the
 * same way.
 */
function MeaningCard({ card, onDone }: { card: ReviewCard; onDone: () => void }) {
  const toast = useToast();
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState<ReviewRating | null>(null);
  const word = card.word;
  const answer = useAnswerCard();

  async function rate(rating: ReviewRating): Promise<boolean> {
    setBusy(rating);
    playHaptic("graded");
    try {
      await answer(card, { rating });
      onDone();
      return true;
    } catch (e) {
      toast(errorMessage(e), "error");
      setBusy(null);
      return false;
    }
  }

  return (
    <SwipeCard enabled={revealed && busy === null} onGrade={(grade: SwipeGrade) => rate(grade)}>
      <Card className="gap-5 p-5">
        <Text variant="muted">What does this mean?</Text>
        <View className="gap-1">
          <Text variant="display">
            {word.article && <Span className="text-muted-foreground">{word.article} </Span>}
            {word.lemma}
          </Text>
          {word.plural && <Text variant="muted">Plural: die {word.plural}</Text>}
        </View>
        {!revealed ? (
          <Button label="Show meaning" onPress={() => setRevealed(true)} />
        ) : (
          <View className="gap-5">
            <View accessibilityLiveRegion="polite" className="gap-1 border-t border-border pt-4">
              <Text variant="heading">{word.translations.en}</Text>
              {word.example_de && (
                <Text variant="muted" className="text-base italic">
                  {word.example_de}
                </Text>
              )}
              {word.example_translations.en && (
                <Text variant="muted" className="text-base">
                  {word.example_translations.en}
                </Text>
              )}
            </View>
            <View className="gap-2">
              <Text variant="label">How well did you remember?</Text>
              <View className="flex-row flex-wrap gap-2">
                {reviewRatings.map((r) => (
                  <Pressable
                    key={r.value}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.label}: ${r.hint}`}
                    accessibilityState={{ disabled: busy !== null, busy: busy === r.value }}
                    disabled={busy !== null}
                    onPress={() => void rate(r.value)}
                    className={cn(
                      "min-h-14 grow basis-[45%] items-center justify-center rounded-lg border px-3 py-2 active:opacity-80",
                      r.value === "good" ? "border-primary bg-primary" : "border-input bg-card",
                      busy !== null && busy !== r.value && "opacity-50",
                    )}
                  >
                    <Text
                      variant="body"
                      className={cn(
                        "font-semibold",
                        r.value === "good" && "text-primary-foreground",
                      )}
                    >
                      {r.label}
                    </Text>
                    <Text
                      variant="caption"
                      className={r.value === "good" ? "text-primary-foreground" : undefined}
                    >
                      {r.hint}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text variant="caption">Or swipe the card: right for Good, left for Again.</Text>
            </View>
          </View>
        )}
      </Card>
    </SwipeCard>
  );
}

/** See a noun, choose der, die or das. The server checks it and schedules the card. */
function ArticleCard({ card, onDone }: { card: ReviewCard; onDone: () => void }) {
  const toast = useToast();
  const [result, setResult] = useState<CardResult | null>(null);
  const [picked, setPicked] = useState<GermanArticle | null>(null);
  const [busy, setBusy] = useState(false);
  const word = card.word;
  const answerCard = useAnswerCard();

  async function choose(article: GermanArticle) {
    setBusy(true);
    setPicked(article);
    try {
      const answer = await answerCard(card, { article });
      setResult(answer);
      playHaptic(answer.correct ? "correct" : "wrong");
      AccessibilityInfo.announceForAccessibility(
        `${answer.correct ? "Correct" : "Not quite"}: ${answer.correct_article} ${word.lemma}`,
      );
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="gap-5 p-5">
      <Text variant="muted">Which article?</Text>
      <View className="gap-1">
        <Text variant="display">
          <Span className="text-muted-foreground">___ </Span>
          {word.lemma}
        </Text>
        <Text variant="muted" className="text-base">
          {word.translations.en}
        </Text>
      </View>
      <View accessibilityLabel="Choose the article" className="flex-row gap-2">
        {articles.map((article) => {
          const isCorrect = result !== null && article === result.correct_article;
          const isWrongPick = result !== null && !result.correct && article === picked;
          return (
            <Pressable
              key={article}
              accessibilityRole="button"
              accessibilityLabel={article}
              accessibilityState={{ disabled: busy || result !== null }}
              disabled={busy || result !== null}
              onPress={() => void choose(article)}
              className={cn(
                "min-h-14 flex-1 items-center justify-center rounded-lg border border-input bg-card active:opacity-80",
                isCorrect && "border-success bg-success/10",
                isWrongPick && "border-destructive bg-destructive/10",
              )}
            >
              <Text variant="subheading" className="font-heading text-xl">
                {article}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {result && (
        <View className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon
              as={result.correct ? CheckCircle2 : XCircle}
              color={result.correct ? "success" : "destructive"}
            />
            <Text variant="subheading">
              {result.correct ? "Correct:" : "Not quite:"} {result.correct_article} {word.lemma}
            </Text>
          </View>
          {word.plural && <Text variant="muted">Plural: die {word.plural}</Text>}
          <Button label="Next card" onPress={onDone} />
        </View>
      )}
    </Card>
  );
}
