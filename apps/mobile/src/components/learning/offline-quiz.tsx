import {
  describeAnswer,
  isAnswered,
  previewScore,
  toApiResponse,
  type QuizResponse,
} from "@deutschai/domain";
import { CheckCircle2, CloudUpload, XCircle } from "lucide-react-native";
import { useState } from "react";
import { AccessibilityInfo, Text as Span, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import type { OfflineLesson } from "@/lib/offline/downloads";
import { useSync } from "@/lib/offline/sync";
import { playHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

import { QuestionInput } from "./question-input";

export type OfflineExercise = OfflineLesson["exercises"][number];

export interface OfflineResult {
  exerciseId: string;
  percent: number;
  passed: boolean | null;
}

/**
 * An exercise from a downloaded chapter, answered without a connection (docs/OFFLINE.md).
 * Each answer is checked on the phone with the downloaded key, by the same rules as the server;
 * at the end the answers are queued and the server scores them again when they upload. That
 * score is the one that counts, and the learner is told so.
 */
export function OfflineQuiz({
  data,
  onResult,
}: {
  data: OfflineExercise;
  onResult?: (result: OfflineResult) => void;
}) {
  const sync = useSync();
  const questions = [...data.exercise.questions].sort((a, b) => a.position - b.position);
  const keys = new Map(data.keys.map((k) => [k.question_id, k]));
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<QuizResponse | null>(null);
  const [checked, setChecked] = useState<boolean | null | undefined>(undefined);
  const [answers, setAnswers] = useState<{ question_id: string; response: QuizResponse }[]>([]);
  const [earned, setEarned] = useState({ points: 0, pending: 0 });
  const [result, setResult] = useState<OfflineResult | null>(null);

  const max = questions.reduce((sum, q) => sum + q.points, 0);

  if (result) {
    return (
      <Card accessibilityLiveRegion="polite" className="gap-3">
        <Text variant="display">{result.percent}%</Text>
        <Text variant="body" className="text-lg">
          {result.passed === true
            ? "Passed on this phone."
            : result.passed === null
              ? "Passed so far. One answer is waiting for review."
              : "Not passed yet. Look at the explanations and try again."}
        </Text>
        <View className="flex-row items-start gap-2">
          <Icon as={CloudUpload} size={18} color="mutedForeground" />
          <Text variant="muted" className="flex-1">
            Checked on your phone. Your answers upload when you&apos;re online and DeutschAI scores
            them again; that score is the one that counts.
          </Text>
        </View>
        {result.passed === false && (
          <Button
            label="Try again"
            variant="outline"
            onPress={() => {
              setResult(null);
              setIndex(0);
              setAnswers([]);
              setEarned({ points: 0, pending: 0 });
            }}
          />
        )}
      </Card>
    );
  }

  const question = questions[index]!;
  const key = keys.get(question.id);

  function check() {
    if (!value) return;
    const response = toApiResponse(question, value);
    const correct = previewScore(question.type, key?.answer ?? null, response);
    setChecked(correct);
    playHaptic(correct === true ? "correct" : correct === null ? "graded" : "wrong");
    setAnswers((a) => [...a, { question_id: question.id, response }]);
    setEarned((e) => ({
      points: e.points + (correct ? question.points : 0),
      pending: e.pending + (correct === null ? question.points : 0),
    }));
    AccessibilityInfo.announceForAccessibility(
      correct === true ? "Correct" : correct === null ? "Saved for review" : "Not quite",
    );
  }

  function next() {
    setValue(null);
    setChecked(undefined);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      return;
    }
    const percent = max ? Math.round((100 * earned.points) / max) : 0;
    const best = max ? (100 * (earned.points + earned.pending)) / max : 0;
    const mark = data.exercise.pass_mark_percent;
    const passed = best < mark ? false : earned.pending ? null : true;
    sync.record("exercise.submitted", { exercise_id: data.exercise.id, responses: answers });
    const done = { exerciseId: data.exercise.id, percent, passed };
    setResult(done);
    onResult?.(done);
  }

  const explanation = key?.explanation?.en;
  return (
    <Card className="gap-5">
      <View className="flex-row justify-between gap-3">
        <Text variant="muted" className="flex-1">
          {data.exercise.title} · offline
        </Text>
        <Text variant="muted">
          {index + 1} of {questions.length}
        </Text>
      </View>
      <Text variant="heading" accessibilityRole="header">
        {question.prompt}
      </Text>
      <QuestionInput
        question={question}
        value={value}
        onChange={setValue}
        disabled={checked !== undefined}
      />
      {checked !== undefined && (
        <View
          accessibilityLiveRegion="polite"
          className={cn(
            "gap-1.5 rounded-lg border px-4 py-3",
            checked === true
              ? "border-success/40 bg-success/5"
              : checked === null
                ? "border-border bg-muted"
                : "border-destructive/40 bg-destructive/5",
          )}
        >
          <View className="flex-row items-center gap-2">
            {checked !== null && (
              <Icon
                as={checked ? CheckCircle2 : XCircle}
                color={checked ? "success" : "destructive"}
              />
            )}
            <Text variant="subheading" className="text-base">
              {checked === true ? "Correct" : checked === null ? "Saved for review" : "Not quite"}
            </Text>
          </View>
          {checked === false && key?.answer && (
            <Text variant="body">
              Correct answer:{" "}
              <Span className="font-semibold">{describeAnswer(question, key.answer)}</Span>
            </Text>
          )}
          {explanation && <Text variant="muted">{explanation}</Text>}
        </View>
      )}
      {checked !== undefined ? (
        <Button
          label={index + 1 >= questions.length ? "See result" : "Next question"}
          onPress={next}
        />
      ) : (
        <Button label="Check" onPress={check} disabled={!isAnswered(question, value)} />
      )}
    </Card>
  );
}
