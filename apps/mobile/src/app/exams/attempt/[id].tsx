import { useQueryClient } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { Clock } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { ExamNotice, countdown } from "@/components/exams/exam-notice";
import { type Answers, PartView } from "@/components/exams/part-view";
import { ResultView } from "@/components/exams/result-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import {
  type ExamAttempt,
  type ExamBlock,
  abandonExamAttempt,
  saveExamAnswers,
  startExamBlock,
  submitExamBlock,
  useExamAttempt,
} from "@/lib/queries";

/** The number of each part's first item, counting through its module like an exam paper. */
function firstNumbers(block: ExamBlock): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of block.modules) {
    let next = 1;
    for (const p of m.parts) {
      out[p.key] = next;
      next += p.items.length;
    }
  }
  return out;
}

/** A mock or a practice part: intro, the timed runner, then the result and the answers. */
export default function AttemptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const attempt = useExamAttempt(id);
  const queryClient = useQueryClient();
  const setAttempt = useCallback(
    (a: ExamAttempt) => {
      queryClient.setQueryData(["exams", "attempt", a.id], a);
      void queryClient.invalidateQueries({ queryKey: ["exams"], refetchType: "none" });
    },
    [queryClient],
  );
  if (attempt.isPending)
    return <LoadingView label="Loading the exam" className="flex-1 bg-background" />;
  if (attempt.isError)
    return (
      <Screen>
        <ErrorView error={attempt.error} onRetry={() => void attempt.refetch()} />
      </Screen>
    );
  const a = attempt.data;
  const current = a.blocks.find((b) => b.status !== "submitted");
  const title = a.mode === "mock" ? "Mock exam" : `Practice: ${a.blocks[0]?.title ?? ""}`;
  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <Text variant="muted">
        {a.paper_title}, {a.short_name} format.{" "}
        {a.mode === "mock" ? "Timed, in the exam's order." : "Untimed."}
      </Text>
      <ExamNotice />
      {a.mode === "mock" && a.blocks.length > 1 && (
        <View className="flex-row flex-wrap gap-2" accessibilityLabel="Parts of this mock">
          {a.blocks.map((b) => (
            <Text
              key={b.key}
              variant="label"
              className={`rounded-full border px-3 py-1 ${b.key === current?.key ? "border-primary" : "border-border text-muted-foreground"}`}
            >
              {b.title}
              {b.status === "submitted" ? " ✓" : ""}
            </Text>
          ))}
        </View>
      )}
      {a.status === "abandoned" ? (
        <Text variant="body">You ended this mock early. Nothing more is scored.</Text>
      ) : a.status === "completed" ? (
        <View className="gap-6">
          <ResultView attempt={a} onAttempt={setAttempt} />
          <Text variant="heading" className="text-lg">
            Your answers
          </Text>
          {a.blocks.map((b) =>
            b.modules.flatMap((m) =>
              m.parts.map((p) => (
                <PartView
                  key={`${b.key}.${m.key}.${p.key}`}
                  firstNumber={firstNumbers(b)[p.key]}
                  attemptId={a.id}
                  part={p}
                  editable={false}
                  answers={{}}
                  onAnswer={() => undefined}
                  text={p.writing?.text ?? ""}
                  onText={() => undefined}
                  onAttempt={setAttempt}
                />
              )),
            ),
          )}
        </View>
      ) : current ? (
        current.status === "not_started" ? (
          <BlockIntro attempt={a} block={current} onAttempt={setAttempt} />
        ) : (
          <BlockRunner
            key={current.key}
            attempt={a}
            block={current}
            receivedAt={attempt.dataUpdatedAt}
            onAttempt={setAttempt}
          />
        )
      ) : null}
      {a.status === "in_progress" && a.mode === "mock" && (
        <EndMock attempt={a} onAttempt={setAttempt} />
      )}
    </Screen>
  );
}

function BlockIntro({
  attempt,
  block,
  onAttempt,
}: {
  attempt: ExamAttempt;
  block: ExamBlock;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const parts = block.modules.flatMap((m) => m.parts);
  return (
    <Card className="gap-3">
      <Text variant="subheading">
        {block.title}: {block.minutes} minutes
      </Text>
      {parts.map((p) => (
        <Text key={p.key} variant="body">
          • {p.title}: {p.description}
        </Text>
      ))}
      <Text variant="muted">
        The clock starts when you press Start and doesn&apos;t stop if you leave the app. Your
        answers are saved as you go.
      </Text>
      <Button
        icon={Clock}
        label={`Start ${block.title}`}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            onAttempt(await startExamBlock(attempt.id, block.key));
          } catch (e) {
            toast(errorMessage(e), "error");
            setBusy(false);
          }
        }}
      />
    </Card>
  );
}

/** Seconds left on the server's clock. The deadline is moved onto the device clock once, using
 * the server time sent with the attempt, so a wrong phone clock doesn't change it. */
function useRemaining(
  deadline: string | null | undefined,
  serverNow: string,
  receivedAt: number,
  onExpire: () => void,
) {
  const [left, setLeft] = useState<number | null>(null);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (!deadline) return;
    const endsAt = Date.parse(deadline) - (Date.parse(serverNow) - receivedAt);
    const tick = () => {
      const seconds = (endsAt - Date.now()) / 1000;
      setLeft(seconds);
      if (seconds <= 0) expire.current();
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline, serverNow, receivedAt]);
  return deadline ? left : null;
}

