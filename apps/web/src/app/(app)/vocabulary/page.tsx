"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deutschai/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@deutschai/ui/dropdown-menu";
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
import { Spinner } from "@deutschai/ui/spinner";
import {
  CheckIcon,
  DoorOpenIcon,
  FlaskConicalIcon,
  FolderPlusIcon,
  LanguagesIcon,
  LayersIcon,
  PlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { VocabFlashcardDeck } from "@/components/aaa/vocab-flashcard-deck";
import { VocabApartmentPanel } from "@/components/universe/vocab-apartment-panel";
import { WordCard } from "@/components/learning/word-card";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import {
  useAddCards,
  useAddToCollection,
  useCardsForWords,
  useCollection,
  useCollections,
  useCreateCollection,
  useDeleteCollection,
  useRemoveFromCollection,
  useRenameCollection,
  useReviewStats,
  useVocabulary,
  type CefrLevel,
  type Word,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const ALL = "all";
const KINDS = [
  { value: ALL, label: "All words" },
  { value: "noun", label: "Nouns" },
  { value: "verb", label: "Verbs" },
  { value: "adjective", label: "Adjectives" },
  { value: "phrase", label: "Phrases" },
] as const;

export default function VocabularyPage() {
  const [tab, setTab] = useState<"search" | "collections">("search");
  const initialQuery = useSearchParams().get("q") ?? "";
  const stats = useReviewStats();
  const due = stats.data?.due_now ?? 0;
  return (
    <>
      <header className="aaa-surface mb-7 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-stamp/18 text-stamp sm:grid">
              <LanguagesIcon className="size-6" aria-hidden />
            </span>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
                3D Flashcards · Spaced Repetition · Articles &amp; Plurals
              </p>
              <h1 className="font-heading text-3xl font-semibold text-[#F7F2E9] sm:text-4xl">
                Vocabulary Studio
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#DCE7DB]/85">
                Train German nouns with tactile 3D flip cards, der/die/das article drills, spoken
                pronunciation, spaced repetition, and custom collections.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="rounded-2xl border border-white/15 bg-white/8 px-3.5 py-2 text-center">
              <span className="block font-heading text-xl font-semibold text-stamp tabular-nums">
                {due}
              </span>
              <span className="text-[11px] text-[#DCE7DB]/75">Due now</span>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/8 px-3.5 py-2 text-center">
              <span className="block font-heading text-xl font-semibold text-[#F7F2E9] tabular-nums">
                {stats.data?.total_cards ?? 0}
              </span>
              <span className="text-[11px] text-[#DCE7DB]/75">In deck</span>
            </div>
          </div>
        </div>
      </header>
      <VocabApartmentPanel />
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <Link
          href="/review"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-colors hover:bg-primary/90"
        >
          <LayersIcon className="size-4" aria-hidden />
          Flashcards
          {due > 0 && (
            <span className="rounded-full bg-stamp px-2 py-0.5 text-xs font-semibold text-stamp-foreground">
              {due} due
            </span>
          )}
        </Link>
        <Link
          href="/vocabulary/rooms"
          className="inline-flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input"
        >
          <DoorOpenIcon className="size-4" aria-hidden />
          Word rooms
        </Link>
        <Link
          href="/lab"
          className="inline-flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input"
        >
          <FlaskConicalIcon className="size-4" aria-hidden />
          Der/Die/Das &amp; Verb Lab
        </Link>
        <div role="tablist" aria-label="Vocabulary" className="flex flex-wrap gap-2">
          {(["search", "collections"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "h-10 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input",
                tab === t &&
                  "border-primary bg-secondary text-secondary-foreground hover:border-primary",
              )}
            >
              {t === "search" ? "Word lists" : "My collections"}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel">
        {tab === "search" ? (
          <WordSearch key={initialQuery} initialQuery={initialQuery} />
        ) : (
          <Collections />
        )}
      </div>
    </>
  );
}

function WordSearch({ initialQuery }: { initialQuery: string }) {
  // Opened from the app search with a word: start with it in the box.
  const [q, setQ] = useState(initialQuery);
  const [level, setLevel] = useState<string>(ALL);
  const [kind, setKind] = useState<string>(ALL);
  const query = useDeferredValue(q.trim());
  const words = useVocabulary({
    q: query || undefined,
    level: level === ALL ? undefined : (level as CefrLevel),
    part_of_speech: kind === ALL ? undefined : (kind as Word["part_of_speech"]),
  });
  const items = words.data?.pages.flatMap((p) => p.items) ?? [];
  const cards = useCardsForWords(items.map((w) => w.id));
  const studied = new Set((cards.data ?? []).map((c) => c.word.id));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem_10rem]">
        <div className="space-y-2">
          <Label htmlFor="vocab-q">Search</Label>
          <Input
            id="vocab-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="German or English, for example Haus or house"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="vocab-level">Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id="vocab-level" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All levels</SelectItem>
              {cefrLevels.slice(0, 5).map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vocab-kind">Type</Label>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger id="vocab-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KINDS.map((k) => (
                <SelectItem key={k.value} value={k.value}>
                  {k.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {words.isPending ? (
        <ListSkeleton rows={4} label="Searching" />
      ) : words.isError ? (
        <ErrorState
          error={words.error}
          onRetry={() => void words.refetch()}
          retrying={words.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={LanguagesIcon}
          title="No words found"
          description={
            query
              ? `Nothing matches “${query}”. Check the spelling, or search in English.`
              : "No words are published yet."
          }
        />
      ) : (
        <>
          <VocabFlashcardDeck words={items} />
          <ul className="grid gap-3 sm:grid-cols-2" aria-busy={words.isFetching}>
            {items.map((word) => (
              <li key={word.id}>
                <WordCard
                  word={word}
                  className="h-full"
                  actions={<WordActions word={word} studied={studied.has(word.id)} />}
                />
              </li>
            ))}
          </ul>
          {words.hasNextPage && (
            <Button
              variant="outline"
              onClick={() => void words.fetchNextPage()}
              disabled={words.isFetchingNextPage}
            >
              {words.isFetchingNextPage && <Spinner label="Loading more" />}
              Load more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function WordActions({ word, studied }: { word: Word; studied: boolean }) {
  const addCards = useAddCards();
  const collections = useCollections();
  const addTo = useAddToCollection();
  const [creating, setCreating] = useState(false);
  return (
    <>
      {studied ? (
        <span className="inline-flex h-9 items-center gap-1.5 text-sm text-success">
          <CheckIcon className="size-4" aria-hidden />
          In your reviews
        </span>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={addCards.isPending}
          onClick={() =>
            addCards.mutate([word.id], {
              onSuccess: () => toast.success(`${word.lemma} added to your reviews`),
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        >
          <PlusIcon aria-hidden />
          Study
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" aria-label={`Add ${word.lemma} to a collection`}>
            <FolderPlusIcon aria-hidden />
            Collect
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel>Add to collection</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {(collections.data ?? []).map((c) => (
            <DropdownMenuItem
              key={c.id}
              onSelect={() =>
                addTo.mutate(
                  { id: c.id, wordIds: [word.id] },
                  {
                    onSuccess: () => toast.success(`Added to ${c.name}`),
                    onError: (e) => toast.error(errorMessage(e)),
                  },
                )
              }
            >
              {c.name}
            </DropdownMenuItem>
          ))}
          {collections.data?.length === 0 && (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">No collections yet.</p>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>New collection…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <NewCollectionDialog open={creating} onOpenChange={setCreating} addWord={word} />
    </>
  );
}

function NewCollectionDialog({
  open,
  onOpenChange,
  addWord,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  addWord?: Word;
}) {
  const create = useCreateCollection();
  const addTo = useAddToCollection();
  const [name, setName] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(name, {
      onSuccess: (collection) => {
        const created = collection as { id: string; name: string };
        if (addWord) addTo.mutate({ id: created.id, wordIds: [addWord.id] });
        toast.success(
          addWord ? `Created ${created.name} with ${addWord.lemma}` : `Created ${created.name}`,
        );
        setName("");
        onOpenChange(false);
      },
      onError: (e) => toast.error(errorMessage(e)),
    });
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>New collection</DialogTitle>
            <DialogDescription>
              Group words you want to keep together, such as “Hospital words”.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="collection-name">Name</Label>
            <Input
              id="collection-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={create.isPending}>
              Create collection
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Collections() {
  const collections = useCollections();
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const items = collections.data ?? [];
  const current = selected ?? items[0]?.id ?? null;

  if (collections.isPending) return <ListSkeleton rows={3} label="Loading collections" />;
  if (collections.isError)
    return <ErrorState error={collections.error} onRetry={() => void collections.refetch()} />;
  return (
    <div className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="space-y-3">
        {items.length === 0 ? (
          <EmptyState
            icon={FolderPlusIcon}
            title="No collections yet"
            description="Create one here, or use Collect on any word."
            action={
              <Button size="sm" onClick={() => setCreating(true)}>
                New collection
              </Button>
            }
          />
        ) : (
          <>
            <ul className="space-y-1" aria-label="Your collections">
              {items.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={current === c.id ? "true" : undefined}
                    onClick={() => setSelected(c.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-accent",
                      current === c.id && "bg-secondary text-secondary-foreground",
                    )}
                  >
                    {c.name}
                    <span className="text-muted-foreground">{c.word_count}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
              <PlusIcon aria-hidden />
              New collection
            </Button>
          </>
        )}
        <NewCollectionDialog open={creating} onOpenChange={setCreating} />
      </div>
      {current && <CollectionView id={current} onDeleted={() => setSelected(null)} />}
    </div>
  );
}

function CollectionView({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const collection = useCollection(id);
  const remove = useRemoveFromCollection();
  const rename = useRenameCollection();
  const del = useDeleteCollection();
  const addCards = useAddCards();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState("");
  if (collection.isPending) return <ListSkeleton rows={3} label="Loading words" />;
  if (collection.isError)
    return <ErrorState error={collection.error} onRetry={() => void collection.refetch()} />;
  const data = collection.data;
  return (
    <section aria-labelledby="collection-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="collection-title" className="text-2xl font-semibold">
          {data.name}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={data.words.length === 0 || addCards.isPending}
            onClick={() =>
              addCards.mutate(
                data.words.map((w) => w.id),
                {
                  onSuccess: ({ added }) =>
                    toast.success(
                      added
                        ? `${added} new review cards added`
                        : "These words are already in your reviews",
                    ),
                  onError: (e) => toast.error(errorMessage(e)),
                },
              )
            }
          >
            Study all
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setName(data.name);
              setRenaming(true);
            }}
          >
            Rename
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={() => setConfirming(true)}
          >
            Delete
          </Button>
        </div>
      </div>
      {data.words.length === 0 ? (
        <EmptyState
          icon={LanguagesIcon}
          title="This collection is empty"
          description="Use Collect on any word in the Words tab to add it here."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.words.map((word) => (
            <li key={word.id}>
              <WordCard
                word={word}
                className="h-full"
                actions={
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      remove.mutate(
                        { id, wordId: word.id },
                        { onError: (e) => toast.error(errorMessage(e)) },
                      )
                    }
                  >
                    Remove
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              rename.mutate(
                { id, name },
                {
                  onSuccess: () => {
                    toast.success("Collection renamed");
                    setRenaming(false);
                  },
                  onError: (err) => toast.error(errorMessage(err)),
                },
              );
            }}
          >
            <DialogHeader>
              <DialogTitle>Rename collection</DialogTitle>
              <DialogDescription>
                Collection names must be different from each other.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="rename-collection">Name</Label>
              <Input
                id="rename-collection"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="ghost">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={rename.isPending}>
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{data.name}”?</DialogTitle>
            <DialogDescription>
              The collection goes; the words stay in the dictionary and in your reviews.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={del.isPending}
              onClick={() =>
                del.mutate(id, {
                  onSuccess: () => {
                    toast.success("Collection deleted");
                    setConfirming(false);
                    onDeleted();
                  },
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Delete collection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
