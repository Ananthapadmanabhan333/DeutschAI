"use client";

import { CheckIcon, LanguagesIcon, PlusIcon, ScanEyeIcon, Volume2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { wordWithArticle } from "@/components/learning/word-card";
import { SceneHost } from "@/components/three/scene-host";
import type { RoomSceneProps } from "@/components/three/scenes/room-scene";
import { useNouns } from "@/lib/api/room-words";
import { useAddCards, useCardsForWords, type Word } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import {
  furnishRoom,
  missingNote,
  roomById,
  rooms,
  type FurnishedRoom,
  type RoomId,
} from "@/lib/vocab-rooms";

import { RoomFallback } from "./room-fallback";

const loadRoomScene = () => import("@/components/three/scenes/room-scene");

const PARTS: Record<string, string> = { noun: "Noun" };

/**
 * The vocabulary rooms page (animation stage 7): a kitchen, a restaurant and a city square
 * whose objects are words from the dictionary. The room picker, the word list and the word
 * panel are the controls; the 3D room follows the chosen word and can also be clicked.
 * "Study" adds the word to spaced-repetition review, as on the vocabulary page.
 */
export function VocabularyRooms() {
  const nouns = useNouns();
  const [roomId, setRoomId] = useState<RoomId>(() => {
    if (typeof window === "undefined") return "kitchen";
    const param = new URLSearchParams(window.location.search).get("room");
    return param === "restaurant" || param === "city" || param === "kitchen" ? param : "kitchen";
  });
  const [chosenIn, setChosenIn] = useState<Partial<Record<RoomId, string>>>({});
  const [overview, setOverview] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("room");
    if (param === "restaurant" || param === "city" || param === "kitchen") {
      // Sync deep-link from 3D World hotspot cleanly without triggering SSR mismatch
      queueMicrotask(() => setRoomId(param));
    }
  }, []);

  const furnished = useMemo<FurnishedRoom | null>(
    () => (nouns.data ? furnishRoom(roomById(roomId), nouns.data) : null),
    [nouns.data, roomId],
  );
  const ids = furnished?.objects.map((o) => o.word.id) ?? [];
  const cards = useCardsForWords(ids);

  if (nouns.isError && !nouns.data)
    return (
      <ErrorState
        title="The rooms didn't load"
        error={nouns.error}
        onRetry={() => void nouns.refetch()}
        retrying={nouns.isFetching}
      />
    );
  if (!furnished)
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-busy="true">
        <span className="sr-only">Loading the rooms</span>
        <Skeleton className="aspect-[4/3] rounded-3xl lg:aspect-auto lg:h-[560px]" />
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    );

  const chosenKey =
    furnished.objects.find((o) => o.key === chosenIn[roomId])?.key ??
    furnished.objects[0]?.key ??
    null;
  const chosen = furnished.objects.find((o) => o.key === chosenKey) ?? null;
  const studied = new Set((cards.data ?? []).map((card) => card.word.id));
  const note = missingNote(furnished.missing);

  const choose = (key: string) => {
    setChosenIn((current) => ({ ...current, [roomId]: key }));
    setOverview(false);
  };
  const sceneProps: RoomSceneProps = {
    room: roomId,
    objects: furnished.objects.map(({ key, word }) => ({ key, label: wordWithArticle(word) })),
    chosen: chosenKey,
    overview: overview || !chosenKey,
    onSelect: choose,
  };

  return (
    <div className="space-y-6">
      <RoomPicker
        current={roomId}
        onPick={(id) => {
          setRoomId(id);
          setOverview(true);
        }}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <SceneHost
            load={loadRoomScene}
            decorative={false}
            sceneProps={sceneProps}
            className="aspect-[4/3] min-h-[290px] rounded-3xl bg-sidebar shadow-raised sm:aspect-[16/10] lg:aspect-auto lg:h-[560px]"
            fallback={
              <RoomFallback room={roomId} objects={sceneProps.objects} chosen={chosenKey} />
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Choose a word from the list, or click an object in the room.
            </p>
            {chosen && (
              <Button
                variant="outline"
                size="sm"
                aria-pressed={overview}
                onClick={() => setOverview((o) => !o)}
              >
                <ScanEyeIcon aria-hidden />
                {overview ? (
                  <>
                    Look at <span lang="de">{wordWithArticle(chosen.word)}</span>
                  </>
                ) : (
                  "Show the whole room"
                )}
              </Button>
            )}
          </div>
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </div>

        <div className="min-w-0 space-y-6">
          {furnished.objects.length === 0 ? (
            <EmptyState
              icon={LanguagesIcon}
              title="No words for this room yet"
              description="Objects appear here once their words are published in the dictionary."
            />
          ) : (
            <>
              <WordList room={furnished} chosen={chosenKey} studied={studied} onChoose={choose} />
              {chosen && (
                <WordPanel
                  word={chosen.word}
                  studied={studied.has(chosen.word.id)}
                  checking={cards.isPending && ids.length > 0}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function RoomPicker({ current, onPick }: { current: RoomId; onPick: (id: RoomId) => void }) {
  return (
    <ul
      aria-label="Rooms"
      className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
    >
      {rooms.map((room) => (
        <li key={room.id} className="shrink-0">
          <button
            type="button"
            aria-pressed={room.id === current}
            onClick={() => onPick(room.id)}
            className={cn(
              "h-10 whitespace-nowrap rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input",
              room.id === current &&
                "border-primary bg-secondary text-secondary-foreground hover:border-primary",
            )}
          >
            <span lang="de">
              {room.article} {room.noun}
            </span>
            <span className="font-normal text-muted-foreground max-sm:sr-only">
              {" "}
              · {room.english}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function WordList({
  room,
  chosen,
  studied,
  onChoose,
}: {
  room: FurnishedRoom;
  chosen: string | null;
  studied: Set<string>;
  onChoose: (key: string) => void;
}) {
  return (
    <section aria-labelledby="room-words-title">
      <h2 id="room-words-title" className="mb-3 text-lg font-semibold">
        Words in <span lang="de">{`${room.room.article} ${room.room.noun}`}</span>
      </h2>
      <ul className="flex flex-wrap gap-2">
        {room.objects.map(({ key, word }) => {
          const isChosen = key === chosen;
          return (
            <li key={key}>
              <button
                type="button"
                aria-pressed={isChosen}
                onClick={() => onChoose(key)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3 text-sm shadow-card transition-colors hover:border-input",
                  isChosen && "border-primary ring-2 ring-primary/25 hover:border-primary",
                )}
              >
                <span lang="de">
                  {word.article && (
                    <>
                      <span className="text-muted-foreground">{word.article}</span>{" "}
                    </>
                  )}
                  <span className="font-medium">{word.lemma}</span>
                </span>
                {studied.has(word.id) && (
                  <>
                    <CheckIcon className="size-3.5 text-success" aria-hidden />
                    <span className="sr-only">(in your reviews)</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function speakGerman(text: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function WordPanel({
  word,
  studied,
  checking,
}: {
  word: Word;
  studied: boolean;
  checking: boolean;
}) {
  const addCards = useAddCards();
  const fullPhrase = wordWithArticle(word);
  return (
    <section
      aria-labelledby="room-word-title"
      className="rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="room-word-title" lang="de" className="font-heading text-2xl font-semibold">
            {word.article && (
              <>
                <span className="font-normal text-muted-foreground">{word.article}</span>{" "}
              </>
            )}
            {word.lemma}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Pronounce ${fullPhrase}`}
            onClick={() => speakGerman(fullPhrase)}
            className="h-8 rounded-full px-2.5 text-muted-foreground hover:text-primary"
          >
            <Volume2Icon className="size-4" aria-hidden />
            <span className="text-xs">Listen</span>
          </Button>
        </div>
        <span className="mt-1.5 shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
          {word.cefr_level} · {PARTS[word.part_of_speech] ?? word.part_of_speech}
        </span>
      </div>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-muted-foreground">Meaning</dt>
          <dd className="font-medium">{word.translations.en ?? "–"}</dd>
        </div>
        {word.plural && (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-muted-foreground">Plural</dt>
            <dd lang="de">die {word.plural}</dd>
          </div>
        )}
      </dl>
      {word.example_de && (
        <p className="mt-4 border-l-2 border-stamp pl-3 text-sm">
          <span lang="de" className="italic">
            {word.example_de}
          </span>
          {word.example_translations.en && (
            <span className="block text-muted-foreground">{word.example_translations.en}</span>
          )}
        </p>
      )}
      <div className="mt-5">
        {studied ? (
          <p className="inline-flex h-9 items-center gap-1.5 text-sm text-success">
            <CheckIcon className="size-4" aria-hidden />
            In your reviews
          </p>
        ) : (
          <Button
            size="sm"
            disabled={addCards.isPending || checking}
            onClick={() =>
              addCards.mutate([word.id], {
                onSuccess: () => toast.success(`${wordWithArticle(word)} added to your reviews`),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            <PlusIcon aria-hidden />
            Study
          </Button>
        )}
      </div>
    </section>
  );
}
