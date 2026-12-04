import { countWords } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { Recorder } from "@/components/audio/recorder";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import {
  type ExamAttempt,
  type PaperItem,
  type PaperPart,
  submitExamSpeaking,
  useSpeechConsent,
} from "@/lib/queries";

import { ExamAudioControl } from "./exam-audio";
import { points } from "./exam-notice";

export type Answers = Record<string, Record<string, unknown>>;

export interface PartViewProps {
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

/** One part of a paper: instructions, texts, recordings and items, or its writing or speaking
 * task. After the part is handed in it shows the right answers and explanations. */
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
  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text variant="subheading" accessibilityRole="header">
          {part.title}
          {part.score
            ? `  ·  ${points(part.score.points)} of ${points(part.score.max)} points`
            : ""}
        </Text>
        {part.instructions ? (
          <Text variant="body" accessibilityLanguage="de-DE" className="font-medium">
            {part.instructions}
          </Text>
        ) : null}
        {part.instructions_en ? <Text variant="muted">{part.instructions_en}</Text> : null}
      </View>
      {texts.map((t) => (
        <Card key={t.id} className="gap-1">
          {t.title ? <Text variant="label">{t.title}</Text> : null}
          <Text variant="body" accessibilityLanguage="de-DE">
            {t.body}
          </Text>
        </Card>
      ))}
      {part.items.map((item, index) => {
        const audio =
          item.audio_id && firstUse.get(item.audio_id) === item.id
            ? part.audio.find((a) => a.id === item.audio_id)
            : undefined;
        const number = (props.firstNumber ?? 1) + index;
        return (
          <View key={item.id} className="gap-3">
            {audio && (
              <View className="gap-1">
                <ExamAudioControl
                  attemptId={props.attemptId}
                  audio={audio}
                  label={`text ${number}`}
                />
                {audio.transcript ? (
                  <Text variant="muted" accessibilityLanguage="de-DE">
                    Transcript: {audio.transcript}
                  </Text>
                ) : null}
              </View>
            )}
            <ItemView
              item={item}
              number={number}
              task={part.task}
              texts={part.texts}
              editable={props.editable}
              value={props.answers[item.id] ?? item.response ?? null}
              onChange={(r) => props.onAnswer(item.id, r)}
            />
          </View>
        );
      })}
      {part.writing && <WritingView {...props} />}
      {part.speaking && <SpeakingView {...props} />}
    </View>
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
  const checked = item.correct !== null && item.correct !== undefined;
  const prompt = `${number}. ${item.prompt}`;
  return (
    <View className="gap-2">
      <Text variant="body" accessibilityLanguage="de-DE" className="font-medium">
        {prompt}
      </Text>
      {task === "gap_fill" ? (
        <TextField
          label={`Answer ${number}`}
          value={((value?.gaps as string[] | undefined) ?? [""])[0] ?? ""}
          onChangeText={(t) => onChange({ gaps: [t] })}
          editable={editable}
          autoCorrect={false}
          autoCapitalize="none"
        />
      ) : (
        <ChoiceGroup label={prompt}>
          {(item.options ?? []).map((option) => {
            const body = option.text_id ? texts.find((t) => t.id === option.text_id)?.body : null;
            const [heading, ...rest] = (body ?? option.text).split("\n");
            return (
              <ChoiceItem
                key={option.id}
                title={`${option.id}) ${heading}`}
                description={rest.length ? rest.join("\n") : undefined}
                aside={checked && item.answer === option.id ? "Answer" : undefined}
                selected={value?.option_id === option.id}
                onSelect={() => editable && onChange({ option_id: option.id })}
                className={checked && item.answer === option.id ? "border-success" : undefined}
              />
            );
          })}
        </ChoiceGroup>
      )}
      {checked && (
        <View className="flex-row items-start gap-2" accessibilityLiveRegion="polite">
          <Icon
            as={item.correct ? CheckCircle2 : XCircle}
            size={16}
            color={item.correct ? "success" : "destructive"}
          />
          <Text variant="body" className="flex-1">
            {item.correct ? "Right." : `Not quite. The answer: ${answerText(item)}.`}{" "}
            {item.explanation}
          </Text>
        </View>
      )}
    </View>
  );
}

