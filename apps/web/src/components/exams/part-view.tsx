"use client";

import { countWords } from "@deutschai/domain";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { RadioGroup, RadioGroupItem } from "@deutschai/ui/radio-group";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { CheckCircle2Icon, XCircleIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Recorder } from "@/components/speech/recorder";
import { speechErrorMessage } from "@/components/speech/errors";
import {
  type ExamAttempt,
  type PaperItem,
  type PaperPart,
  submitExamSpeaking,
  useSpeechConsent,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import { ExamAudioControl } from "./exam-audio";
import { points } from "./labels";

export type Answers = Record<string, Record<string, unknown>>;

interface PartViewProps {
  attemptId: string;
  /** Items are numbered through the module, as on an exam paper. */
  firstNumber?: number;
  part: PaperPart;
  editable: boolean;
  answers: Answers;
  onAnswer: (itemId: string, response: Record<string, unknown>) => void;
  text: string;
  onText: (text: string) => void;
  onAttempt: (attempt: ExamAttempt) => void;
}

/** One part of a paper: its instructions, texts, recordings and items, or its writing or
 * speaking task. After the part is handed in it shows the right answers and explanations. */
export function PartView(props: PartViewProps) {
  const { part } = props;
  const inOptions = new Set(
    part.items.flatMap((i) => (i.options ?? []).map((o) => o.text_id).filter(Boolean)),
  );
  const texts = part.texts.filter((t) => !inOptions.has(t.id));
  const firstUse = new Map<string, string>();
  for (const item of part.items) {
    if (item.audio_id && !firstUse.has(item.audio_id)) firstUse.set(item.audio_id, item.id);
  }
  const headingId = `part-${part.key}`;
  return (
    <section aria-labelledby={headingId} className="space-y-5">
      <div className="space-y-1">
        <h3 id={headingId} className="text-lg font-semibold">
          {part.title}
          {part.score && (
            <span className="ml-3 text-sm font-normal text-muted-foreground">
              {points(part.score.points)} of {points(part.score.max)} points
            </span>
          )}
        </h3>
        {part.instructions && (
          <p lang="de" className="font-medium">
            {part.instructions}
          </p>
        )}
        {part.instructions_en && (
          <p className="text-sm text-muted-foreground">{part.instructions_en}</p>
        )}
      </div>
      {texts.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {texts.map((t) => (
            <article key={t.id} lang="de" className="space-y-1 rounded-lg border bg-card p-4">
              {t.title && (
                <h4 className="text-sm font-semibold text-muted-foreground">{t.title}</h4>
              )}
              <p className="whitespace-pre-line">{t.body}</p>
            </article>
          ))}
        </div>
      )}
      {part.items.length > 0 && (
        <ol className="space-y-6">
          {part.items.map((item, index) => {
            const audio =
              item.audio_id && firstUse.get(item.audio_id) === item.id
                ? part.audio.find((a) => a.id === item.audio_id)
                : undefined;
            return (
              <li key={item.id} className="space-y-3">
                {audio && (
                  <div className="space-y-2">
                    <ExamAudioControl
                      attemptId={props.attemptId}
                      audio={audio}
                      label={`text ${(props.firstNumber ?? 1) + index}`}
                    />
                    {audio.transcript && (
                      <details className="text-sm">
                        <summary className="cursor-pointer text-muted-foreground">
                          Transcript
                        </summary>
                        <p lang="de" className="mt-1 whitespace-pre-line">
                          {audio.transcript}
                        </p>
                      </details>
                    )}
                  </div>
                )}
                <ItemView
                  item={item}
                  number={(props.firstNumber ?? 1) + index}
                  task={part.task}
                  texts={part.texts}
                  editable={props.editable}
                  value={
                    props.answers[item.id] ?? (item.response as Record<string, unknown>) ?? null
                  }
                  onChange={(r) => props.onAnswer(item.id, r)}
                />
              </li>
            );
          })}
        </ol>
      )}
      {part.writing && <WritingView {...props} />}
      {part.speaking && <SpeakingView {...props} />}
    </section>
  );
}

function ItemView({
  item,
  number,
  task,
  texts,
  editable,
  value,
  onChange,
}: {
  item: PaperItem;
  number: number;
  task: string;
  texts: PaperPart["texts"];
  editable: boolean;
  value: Record<string, unknown> | null;
  onChange: (response: Record<string, unknown>) => void;
}) {
  const id = `item-${item.id}`;
  const checked = item.correct !== null && item.correct !== undefined;
  return (
    <div className="space-y-2">
      <p id={`${id}-prompt`} className="flex gap-2">
        <span className="font-semibold tabular-nums">{number}.</span>
        <span lang="de">{item.prompt}</span>
      </p>
      {task === "gap_fill" ? (
        <div className="space-y-1 sm:w-80">
          <Label htmlFor={id} className="sr-only">
            {item.prompt}
          </Label>
          <Input
            id={id}
            lang="de"
            autoComplete="off"
            value={((value?.gaps as string[] | undefined) ?? [""])[0] ?? ""}
            onChange={(e) => onChange({ gaps: [e.target.value] })}
            disabled={!editable}
          />
        </div>
      ) : (
        <RadioGroup
          aria-labelledby={`${id}-prompt`}
          value={(value?.option_id as string | undefined) ?? ""}
          onValueChange={(v) => onChange({ option_id: v })}
          disabled={!editable}
          className={cn(
            "grid gap-2",
            item.options?.some((o) => o.text_id) ? "md:grid-cols-2" : "sm:grid-cols-3",
          )}
        >
          {(item.options ?? []).map((option) => {
            const body = option.text_id ? texts.find((t) => t.id === option.text_id)?.body : null;
            const right = checked && item.answer === option.id;
            return (
              <label
                key={option.id}
                htmlFor={`${id}-${option.id}`}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border bg-card px-4 py-3 hover:border-input",
                  value?.option_id === option.id && "border-primary bg-secondary/60",
                  right && "border-success",
                  !editable && "cursor-default",
                )}
              >
                <RadioGroupItem value={option.id} id={`${id}-${option.id}`} className="mt-0.5" />
                {body ? (
                  <AdText letter={option.id} body={body} />
                ) : (
                  <span className="font-medium">
                    {option.id}) <span lang="de">{option.text}</span>
                  </span>
                )}
              </label>
            );
          })}
        </RadioGroup>
      )}
      {checked && (
        <p className="flex items-start gap-2 text-sm" role="status">
          {item.correct ? (
            <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          ) : (
            <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          )}
          <span>
            {item.correct ? "Right." : `Not quite. The answer: ${answerText(item)}.`}{" "}
            {item.explanation}
          </span>
        </p>
      )}
    </div>
  );
}

