"use client";

import { describeAnswer, isAnswered, toApiResponse } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, RotateCwIcon, XCircleIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  answerQuestion,
  startAttempt,
  submitAttempt,
  useExercise,
  type AnswerResult,
  type Attempt,
  type QuestionPublic,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import { QuestionInput, type Response } from "./question-input";

type Phase = "loading" | "question" | "feedback" | "submitting" | "done" | "error";

/**
 * An interactive quiz: one question at a time, checked by the server, with the correct answer
 * and an explanation after each. An unfinished attempt resumes where the learner left off.
 */
export function QuizPlayer({
  exerciseId,
  onResult,
}: {
  exerciseId: string;
  onResult?: (attempt: Attempt) => void;
}) {
  const exercise = useExercise(exerciseId);
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<Response | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const questions = [...(exercise.data?.questions ?? [])].sort((a, b) => a.position - b.position);

  useEffect(() => {
    if (!exercise.data) return;
    let cancelled = false;
    startAttempt(exerciseId)
      .then((started) => {
        if (cancelled) return;
        setAttempt(started);
        const answered = new Set(started.responses.map((r) => r.question_id));
        const next = questions.findIndex((q) => !answered.has(q.id));
        setIndex(next === -1 ? questions.length : next);
        setPhase(next === -1 ? "submitting" : "question");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e);
        setPhase("error");
      });
    return () => {
      cancelled = true;
    };
    // Questions come from the same query as exercise.data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.data, exerciseId, round]);

  // All questions answered: finalise the attempt.
  useEffect(() => {
    if (phase !== "submitting" || !attempt) return;
    submitAttempt(attempt.id)
      .then((done) => {
        setAttempt(done);
        setPhase("done");
        onResult?.(done);
        void queryClient.invalidateQueries({ queryKey: ["mistakes"] });
        void queryClient.invalidateQueries({ queryKey: ["history"] });
        void queryClient.invalidateQueries({ queryKey: ["motivation"] });
      })
      .catch((e: unknown) => {
        setError(e);
        setPhase("error");
      });
  }, [phase, attempt, onResult, queryClient]);

  useEffect(() => {
    if (phase === "feedback") feedbackRef.current?.focus();
  }, [phase]);

  if (exercise.isPending) return <Skeleton className="h-48" />;
  if (exercise.isError)
    return (
      <ErrorState
        title="This exercise didn't load"
        error={exercise.error}
        onRetry={() => void exercise.refetch()}
      />
    );
  if (phase === "error")
    return (
      <ErrorState
        title="Something went wrong with this quiz"
        error={error}
        onRetry={() => {
          setPhase("loading");
          setRound((r) => r + 1);
        }}
      />
    );
  if (phase === "loading" || !attempt) return <Skeleton className="h-48" />;

  if (phase === "done" || phase === "submitting") {
    return (
      <QuizResult
        attempt={attempt}
        submitting={phase === "submitting"}
        onRetry={() => {
          setPhase("loading");
          setValue(null);
          setResult(null);
          setRound((r) => r + 1);
        }}
      />
    );
  }

  const question = questions[index]!;
  async function check() {
    if (!attempt || !value) return;
    try {
      const answer = await answerQuestion(attempt.id, question.id, toApiResponse(question, value));
      setResult(answer);
      setPhase("feedback");
    } catch (e) {
      setError(e);
      setPhase("error");
    }
  }

  function next() {
    setValue(null);
    setResult(null);
    if (index + 1 >= questions.length) {
      setPhase("submitting");
    } else {
      setIndex(index + 1);
      setPhase("question");
    }
  }

  return (
    <div className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
          <span>{exercise.data.title}</span>
          <span aria-live="polite">
            Question {index + 1} of {questions.length}
          </span>
        </div>
        <Progress value={(index / questions.length) * 100} aria-label="Quiz progress" />
      </div>
      <h3 id={`q-${question.id}-prompt`} lang="de" className="text-2xl font-semibold">
        {question.prompt}
      </h3>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (phase === "question") void check();
          else next();
        }}
        className="space-y-5"
      >
        <QuestionInput
          question={question}
          value={value}
          onChange={setValue}
          disabled={phase !== "question"}
        />
        {phase === "feedback" && result && (
          <Feedback ref={feedbackRef} question={question} result={result} />
        )}
        <div className="flex justify-end">
          {phase === "question" ? (
            <Button type="submit" size="lg" disabled={!isAnswered(question, value)}>
              Check
            </Button>
          ) : (
            <Button type="submit" size="lg">
              {index + 1 >= questions.length ? "See result" : "Next question"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export function Feedback({
  question,
  result,
  ref,
}: {
  question: QuestionPublic;
  result: AnswerResult;
  ref: React.Ref<HTMLDivElement>;
}) {
  const pending = result.is_correct === null;
  const correct = result.is_correct === true;
  const explanation = result.explanation.en;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      className={cn(
        "space-y-1.5 rounded-lg border px-4 py-3 outline-none",
        correct
          ? "border-success/40 bg-success/5"
          : pending
            ? "border-border bg-muted"
            : "border-destructive/40 bg-destructive/5",
      )}
    >
      <p className="flex items-center gap-2 font-semibold">
        {correct ? (
          <CheckCircle2Icon className="size-5 text-success" aria-hidden />
        ) : pending ? null : (
          <XCircleIcon className="size-5 text-destructive" aria-hidden />
        )}
        {correct ? "Correct" : pending ? "Saved for review" : "Not quite"}
      </p>
      {!correct && !pending && result.correct_answer && (
        <p>
          Correct answer:{" "}
          <span lang="de" className="font-semibold">
            {describeAnswer(question, result.correct_answer)}
          </span>
        </p>
      )}
      {explanation && <p className="text-sm text-muted-foreground">{explanation}</p>}
    </div>
  );
}

function QuizResult({
  attempt,
  submitting,
  onRetry,
}: {
  attempt: Attempt;
  submitting: boolean;
  onRetry: () => void;
}) {
  if (submitting) {
    return (
      <div className="flex items-center gap-3 rounded-xl border bg-card p-6">
        <Spinner label="Scoring your answers" />
        <span>Scoring your answers…</span>
      </div>
    );
  }
  const percent = Math.round(Number(attempt.score_percent ?? 0));
  const passed = attempt.passed !== false;
  return (
    <div role="status" className="space-y-4 rounded-xl border bg-card p-6">
      <p className="font-heading text-4xl font-semibold">{percent}%</p>
      <p className="text-lg">
        {attempt.passed === true
          ? "Passed. Well done."
          : attempt.passed === null
            ? "Passed so far. One answer is waiting for review."
            : "Not passed yet. Look at the explanations and try again."}
      </p>
      <p className="text-sm text-muted-foreground">
        {attempt.score_points} of {attempt.max_points} points.
      </p>
      {!passed && (
        <Button onClick={onRetry} variant="outline">
          <RotateCwIcon aria-hidden />
          Try again
        </Button>
      )}
    </div>
  );
}

export { errorMessage };