function answerText(item: PaperItem): string {
  const option = item.options?.find((o) => o.id === item.answer);
  return option ? `${option.id}) ${option.text}` : (item.answer ?? "");
}

function WritingView({ part, editable, text, onText }: PartViewProps) {
  const router = useRouter();
  const task = part.writing!;
  const words = countWords(text);
  return (
    <View className="gap-3">
      <Card className="gap-2">
        <Text variant="body" accessibilityLanguage="de-DE" className="font-medium">
          {task.prompt_de}
        </Text>
        {task.content_points.map((p) => (
          <Text key={p} variant="body" accessibilityLanguage="de-DE">
            • {p}
          </Text>
        ))}
        <Text variant="muted">
          {task.instructions} Aim for {task.min_words} to {task.max_words} words.
        </Text>
      </Card>
      <TextField
        label="Your text"
        value={text}
        onChangeText={onText}
        editable={editable}
        multiline
        autoCorrect={false}
        spellCheck={false}
        className="min-h-48"
        textAlignVertical="top"
        hint={`${words} ${words === 1 ? "word" : "words"}`}
      />
      {part.score?.status === "scored" && part.score.source_id && (
        <Button
          variant="outline"
          size="sm"
          label="Read the full feedback on this text"
          onPress={() =>
            router.push({
              pathname: "/writing/result/[id]",
              params: { id: part.score!.source_id! },
            })
          }
        />
      )}
      {part.score?.status === "unavailable" && (
        <Text variant="body" className="text-warning">
          This text couldn&apos;t be scored just now. Use &quot;Score again&quot; on the result.
        </Text>
      )}
      {part.score?.status === "too_short" && <Text variant="muted">{part.score.detail}</Text>}
    </View>
  );
}

function SpeakingView({ attemptId, part, editable, onAttempt }: PartViewProps) {
  const router = useRouter();
  const toast = useToast();
  const task = part.speaking!;
  const consent = useSpeechConsent();
  const [busy, setBusy] = useState(false);
  const answered =
    part.score !== null &&
    part.score !== undefined &&
    !["no_speech", "unavailable"].includes(part.score.status);
  return (
    <View className="gap-3">
      <Card className="gap-2">
        <Text variant="body" accessibilityLanguage="de-DE" className="font-medium">
          {task.prompt_de}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {task.content_points.map((p) => (
            <Text key={p} variant="label" className="rounded-md border border-border px-2 py-1">
              {p}
            </Text>
          ))}
        </View>
        <Text variant="muted">{task.instructions}</Text>
      </Card>
      {task.transcript ? (
        <Text variant="muted" accessibilityLanguage="de-DE">
          Heard: {task.transcript}
        </Text>
      ) : null}
      {editable &&
        !answered &&
        (consent.isPending ? null : consent.data?.processing ? (
          <Recorder
            maxSeconds={task.max_seconds}
            busy={busy}
            label="Record my answer"
            onRecorded={async (uri) => {
              setBusy(true);
              try {
                onAttempt(await submitExamSpeaking(attemptId, part.key, uri));
              } catch (e) {
                toast(errorMessage(e), "error");
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : (
          <View className="gap-2">
            <Text variant="body">
              To answer speaking parts, allow voice processing first. The clock keeps running.
            </Text>
            <Button
              variant="outline"
              size="sm"
              label="Open Speaking"
              onPress={() => router.push("/speaking")}
            />
          </View>
        ))}
      {part.score?.status === "no_speech" && editable && (
        <Text variant="body" className="text-warning">
          Nothing clear was heard. Record your answer again.
        </Text>
      )}
    </View>
  );
}
