"use client";

import { Checkbox } from "@deutschai/ui/checkbox";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { RadioGroup, RadioGroupItem } from "@deutschai/ui/radio-group";
import { Textarea } from "@deutschai/ui/textarea";
import {
  addToken,
  gapParts,
  questionOptions,
  questionTokens,
  removeToken,
  type QuizResponse,
} from "@deutschai/domain";
import { Fragment } from "react";

import { AudioPlayer, mediaUrl } from "@/components/listening/audio-player";
import type { QuestionPublic } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export type Response = QuizResponse;

interface QuestionInputProps {
  question: QuestionPublic;
  value: Response | null;
  onChange: (value: Response) => void;
  disabled: boolean;
}

interface Clip {
  url: string;
  start_ms?: number | null;
  end_ms?: number | null;
}

/** The answer controls for one question, by type, after its recording if it has one. */
export function QuestionInput(props: QuestionInputProps) {
  const clip = props.question.payload.audio as Clip | undefined;
  if (!clip?.url) return <AnswerControls {...props} />;
  return (
    <div className="space-y-4">
      <AudioPlayer
        src={mediaUrl(clip.url)}
        label="The recording for this question"
        startMs={clip.start_ms ?? 0}
        endMs={clip.end_ms ?? undefined}
      />
      <AnswerControls {...props} />
    </div>
  );
}

/** Every control has a label. */
function AnswerControls({ question, value, onChange, disabled }: QuestionInputProps) {
  const id = `q-${question.id}`;
  switch (question.type) {
    case "single_choice": {
      const options = questionOptions(question);
      return (
        <RadioGroup
          aria-labelledby={`${id}-prompt`}
          value={(value?.option_id as string | undefined) ?? ""}
          onValueChange={(v) => onChange({ option_id: v })}
          disabled={disabled}
          className="grid gap-2 sm:grid-cols-2"
        >
          {options.map((option) => (
            <label
              key={option.id}
              htmlFor={`${id}-${option.id}`}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 hover:border-input",
                value?.option_id === option.id && "border-primary bg-secondary/60",
                disabled && "cursor-default",
              )}
            >
              <RadioGroupItem value={option.id} id={`${id}-${option.id}`} />
              <span lang="de" className="font-medium">
                {option.text}
              </span>
            </label>
          ))}
        </RadioGroup>
      );
    }
    case "multiple_choice": {
      const options = questionOptions(question);
      const chosen = (value?.option_ids as string[] | undefined) ?? [];
      return (
        <fieldset
          aria-labelledby={`${id}-prompt`}
          className="grid gap-2 sm:grid-cols-2"
          disabled={disabled}
        >
          {options.map((option) => (
            <label
              key={option.id}
              htmlFor={`${id}-${option.id}`}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 hover:border-input",
                chosen.includes(option.id) && "border-primary bg-secondary/60",
              )}
            >
              <Checkbox
                id={`${id}-${option.id}`}
                checked={chosen.includes(option.id)}
                disabled={disabled}
                onCheckedChange={(c) =>
                  onChange({
                    option_ids: c ? [...chosen, option.id] : chosen.filter((x) => x !== option.id),
                  })
                }
              />
              <span lang="de" className="font-medium">
                {option.text}
              </span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "gap_fill": {
      const parts = gapParts(question);
      const gaps = (value?.gaps as string[] | undefined) ?? parts.slice(1).map(() => "");
      return (
        <p
          lang="de"
          className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-lg leading-relaxed"
        >
          {parts.map((part, i) => (
            <Fragment key={i}>
              {part && <span>{part}</span>}
              {i < parts.length - 1 && (
                <>
                  <Label htmlFor={`${id}-gap-${i}`} className="sr-only">
                    Gap {i + 1}
                  </Label>
                  <Input
                    id={`${id}-gap-${i}`}
                    value={gaps[i] ?? ""}
                    disabled={disabled}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    onChange={(e) =>
                      onChange({ gaps: gaps.map((g, j) => (j === i ? e.target.value : g)) })
                    }
                    className="inline-flex h-10 w-36 text-lg"
                  />
                </>
              )}
            </Fragment>
          ))}
        </p>
      );
    }
    case "word_order": {
      const tokens = questionTokens(question);
      const order = (value?.order as string[] | undefined) ?? [];
      // Positions, not words, mark what is used, so repeated words work.
      const used = new Set<number>((value?.positions as number[] | undefined) ?? []);
      return (
        <div className="space-y-3">
          <div
            aria-label="Your sentence"
            role="group"
            className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-dashed bg-card px-3 py-2"
          >
            {order.length === 0 && (
              <span className="text-sm text-muted-foreground">
                Tap the words in the right order.
              </span>
            )}
            {order.map((word, i) => (
              <button
                key={`${word}-${i}`}
                type="button"
                lang="de"
                disabled={disabled}
                aria-label={`Remove ${word}`}
                onClick={() => onChange(removeToken(question, value, i))}
                className="rounded-md bg-secondary px-3 py-1.5 font-medium text-secondary-foreground"
              >
                {word}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Words to use" className="flex flex-wrap gap-2">
            {tokens.map((word, i) => (
              <button
                key={`${word}-${i}`}
                type="button"
                lang="de"
                disabled={disabled || used.has(i)}
                onClick={() => onChange(addToken(question, value, i))}
                className="rounded-md border bg-card px-3 py-1.5 font-medium hover:border-input disabled:opacity-40"
              >
                {word}
              </button>
            ))}
          </div>
        </div>
      );
    }
    case "dictation":
      return (
        <div className="space-y-2">
          <Label htmlFor={`${id}-text`}>What you heard</Label>
          <Input
            id={`${id}-text`}
            lang="de"
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={(value?.text as string | undefined) ?? ""}
            onChange={(e) => onChange({ text: e.target.value })}
            className="h-11 text-lg"
          />
          <p className="text-xs text-muted-foreground">
            Capitals and spelling count; punctuation doesn&apos;t.
          </p>
        </div>
      );
    default:
      return (
        <div className="space-y-2">
          <Label htmlFor={`${id}-text`}>Your answer</Label>
          <Textarea
            id={`${id}-text`}
            lang="de"
            rows={4}
            disabled={disabled}
            value={(value?.text as string | undefined) ?? ""}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </div>
      );
  }
}
