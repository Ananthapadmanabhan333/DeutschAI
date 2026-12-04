import { CheckCircle2, XCircle } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { type ExamAttempt, rescoreExam } from "@/lib/queries";

import { points } from "./exam-notice";

const LABEL_NAMES: Record<string, string> = {
  practice_estimate: "Practice estimate",
  readiness_estimate: "Readiness estimate",
};

const PART_STATUS: Record<string, string> = {
  scored: "",
  not_answered: "not answered",
  too_short: "too short to assess",
  no_speech: "nothing clear was heard",
  unavailable: "not scored yet",
  pending: "not done",
};

/** A mock's or practice's result: modules, parts, decidable pass rules and every note. */
export function ResultView({
  attempt,
  onAttempt,
}: {
  attempt: ExamAttempt;
  onAttempt: (a: ExamAttempt) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const result = attempt.result!;
  const titles = new Map(
    attempt.blocks.flatMap((b) =>
      b.modules.flatMap((m) => m.parts.map((p) => [`${m.key}.${p.key}`, `${m.title} ${p.title}`])),
    ),
  );
  const unavailable = Object.values(result.modules).some((m) =>
    Object.values(m.parts).some((p) => p.status === "unavailable"),
  );
  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text variant="heading" accessibilityRole="header">
          {attempt.mode === "mock" ? "Your mock result" : "Your practice result"}
        </Text>
        <Text variant="muted">{LABEL_NAMES[result.label] ?? result.label}</Text>
      </View>
      {result.pass_rules.map((rule) => (
        <Card
          key={rule.title}
          className={`flex-row items-start gap-3 ${rule.passed ? "border-success" : "border-destructive"}`}
        >
          <Icon
            as={rule.passed ? CheckCircle2 : XCircle}
            size={20}
            color={rule.passed ? "success" : "destructive"}
          />
          <View className="flex-1 gap-0.5">
            <Text variant="subheading">
              {rule.title}: {rule.percent}% (pass mark {rule.min_percent}%)
            </Text>
            <Text variant="muted">
              {rule.passed
                ? "Above the pass mark in this practice paper."
                : "Below the pass mark in this practice paper."}
            </Text>
          </View>
        </Card>
      ))}
      {Object.entries(result.modules).map(([key, m]) => (
        <Card key={key} className="gap-2">
          <View className="flex-row items-baseline justify-between">
            <Text variant="subheading">{m.title}</Text>
            <Text variant="heading">{m.complete ? `${m.percent}%` : "…"}</Text>
          </View>
          <Text variant="muted">
            {points(m.points)} of {points(m.max)} points
            {m.complete ? "" : " so far: a part still needs its score"}
          </Text>
          {Object.entries(m.parts).map(([partKey, p]) => (
            <View key={partKey} className="flex-row justify-between gap-2">
              <Text variant="body" className="flex-1">
                {titles.get(`${key}.${partKey}`) ?? partKey}
                {PART_STATUS[p.status] ? ` (${PART_STATUS[p.status]})` : ""}
              </Text>
              <Text variant="body">
                {points(p.points)} / {points(p.max)}
              </Text>
            </View>
          ))}
        </Card>
      ))}
      {unavailable && (
        <Card className="gap-2 border-warning">
          <Text variant="body">A writing text couldn&apos;t be scored when you handed it in.</Text>
          <Button
            size="sm"
            label="Score again"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                onAttempt(await rescoreExam(attempt.id));
              } catch (e) {
                toast(errorMessage(e), "error");
              } finally {
                setBusy(false);
              }
            }}
          />
        </Card>
      )}
      {result.notes.map((note) => (
        <Text key={note} variant="caption">
          {note}
        </Text>
      ))}
    </View>
  );
}
