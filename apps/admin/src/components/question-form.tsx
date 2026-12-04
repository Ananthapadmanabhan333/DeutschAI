"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@deutschai/ui/radio-group";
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
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { RecordingSelect } from "@/components/audio-review";
import { useCreate } from "@/lib/admin-api";

const TYPES = [
  { value: "single_choice", label: "Single choice" },
  { value: "multiple_choice", label: "Multiple choice" },
  { value: "gap_fill", label: "Fill the gap" },
  { value: "word_order", label: "Word order" },
  { value: "dictation", label: "Dictation (type what you hear)" },
  { value: "free_text", label: "Free text (not auto-scored)" },
] as const;

const CATEGORIES = [
  "gender",
  "case",
  "adjective_ending",
  "verb_position",
  "conjugation",
  "preposition",
  "spelling",
  "vocabulary",
  "other",
];
const NONE = "none";

type QuestionType = (typeof TYPES)[number]["value"];
const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** Builds the question spec the API expects from the form's plain fields. */
export function buildSpec(
  type: QuestionType,
  fields: {
    options: string;
    correct: string[];
    gapText: string;
    gapAnswers: string;
    sentence: string;
    alternatives: string;
    dictation?: string;
  },
): Record<string, unknown> {
  const options = lines(fields.options).map((text, i) => ({ id: "abcdefgh"[i]!, text }));
  switch (type) {
    case "single_choice":
      return { type, options, correct_option_id: fields.correct[0] };
    case "multiple_choice":
      return { type, options, correct_option_ids: fields.correct };
    case "gap_fill":
      return {
        type,
        text: fields.gapText,
        accepted: lines(fields.gapAnswers).map((l) =>
          l
            .split("/")
            .map((v) => v.trim())
            .filter(Boolean),
        ),
      };
    case "word_order": {
      const correct = fields.sentence.trim().split(/\s+/);
      return {
        type,
        tokens: correct,
        accepted_orders: [correct, ...lines(fields.alternatives).map((l) => l.split(/\s+/))],
      };
    }
    case "dictation":
      return { type, accepted: lines(fields.dictation ?? "") };
    default:
      return { type };
  }
}

/** The question's recording, or part of it (seconds in the form, milliseconds in the API). */
export function buildClip(audioId: string, start: string, end: string) {
  if (!audioId) return null;
  const ms = (v: string) => (v.trim() ? Math.round(Number(v.replace(",", ".")) * 1000) : null);
  return { asset_id: audioId, start_ms: ms(start), end_ms: ms(end) };
}

