"use client";

import { Button } from "@deutschai/ui/button";
import { errorMessage } from "@deutschai/ui/error-state";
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
import { Textarea } from "@deutschai/ui/textarea";
import { XIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { RecordingSelect } from "@/components/audio-review";
import { useCreate, useList, type Exercise, type GrammarTopic, type Word } from "@/lib/admin-api";

const KINDS = [
  { value: "text", label: "Explanation text" },
  { value: "example", label: "Example sentence" },
  { value: "vocabulary_list", label: "Word list" },
  { value: "grammar_note", label: "Grammar topic" },
  { value: "exercise", label: "Exercise" },
  { value: "audio", label: "Recording" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

export function wordLabel(word: Pick<Word, "lemma" | "article">) {
  return word.article ? `${word.article} ${word.lemma}` : word.lemma;
}

/** Searches all words (drafts too) and collects a selection. */
export function WordPicker({
  selected,
  onChange,
}: {
  selected: Word[];
  onChange: (words: Word[]) => void;
}) {
  const [q, setQ] = useState("");
  const results = useList<Word>(
    "vocabulary",
    { q: q.trim() || undefined, limit: 8 },
    q.trim().length > 0,
  );
  return (
    <div className="space-y-2">
      <Label htmlFor="word-search">Words</Label>
      <Input
        id="word-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search German or English"
      />
      {q.trim() && (
        <ul className="max-h-48 overflow-y-auto rounded-md border" aria-label="Search results">
          {(results.data?.items ?? []).map((word) => (
            <li key={word.id}>
              <button
                type="button"
                disabled={selected.some((s) => s.id === word.id)}
                onClick={() => onChange([...selected, word])}
                className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-50"
              >
                <span lang="de">{wordLabel(word)}</span>
                <span className="text-muted-foreground">{word.translations.en}</span>
              </button>
            </li>
          ))}
          {results.data?.items.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted-foreground">No words found.</li>
          )}
        </ul>
      )}
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Selected words">
          {selected.map((word) => (
            <li
              key={word.id}
              className="inline-flex items-center gap-1 rounded-full border bg-secondary px-3 py-1 text-sm"
            >
              <span lang="de">{wordLabel(word)}</span>
              <button
                type="button"
                aria-label={`Remove ${word.lemma}`}
                onClick={() => onChange(selected.filter((s) => s.id !== word.id))}
              >
                <XIcon className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Adds a content block to the end of a lesson. */
export function BlockForm({
  lessonId,
  nextPosition,
  exercises,
  topics,
}: {
  lessonId: string;
  nextPosition: number;
  exercises: Exercise[];
  topics: GrammarTopic[];
}) {
  const create = useCreate("lesson-contents");
  const [kind, setKind] = useState<Kind>("text");
  const [text, setText] = useState("");
  const [german, setGerman] = useState("");
  const [english, setEnglish] = useState("");
  const [note, setNote] = useState("");
  const [words, setWords] = useState<Word[]>([]);
  const [topicId, setTopicId] = useState("");
  const [exerciseId, setExerciseId] = useState("");
  const [audioId, setAudioId] = useState("");
  const [showTranscript, setShowTranscript] = useState<"after_listening" | "always">(
    "after_listening",
  );

  function block() {
    switch (kind) {
      case "text":
        return { kind, text: { en: text } };
      case "example":
        return {
          kind,
          german,
          translations: { en: english },
          note: note.trim() ? { en: note } : null,
        };
      case "vocabulary_list":
        return { kind, vocabulary_item_ids: words.map((w) => w.id) };
      case "grammar_note":
        return { kind, grammar_topic_id: topicId };
      case "exercise":
        return { kind, exercise_id: exerciseId };
      case "audio":
        return {
          kind,
          audio_asset_id: audioId,
          transcript: showTranscript,
          instructions: text.trim() ? { en: text.trim() } : null,
        };
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { lesson_id: lessonId, position: nextPosition, block: block() },
      {
        onSuccess: () => {
          toast.success("Block added");
          setText("");
          setGerman("");
          setEnglish("");
          setNote("");
          setWords([]);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-dashed p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="block-kind">Add a block</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as Kind)}>
            <SelectTrigger id="block-kind" className="w-56">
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
      {kind === "text" && (
        <div className="space-y-2">
          <Label htmlFor="block-text">Text (English; blank lines separate paragraphs)</Label>
          <Textarea
            id="block-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            required
          />
        </div>
      )}
      {kind === "example" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="block-de">German</Label>
            <Input
              id="block-de"
              lang="de"
              value={german}
              onChange={(e) => setGerman(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="block-en">English</Label>
            <Input
              id="block-en"
              value={english}
              onChange={(e) => setEnglish(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="block-note">Note (optional)</Label>
            <Input id="block-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      )}
      {kind === "vocabulary_list" && <WordPicker selected={words} onChange={setWords} />}
      {kind === "grammar_note" && (
        <div className="space-y-2">
          <Label htmlFor="block-topic">Grammar topic</Label>
          <Select value={topicId} onValueChange={setTopicId}>
            <SelectTrigger id="block-topic" className="w-full sm:w-96">
              <SelectValue placeholder="Choose a topic" />
            </SelectTrigger>
            <SelectContent>
              {topics.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.cefr_level} {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {kind === "exercise" && (
        <div className="space-y-2">
          <Label htmlFor="block-exercise">Exercise</Label>
          <Select value={exerciseId} onValueChange={setExerciseId}>
            <SelectTrigger id="block-exercise" className="w-full sm:w-96">
              <SelectValue
                placeholder={exercises.length ? "Choose an exercise" : "Create an exercise first"}
              />
            </SelectTrigger>
            <SelectContent>
              {exercises.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {kind === "audio" && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="block-audio">Recording</Label>
            <RecordingSelect id="block-audio" value={audioId} onChange={setAudioId} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="block-audio-transcript">Transcript</Label>
            <Select
              value={showTranscript}
              onValueChange={(v) => setShowTranscript(v as typeof showTranscript)}
            >
              <SelectTrigger id="block-audio-transcript" className="w-full sm:w-96">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="after_listening">Opens after listening to the end</SelectItem>
                <SelectItem value="always">Shown from the start</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="block-audio-instructions">Instructions (optional)</Label>
            <Input
              id="block-audio-instructions"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Listen twice. Who orders the coffee?"
            />
          </div>
        </div>
      )}
      <Button type="submit" disabled={create.isPending}>
        {create.isPending && <Spinner label="Adding" />}
        Add block
      </Button>
    </form>
  );
}