/** The right answer as the learner saw it: "b) Falsch", or an accepted form entry. */
function answerText(item: PaperItem): string {
  const option = item.options?.find((o) => o.id === item.answer);
  return option ? `${option.id}) ${option.text}` : (item.answer ?? "");
}

/** An ad or web page as an answer option: its first line as the heading, then the rest. */
function AdText({ letter, body }: { letter: string; body: string }) {
  const [heading, ...rest] = body.split("\n");
  return (
    <span lang="de" className="space-y-0.5">
      <span className="block font-medium">
        {letter}) {heading}
      </span>
      {rest.length > 0 && (
        <span className="block text-sm whitespace-pre-line text-muted-foreground">
          {rest.join("\n")}
        </span>
      )}
    </span>
  );
}

function WritingView({ part, editable, text, onText }: PartViewProps) {
  const task = part.writing!;
  const words = countWords(text);
  const id = `writing-${part.key}`;
  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-lg border bg-card p-4">
        <p lang="de" className="font-medium">
          {task.prompt_de}
        </p>
        <ul lang="de" className="list-disc space-y-0.5 pl-5">
          {task.content_points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          {task.instructions} Aim for {task.min_words} to {task.max_words} words.
        </p>
      </div>
      <Label htmlFor={id}>Your text</Label>
      <Textarea
        id={id}
        lang="de"
        rows={8}
        spellCheck={false}
        value={text}
        onChange={(e) => onText(e.target.value)}
        disabled={!editable}
        aria-describedby={`${id}-count`}
      />
      <p id={`${id}-count`} className="text-sm text-muted-foreground" aria-live="off">
        {words} {words === 1 ? "word" : "words"}
      </p>
      {part.score?.status === "scored" && part.score.source_id && (
        <Link
          href={`/writing/submissions/${part.score.source_id}`}
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          Read the full feedback on this text
        </Link>
      )}
      {part.score?.status === "unavailable" && (
        <p className="text-sm text-warning">
          This text couldn&apos;t be scored just now. Use &quot;Score again&quot; on the result.
        </p>
      )}
      {part.score?.status === "too_short" && (
        <p className="text-sm text-muted-foreground">{part.score.detail}</p>
      )}
    </div>
  );
}

function SpeakingView({ attemptId, part, editable, onAttempt }: PartViewProps) {
  const task = part.speaking!;
  const consent = useSpeechConsent();
  const [busy, setBusy] = useState(false);
  const answered =
    part.score !== null &&
    part.score !== undefined &&
    !["no_speech", "unavailable"].includes(part.score.status);

  async function send(recording: Blob) {
    setBusy(true);
    try {
      onAttempt(await submitExamSpeaking(attemptId, part.key, recording));
    } catch (e) {
      toast.error(speechErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-lg border bg-card p-4">
        <p lang="de" className="font-medium">
          {task.prompt_de}
        </p>
        <ul lang="de" className="flex flex-wrap gap-2" aria-label="Cards">
          {task.content_points.map((p) => (
            <li key={p} className="rounded-md border bg-background px-3 py-1.5 text-sm font-medium">
              {p}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{task.instructions}</p>
      </div>
      {task.transcript && (
        <div className="space-y-1 text-sm">
          <p className="font-medium">What the speech recogniser heard</p>
          <p lang="de" className="rounded-md bg-muted/40 p-3">
            {task.transcript}
          </p>
        </div>
      )}
      {editable &&
        !answered &&
        (consent.isPending ? null : consent.data?.processing ? (
          <div className="space-y-1">
            {busy && (
              <p className="flex items-center gap-2 text-sm" role="status">
                <Spinner label="Listening to your answer" /> Listening to your answer…
              </p>
            )}
            <Recorder
              maxSeconds={task.max_seconds}
              onSubmit={(r) => void send(r)}
              busy={busy}
              submitLabel="Send my answer"
            />
          </div>
        ) : (
          <p className="text-sm">
            To answer speaking parts, allow voice processing on the{" "}
            <Link href="/speaking" className="text-primary underline-offset-4 hover:underline">
              Speaking page
            </Link>
            , then come back: the clock keeps running.
          </p>
        ))}
      {part.score?.status === "no_speech" && editable && (
        <p className="text-sm text-warning">Nothing clear was heard. Record your answer again.</p>
      )}
    </div>
  );
}
