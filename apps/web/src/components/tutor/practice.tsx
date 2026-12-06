"use client";

import { checkPracticeAnswer, type PracticeCheck } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import { CheckIcon, EyeIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";

import type { Schemas, TutorExercise } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

type Example = Schemas["Example"];
type Practice = Schemas["PracticeItem"];

export function ExampleList({
  examples,
  title = "Examples",
}: {
  examples: Example[];
  title?: string;
}) {
  if (examples.length === 0) return null;
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="space-y-1.5">
        {examples.map((example, index) => (
          <li key={index} className="text-sm">
            <span lang="de" className="font-medium">
              {example.german}
            </span>
            <span className="block text-muted-foreground">{example.translation}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Short follow-up exercises with the answer hidden until the learner asks for it. */
export function PracticeList({
  items,
  heading: Heading = "h4",
}: {
  items: Practice[];
  /** The heading level that fits where the list is shown. */
  heading?: "h2" | "h3" | "h4";
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-2">
      <Heading className={Heading === "h2" ? "text-xl font-semibold" : "text-sm font-semibold"}>
        Try it yourself
      </Heading>
      <ol className="space-y-2">
        {items.map((item, index) => (
          <PracticeRow key={index} item={item} />
        ))}
      </ol>
    </section>
  );
}

function PracticeRow({ item }: { item: Practice }) {
  const [shown, setShown] = useState(false);
  return (
    <li className="rounded-xl border bg-background/60 p-3 text-sm">
      <p className="text-muted-foreground">{item.instruction}</p>
      <p lang="de" className="mt-1 font-medium">
        {item.question}
      </p>
      {shown ? (
        <p lang="de" className="mt-2 text-success">
          {item.answer}
        </p>
      ) : (
        <Button variant="ghost" size="sm" className="mt-1 -ml-2 h-8" onClick={() => setShown(true)}>
          <EyeIcon aria-hidden />
          Show answer
        </Button>
      )}
    </li>
  );
}

const CHECK_TEXT: Record<PracticeCheck, string> = {
  correct: "Right",
  capitalisation: "Almost: check the capital letters",
  wrong: "Not quite",
};

/** An ungraded practice set: answer each item, check it, read why. No points are given. */
export function ExerciseSetView({ topic, items }: { topic: string; items: TutorExercise[] }) {
  return (
    <section className="space-y-3" aria-label={`Practice: ${topic}`}>
      <p className="text-sm text-muted-foreground">
        Practice only: nothing here is graded or counted.
      </p>
      <ol className="space-y-3">
        {items.map((item, index) => (
          <ExerciseRow key={index} item={item} number={index + 1} />
        ))}
      </ol>
    </section>
  );
}

function ExerciseRow({ item, number }: { item: TutorExercise; number: number }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<PracticeCheck | null>(null);
  const [revealed, setRevealed] = useState(false);
  const inputId = useId();
  const done = result === "correct" || revealed;

  function check(value: string) {
    setAnswer(value);
    setResult(checkPracticeAnswer(value, item.answer));
  }

  return (
    <li className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
      <p className="text-sm text-muted-foreground">
        <span className="mr-2 font-semibold text-foreground">{number}.</span>
        {item.instruction}
      </p>
      <p lang="de" className="text-base font-medium">
        {item.question}
      </p>
      {item.kind === "choice" ? (
        <div role="group" aria-label="Options" className="flex flex-wrap gap-2">
          {item.options.map((option) => (
            <Button
              key={option}
              type="button"
              variant="outline"
              size="sm"
              lang="de"
              disabled={done}
              aria-pressed={answer === option}
              className={cn(
                answer === option && result === "correct" && "border-success text-success",
                answer === option && result === "wrong" && "border-destructive text-destructive",
              )}
              onClick={() => check(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            check(answer);
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            Your answer
          </label>
          <Input
            id={inputId}
            lang="de"
            autoComplete="off"
            spellCheck={false}
            value={answer}
            disabled={done}
            onChange={(event) => {
              setAnswer(event.target.value);
              setResult(null);
            }}
            className={cn("max-w-sm", item.kind === "gap_fill" && "max-w-48")}
            placeholder={item.kind === "gap_fill" ? "Missing word" : "Your sentence"}
          />
          <Button type="submit" size="sm" variant="secondary" disabled={done || !answer.trim()}>
            Check
          </Button>
        </form>
      )}
      {result && (
        <p
          role="status"
          className={cn(
            "flex items-center gap-1.5 text-sm font-medium",
            result === "correct" ? "text-success" : "text-destructive",
          )}
        >
          {result === "correct" ? (
            <CheckIcon className="size-4" aria-hidden />
          ) : (
            <XIcon className="size-4" aria-hidden />
          )}
          {CHECK_TEXT[result]}
        </p>
      )}
      {(done || result === "wrong" || result === "capitalisation") && (
        <div className="space-y-1 text-sm">
          {revealed || result === "correct" ? (
            <>
              <p>
                Answer:{" "}
                <span lang="de" className="font-medium">
                  {item.answer}
                </span>
              </p>
              <p className="text-muted-foreground">{item.explanation}</p>
            </>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8"
              onClick={() => setRevealed(true)}
            >
              <EyeIcon aria-hidden />
              Show the answer
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
