"use client";

import { isAnswered, toApiResponse } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, InfoIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Feedback } from "@/components/learning/quiz-player";
import { QuestionInput, type Response } from "@/components/learning/question-input";
import {
  answerPractice,
  insightKeys,
  type AnswerResult,
  type PracticeItem,
  type PracticeSession,
} from "@/lib/api/queries";

/** An ungraded practice session: one question at a time, checked at once, with why each
 * question was chosen. */
export function PracticePlayer({ session }: { session: PracticeSession }) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<PracticeItem[]>(session.items);
  const firstOpen = items.findIndex((i) => !i.answered);
  const [index, setIndex] = useState(firstOpen === -1 ? items.length : firstOpen);
  const [value, setValue] = useState<Response | null>(null);
  const [checked, setChecked] = useState<PracticeItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (checked) feedbackRef.current?.focus();
  }, [checked]);

  if (index >= items.length) {
    const right = items.filter((i) => i.is_correct).length;
    return <PracticeDone right={right} total={items.length} />;
  }
  const item = items[index]!;
  const question = item.question;

  async function check() {
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const answered = await answerPractice(
        session.id,
        item.id,
        toApiResponse(question, value) as Record<string, unknown>,
      );
      setItems((all) => all.map((i) => (i.id === answered.id ? answered : i)));
      setChecked(answered);
      void queryClient.invalidateQueries({ queryKey: insightKeys.insights });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setChecked(null);
    setValue(null);
    setIndex((i) => i + 1);
    if (index + 1 >= items.length) {
      void queryClient.invalidateQueries({ queryKey: ["insights"] });
    }
  }

  const feedback: AnswerResult | null = checked
    ? {
        question_id: question.id,
        response: checked.response,
        is_correct: checked.is_correct,
        points_awarded: 0,
        correct_answer: checked.correct_answer,
        explanation: checked.explanation ?? {},
      }
    : null;

  return (
    <div className="max-w-2xl space-y-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
          <span>{session.focus_topic ? `Practice: ${session.focus_topic}` : "Practice"}</span>
          <span aria-live="polite">
            Question {index + 1} of {items.length}
          </span>
        </div>
        <Progress value={(index / items.length) * 100} aria-label="Practice progress" />
      </div>
      <p className="flex gap-2 text-sm text-muted-foreground">
        <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <span className="sr-only">Why this question: </span>
          {item.reason}
        </span>
      </p>
      <h3 id={`q-${question.id}-prompt`} lang="de" className="text-2xl font-semibold">
        {question.prompt}
      </h3>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (checked) next();
          else void check();
        }}
      >
        <QuestionInput
          question={question}
          value={value}
          onChange={setValue}
          disabled={checked !== null || busy}
        />
        {feedback && <Feedback ref={feedbackRef} question={question} result={feedback} />}
        {error !== null && <ErrorState title="That answer wasn't saved" error={error} />}
        <div className="flex justify-end">
          {checked ? (
            <Button type="submit" size="lg">
              {index + 1 >= items.length ? "See result" : "Next question"}
            </Button>
          ) : (
            <Button type="submit" size="lg" disabled={busy || !isAnswered(question, value)}>
              Check
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function PracticeDone({ right, total }: { right: number; total: number }) {
  return (
    <div role="status" className="max-w-2xl space-y-4 rounded-xl border bg-card p-6">
      <p className="flex items-center gap-2 text-2xl font-semibold">
        <CheckCircle2Icon className="size-6 text-success" aria-hidden />
        {right} of {total} right
      </p>
      <p className="text-muted-foreground">
        Practice isn&apos;t graded. Your answers do count as evidence for your progress, so the
        topics you practised are updated.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/progress">See your progress</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/practice">Practise again</Link>
        </Button>
      </div>
    </div>
  );
}