export function QuestionForm({
  exerciseId,
  nextPosition,
}: {
  exerciseId: string;
  nextPosition: number;
}) {
  const create = useCreate("questions");
  const [type, setType] = useState<QuestionType>("single_choice");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState("");
  const [correct, setCorrect] = useState<string[]>([]);
  const [gapText, setGapText] = useState("");
  const [gapAnswers, setGapAnswers] = useState("");
  const [sentence, setSentence] = useState("");
  const [alternatives, setAlternatives] = useState("");
  const [dictation, setDictation] = useState("");
  const [audioId, setAudioId] = useState("");
  const [clipStart, setClipStart] = useState("");
  const [clipEnd, setClipEnd] = useState("");
  const [explanation, setExplanation] = useState("");
  const [category, setCategory] = useState(NONE);
  const [points, setPoints] = useState("1");
  const optionList = lines(options);

  function reset() {
    setPrompt("");
    setOptions("");
    setCorrect([]);
    setGapText("");
    setGapAnswers("");
    setSentence("");
    setAlternatives("");
    setDictation("");
    setClipStart("");
    setClipEnd("");
    setExplanation("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      {
        exercise_id: exerciseId,
        position: nextPosition,
        prompt,
        points: Number(points) || 1,
        explanation: explanation.trim() ? { en: explanation.trim() } : null,
        error_category: category === NONE ? null : category,
        spec: buildSpec(type, {
          options,
          correct,
          gapText,
          gapAnswers,
          sentence,
          alternatives,
          dictation,
        }),
        audio: buildClip(audioId, clipStart, clipEnd),
      },
      {
        onSuccess: () => {
          toast.success("Question added");
          reset();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  const id = (name: string) => `${exerciseId}-${name}`;
  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-dashed p-4">
      <h4 className="font-semibold">Add question {nextPosition}</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={id("type")}>Type</Label>
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as QuestionType);
              setCorrect([]);
            }}
          >
            <SelectTrigger id={id("type")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("prompt")}>Prompt</Label>
          <Input
            id={id("prompt")}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            required
            placeholder="Ich ___ aus Indien."
          />
        </div>
      </div>

      {(type === "single_choice" || type === "multiple_choice") && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={id("options")}>Options, one per line</Label>
            <Textarea
              id={id("options")}
              value={options}
              onChange={(e) => setOptions(e.target.value)}
              rows={4}
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Correct {type === "single_choice" ? "option" : "options"}
            </legend>
            {optionList.length === 0 && (
              <p className="text-sm text-muted-foreground">Add options first.</p>
            )}
            {type === "single_choice" ? (
              <RadioGroup value={correct[0] ?? ""} onValueChange={(v) => setCorrect([v])}>
                {optionList.map((text, i) => {
                  const optionId = "abcdefgh"[i]!;
                  return (
                    <label key={optionId} className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value={optionId} />
                      {text}
                    </label>
                  );
                })}
              </RadioGroup>
            ) : (
              optionList.map((text, i) => {
                const optionId = "abcdefgh"[i]!;
                const checked = correct.includes(optionId);
                return (
                  <label key={optionId} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) =>
                        setCorrect(
                          v ? [...correct, optionId] : correct.filter((c) => c !== optionId),
                        )
                      }
                    />
                    {text}
                  </label>
                );
              })
            )}
          </fieldset>
        </div>
      )}
      {type === "gap_fill" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={id("gap-text")}>Text, with ___ for each gap</Label>
            <Input
              id={id("gap-text")}
              value={gapText}
              onChange={(e) => setGapText(e.target.value)}
              placeholder="Ich ___ aus Indien."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("gap-answers")}>
              Answers, one line per gap; alternatives with /
            </Label>
            <Textarea
              id={id("gap-answers")}
              value={gapAnswers}
              onChange={(e) => setGapAnswers(e.target.value)}
              rows={2}
              placeholder="komme"
            />
          </div>
        </div>
      )}
      {type === "word_order" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={id("sentence")}>
              Correct sentence (words separated by spaces, no punctuation)
            </Label>
            <Input
              id={id("sentence")}
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder="Ich wohne in Kochi"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("alternatives")}>Other correct orders, one per line</Label>
            <Textarea
              id={id("alternatives")}
              value={alternatives}
              onChange={(e) => setAlternatives(e.target.value)}
              rows={2}
              placeholder="In Kochi wohne ich"
            />
          </div>
        </div>
      )}
      {type === "dictation" && (
        <div className="space-y-2">
          <Label htmlFor={id("dictation")}>
            What the learner should write, exactly as spoken; other correct spellings on new lines
          </Label>
          <Textarea
            id={id("dictation")}
            lang="de"
            value={dictation}
            onChange={(e) => setDictation(e.target.value)}
            rows={2}
            placeholder="Wo kann ich hier parken?"
          />
          <p className="text-sm text-muted-foreground">
            Spelling and capitals count; punctuation and spacing don&apos;t.
          </p>
        </div>
      )}
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          Audio {type === "dictation" ? "(required)" : "(optional)"}
        </legend>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-64 space-y-2">
            <Label htmlFor={id("audio")}>Recording</Label>
            <RecordingSelect
              id={id("audio")}
              value={audioId}
              onChange={setAudioId}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("clip-start")}>From (seconds)</Label>
            <Input
              id={id("clip-start")}
              inputMode="decimal"
              className="w-28"
              value={clipStart}
              onChange={(e) => setClipStart(e.target.value)}
              disabled={!audioId}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("clip-end")}>To (seconds)</Label>
            <Input
              id={id("clip-end")}
              inputMode="decimal"
              className="w-28"
              value={clipEnd}
              onChange={(e) => setClipEnd(e.target.value)}
              disabled={!audioId}
            />
          </div>
          {audioId && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setAudioId("")}>
              No recording
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Leave the times empty to play the whole recording. The timed sentences on the
          recording&apos;s page give exact start and end points.
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_6rem]">
        <div className="space-y-2">
          <Label htmlFor={id("explain")}>Explanation shown after answering</Label>
          <Input
            id={id("explain")}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("category")}>Mistake type</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id={id("category")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("points")}>Points</Label>
          <Input
            id={id("points")}
            type="number"
            min={1}
            max={100}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={create.isPending}>
        {create.isPending && <Spinner label="Adding" />}
        Add question
      </Button>
    </form>
  );
}

/** A one-line description of a question's correct answer, for the editor's list. */
export function describeAnswer(spec: Record<string, unknown>): string {
  const options = (spec.options as { id: string; text: string }[] | undefined) ?? [];
  const text = (id: unknown) => options.find((o) => o.id === id)?.text ?? String(id);
  switch (spec.type) {
    case "single_choice":
      return text(spec.correct_option_id);
    case "multiple_choice":
      return (spec.correct_option_ids as string[]).map(text).join(", ");
    case "gap_fill":
      return (spec.accepted as string[][]).map((a) => a.join(" / ")).join(" | ");
    case "word_order":
      return (spec.accepted_orders as string[][]).map((o) => o.join(" ")).join("  or  ");
    case "dictation":
      return (spec.accepted as string[]).join("  or  ");
    default:
      return "Reviewed by a person";
  }
}
