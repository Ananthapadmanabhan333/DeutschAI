import { describeAnswer, isAnswered, toApiResponse, type QuizResponse } from "@deutschai/domain";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Text as Span, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import {
  answerQuestion,
  startAttempt,
  submitAttempt,
  useExercise,
  type AnswerResult,
  type Attempt,
} from "@/lib/queries";
import { playHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { QuestionInput } from "./question-input";

type Phase = "loading" | "question" | "checking" | "feedback" | "submitting" | "done" | "error";

/**
 * One exercise as an interactive quiz: a question at a time, checked by the server, with the
 * correct answer and an explanation after each. An unfinished attempt resumes where it stopped.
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
  const [value, setValue] = useState<QuizResponse | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  const questions = [...(exercise.data?.questions ?? [])].sort((a, b) => a.position - b.position);

  useEffect(() => {
    if (!exercise.data) return;
    let cancelled = false;
    const ordered = [...exercise.data.questions].sort((a, b) => a.position - b.position);
    startAttempt(exerciseId)
      .then((started) => {
        if (cancelled) return;
        setAttempt(started);
        const answered = new Set(started.responses.map((r) => r.question_id));
        const next = ordered.findIndex((q) => !answered.has(q.id));
        setIndex(next === -1 ? ordered.length : next);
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
  }, [exercise.data, exerciseId, round]);

  useEffect(() => {
    if (phase !== "submitting" || !attempt) return;
    submitAttempt(attempt.id)
      .then((done) => {
        setAttempt(done);
        setPhase("done");
        onResult?.(done);
        void queryClient.invalidateQueries({ queryKey: ["mistakes"] });
        void queryClient.invalidateQueries({ queryKey: ["motivation"] });
      })
      .catch((e: unknown) => {
        setError(e);
        setPhase("error");
      });
  }, [phase, attempt, onResult, queryClient]);

  if (exercise.isPending) return <LoadingView label="Loading the exercise" />;
  if (exercise.isError)
    return (
      <ErrorView
        title="This exercise didn't load"
        error={exercise.error}
        onRetry={() => void exercise.refetch()}
      />
    );
  if (phase === "error")
    return (
      <ErrorView
        title="Something went wrong with this quiz"
        error={error}
        onRetry={() => {
          setPhase("loading");
          setRound((r) => r + 1);
        }}
      />
    );
  if (phase === "loading" || !attempt) return <LoadingView label="Starting the quiz" />;
  if (phase === "submitting") return <LoadingView label="Scoring your answers" />;
  if (phase === "done") {
    return (
      <QuizResult
        attempt={attempt}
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
    setPhase("checking");
    try {
      const answer = await answerQuestion(attempt.id, question.id, toApiResponse(question, value));
      setResult(answer);
      setPhase("feedback");
      playHaptic(
        answer.is_correct === true ? "correct" : answer.is_correct === null ? "graded" : "wrong",
      );
      AccessibilityInfo.announceForAccessibility(
        answer.is_correct === true
          ? "Correct"
          : answer.is_correct === null
            ? "Saved for review"
            : `Not quite. Correct answer: ${describeAnswer(question, answer.correct_answer)}`,
      );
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
    <Card className="gap-5">
      <View className="gap-2">
        <View className="flex-row justify-between gap-3">
          <Text variant="muted" className="flex-1">
            {exercise.data.title}
          </Text>
          <Text variant="muted">
            {index + 1} of {questions.length}
          </Text>
        </View>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: questions.length, now: index }}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <View
            className="h-full rounded-full bg-primary"
            style={{ width: `${(index / questions.length) * 100}%` }}
          />
        </View>
      </View>
      <Text variant="heading" accessibilityRole="header">
        {question.prompt}
      </Text>
      <QuestionInput
        question={question}
        value={value}
        onChange={setValue}
        disabled={phase !== "question"}
      />
      {phase === "feedback" && result && (
        <Feedback result={result} correctAnswer={describeAnswer(question, result.correct_answer)} />
      )}
      {phase === "feedback" ? (
        <Button
          label={index + 1 >= questions.length ? "See result" : "Next question"}
          onPress={next}
        />
      ) : (
        <Button
          label="Check"
          onPress={() => void check()}
          loading={phase === "checking"}
          disabled={!isAnswered(question, value)}
        />
      )}
    </Card>
  );
}

function Feedback({ result, correctAnswer }: { result: AnswerResult; correctAnswer: string }) {
  const correct = result.is_correct === true;
  const pending = result.is_correct === null;
  const explanation = result.explanation.en;
  return (
    <View
      accessibilityLiveRegion="polite"
      className={cn(
        "gap-1.5 rounded-lg border px-4 py-3",
        correct
          ? "border-success/40 bg-success/5"
          : pending
            ? "border-border bg-muted"
            : "border-destructive/40 bg-destructive/5",
      )}
    >
      <View className="flex-row items-center gap-2">
        {!pending && (
          <Icon as={correct ? CheckCircle2 : XCircle} color={correct ? "success" : "destructive"} />
        )}
        <Text variant="subheading" className="text-base">
          {correct ? "Correct" : pending ? "Saved for review" : "Not quite"}
        </Text>
      </View>
      {!correct && !pending && correctAnswer.length > 0 && (
        <Text variant="body">
          Correct answer: <Span className="font-semibold">{correctAnswer}</Span>
        </Text>
      )}
      {explanation && <Text variant="muted">{explanation}</Text>}
    </View>
  );
}

function QuizResult({ attempt, onRetry }: { attempt: Attempt; onRetry: () => void }) {
  const percent = Math.round(Number(attempt.score_percent ?? 0));
  return (
    <Card accessibilityLiveRegion="polite" className="gap-3">
      <Text variant="display">{percent}%</Text>
      <Text variant="body" className="text-lg">
        {attempt.passed === true
          ? "Passed. Well done."
          : attempt.passed === null
            ? "Passed so far. One answer is waiting for review."
            : "Not passed yet. Look at the explanations and try again."}
      </Text>
      <Text variant="muted">
        {attempt.score_points} of {attempt.max_points} points.
      </Text>
      {attempt.passed === false && <Button label="Try again" variant="outline" onPress={onRetry} />}
    </Card>
  );
}