function BlockRunner({
  attempt,
  block,
  receivedAt,
  onAttempt,
}: {
  attempt: ExamAttempt;
  block: ExamBlock;
  receivedAt: number;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const toast = useToast();
  const parts = block.modules.flatMap((m) => m.parts);
  const numbers = firstNumbers(block);
  const [answers, setAnswers] = useState<Answers>({});
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(parts.filter((p) => p.writing).map((p) => [p.key, p.writing?.text ?? ""])),
  );
  const pending = useRef<{ answers: Answers; texts: Record<string, string> }>({
    answers: {},
    texts: {},
  });
  const [saved, setSaved] = useState<"saved" | "saving" | "unsaved" | "error">("saved");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const handedIn = useRef(false);
  const warned = useRef<Set<number>>(new Set());
  const practice = attempt.mode === "practice";

  const flush = useCallback(async () => {
    const batch = pending.current;
    if (Object.keys(batch.answers).length === 0 && Object.keys(batch.texts).length === 0) return;
    pending.current = { answers: {}, texts: {} };
    setSaved("saving");
    try {
      await saveExamAnswers(attempt.id, block.key, batch);
      setSaved("saved");
    } catch {
      pending.current = {
        answers: { ...batch.answers, ...pending.current.answers },
        texts: { ...batch.texts, ...pending.current.texts },
      };
      setSaved("error");
    }
  }, [attempt.id, block.key]);

  useEffect(() => {
    if (saved !== "unsaved") return;
    const timer = setTimeout(() => void flush(), 800);
    return () => clearTimeout(timer);
  }, [saved, answers, texts, flush]);

  const handIn = useCallback(async () => {
    if (handedIn.current) return;
    handedIn.current = true;
    setSubmitting(true);
    try {
      await flush();
      onAttempt(await submitExamBlock(attempt.id, block.key));
    } catch (e) {
      handedIn.current = false;
      toast(errorMessage(e), "error");
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  }, [attempt.id, block.key, flush, onAttempt, toast]);

  // Time is up: hand in what was saved. The server would close the part anyway.
  const left = useRemaining(block.deadline_at, attempt.server_now, receivedAt, () => {
    void handIn();
  });

  useEffect(() => {
    if (left === null) return;
    for (const [mark, message] of [
      [300, "Five minutes left."],
      [60, "One minute left."],
    ] as const) {
      if (left <= mark && left > 0 && !warned.current.has(mark)) {
        warned.current.add(mark);
        AccessibilityInfo.announceForAccessibility(message);
      }
    }
  }, [left]);

  const warn = left !== null && left <= 300;
  return (
    <View className="gap-6">
      {left !== null && (
        // Also in the header, so the time stays visible while scrolling through the parts.
        <Stack.Screen
          options={{
            headerRight: () => (
              <Text
                variant="subheading"
                accessibilityLabel={`Time left: ${countdown(left)}`}
                className={warn ? "text-destructive" : undefined}
              >
                {countdown(left)}
              </Text>
            ),
          }}
        />
      )}
      <View className="flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <Text variant="subheading">{block.title}</Text>
        <View className="flex-row items-center gap-4">
          <Text variant="muted" accessibilityLiveRegion="polite">
            {saved === "saving"
              ? "Saving…"
              : saved === "error"
                ? "Not saved: check your connection"
                : saved === "unsaved"
                  ? "Unsaved changes"
                  : "Saved"}
          </Text>
          {left !== null && (
            <View
              className="flex-row items-center gap-1.5"
              accessibilityRole="timer"
              accessibilityLabel={`Time left: ${countdown(left)}`}
            >
              <Icon as={Clock} size={16} color={warn ? "destructive" : "foreground"} />
              <Text variant="subheading" className={warn ? "text-destructive" : undefined}>
                {countdown(left)}
              </Text>
            </View>
          )}
        </View>
      </View>
      {parts.map((p) => (
        <PartView
          key={p.key}
          firstNumber={numbers[p.key]}
          attemptId={attempt.id}
          part={p}
          editable={!submitting}
          answers={answers}
          onAnswer={(item, response) => {
            setAnswers((all) => ({ ...all, [item]: response }));
            pending.current.answers[item] = response;
            setSaved("unsaved");
          }}
          text={texts[p.key] ?? ""}
          onText={(text) => {
            setTexts((all) => ({ ...all, [p.key]: text }));
            pending.current.texts[p.key] = text;
            setSaved("unsaved");
          }}
          onAttempt={onAttempt}
        />
      ))}
      <View className="gap-3 border-t border-border pt-4">
        {confirming ? (
          <>
            <Text variant="body">
              {practice
                ? "Check your answers now?"
                : `Hand in ${block.title}? You can't change it afterwards.`}
            </Text>
            <Button
              label={practice ? "Yes, check them" : "Yes, hand it in"}
              loading={submitting}
              onPress={() => void handIn()}
            />
            <Button variant="ghost" label="Not yet" onPress={() => setConfirming(false)} />
          </>
        ) : (
          <Button
            label={practice ? "Check my answers" : `Hand in ${block.title}`}
            loading={submitting}
            onPress={() => setConfirming(true)}
          />
        )}
        {submitting && parts.some((p) => p.writing) && (
          <Text variant="muted">Scoring your text takes a few seconds…</Text>
        )}
      </View>
    </View>
  );
}

function EndMock({
  attempt,
  onAttempt,
}: {
  attempt: ExamAttempt;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const toast = useToast();
  const [sure, setSure] = useState(false);
  return sure ? (
    <Card className="gap-2">
      <Text variant="body">End the mock now? Parts not handed in are not scored.</Text>
      <Button
        variant="destructive"
        size="sm"
        label="End the mock"
        onPress={async () => {
          try {
            onAttempt(await abandonExamAttempt(attempt.id));
          } catch (e) {
            toast(errorMessage(e), "error");
          }
        }}
      />
      <Button variant="ghost" size="sm" label="Keep going" onPress={() => setSure(false)} />
    </Card>
  ) : (
    <Button variant="ghost" size="sm" label="End this mock early" onPress={() => setSure(true)} />
  );
}
