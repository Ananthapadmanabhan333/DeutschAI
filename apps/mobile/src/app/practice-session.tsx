import { describeAnswer, isAnswered, toApiResponse, type QuizResponse } from "@deutschai/domain";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { QuestionInput } from "@/components/learning/question-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { answerPractice, startPractice, type Schemas } from "@/lib/queries";

type Session = Schemas["PracticeSessionOut"];
type Item = Schemas["PracticeItemOut"];

/** Eight ungraded questions chosen for the learner: weakest topics first (phase 8). */
export default function PracticeSessionScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<QuizResponse | null>(null);
  const [result, setResult] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    startPractice()
      .then((s) => live && setSession(s))
      .catch((e: unknown) => live && setError(e));
    return () => {
      live = false;
    };
  }, [round]);

  if (error)
    return (
      <Screen>
        <ErrorView
          title="Practice couldn't start"
          error={error}
          onRetry={() => {
            setError(null);
            setRound((r) => r + 1);
          }}
        />
      </Screen>
    );
  if (!session)
    return <LoadingView label="Choosing your questions" className="flex-1 bg-background" />;
  const items = [...session.items].sort((a, b) => a.position - b.position);
  const item = items[index];
  if (!item) {
    return (
      <Screen>
        <Card className="gap-3">
          <Text variant="heading">Done</Text>
          <Text variant="body">
            {session.correct_count} of {session.item_count} right. Practice isn&apos;t graded; it
            shows what to work on.
          </Text>
          <Button
            label="Another session"
            onPress={() => {
              setSession(null);
              setIndex(0);
              setRound((r) => r + 1);
            }}
          />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      <Text variant="muted">
        {index + 1} of {items.length} · {item.reason}
      </Text>
      <Card className="gap-4">
        <Text variant="heading">{item.question.prompt}</Text>
        <QuestionInput
          question={item.question}
          value={value}
          onChange={setValue}
          disabled={!!result}
        />
        {result && (
          <View accessibilityLiveRegion="polite" className="gap-1">
            <Text variant="subheading">
              {result.is_correct ? "Correct" : result.is_correct === null ? "Saved" : "Not quite"}
            </Text>
            {!result.is_correct && result.correct_answer && (
              <Text variant="body">
                Correct answer: {describeAnswer(item.question, result.correct_answer)}
              </Text>
            )}
            {result.explanation?.en && <Text variant="muted">{result.explanation.en}</Text>}
          </View>
        )}
        {result ? (
          <Button
            label="Next"
            onPress={() => {
              setResult(null);
              setValue(null);
              setSession((s) =>
                s ? { ...s, correct_count: s.correct_count + (result.is_correct ? 1 : 0) } : s,
              );
              setIndex(index + 1);
            }}
          />
        ) : (
          <Button
            label="Check"
            loading={busy}
            disabled={!isAnswered(item.question, value)}
            onPress={async () => {
              if (!value) return;
              setBusy(true);
              try {
                setResult(
                  await answerPractice(session.id, item.id, toApiResponse(item.question, value)),
                );
              } catch (e) {
                setError(e);
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
      </Card>
    </Screen>
  );
}
