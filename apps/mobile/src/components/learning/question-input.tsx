import {
  addToken,
  gapParts,
  questionOptions,
  questionTokens,
  removeToken,
  type QuizResponse,
} from "@deutschai/domain";
import { Check } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, TextInput, View } from "react-native";

import { ClipPlayer, audioSource } from "@/components/audio/players";
import { ChoiceItem } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import type { QuestionPublic } from "@/lib/queries";
import { useAppTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface QuestionInputProps {
  question: QuestionPublic;
  value: QuizResponse | null;
  onChange: (value: QuizResponse) => void;
  disabled: boolean;
}

interface Clip {
  asset_id: string;
  url?: string | null;
  start_ms?: number | null;
  end_ms?: number | null;
}

/** The question's recording (listening and dictation), then its answer controls. */
export function QuestionInput(props: QuestionInputProps) {
  const clip = props.question.payload.audio as Clip | undefined;
  const source = clip ? audioSource(clip.asset_id, clip.url) : null;
  if (!clip) return <AnswerControls {...props} />;
  return (
    <View className="gap-4">
      {source ? (
        <ClipPlayer
          source={source}
          startMs={clip.start_ms ?? 0}
          endMs={clip.end_ms}
          label="the recording for this question"
        />
      ) : (
        <Text variant="muted">This recording isn&apos;t on your phone. Connect to listen.</Text>
      )}
      <AnswerControls {...props} />
    </View>
  );
}

/** The answer controls for one question, by type. Every control is labelled for screen readers. */
function AnswerControls({ question, value, onChange, disabled }: QuestionInputProps) {
  const { colors } = useAppTheme();
  switch (question.type) {
    case "single_choice":
      return (
        <View accessibilityRole="radiogroup" accessibilityLabel={question.prompt} className="gap-2">
          {questionOptions(question).map((option) => (
            <ChoiceItem
              key={option.id}
              title={option.text}
              selected={value?.option_id === option.id}
              onSelect={() => !disabled && onChange({ option_id: option.id })}
            />
          ))}
        </View>
      );
    case "multiple_choice": {
      const chosen = (value?.option_ids as string[] | undefined) ?? [];
      return (
        <View accessibilityLabel={question.prompt} className="gap-2">
          {questionOptions(question).map((option) => {
            const checked = chosen.includes(option.id);
            return (
              <Pressable
                key={option.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                accessibilityLabel={option.text}
                disabled={disabled}
                onPress={() =>
                  onChange({
                    option_ids: checked
                      ? chosen.filter((id) => id !== option.id)
                      : [...chosen, option.id],
                  })
                }
                className={cn(
                  "min-h-12 flex-row items-center gap-3 rounded-lg border bg-card px-4 py-3 active:opacity-80",
                  checked ? "border-primary bg-secondary" : "border-border",
                )}
              >
                <View
                  className={cn(
                    "h-5 w-5 items-center justify-center rounded border",
                    checked ? "border-primary bg-primary" : "border-input",
                  )}
                >
                  {checked && <Icon as={Check} color="primaryForeground" size={14} />}
                </View>
                <Text variant="body" className="flex-1 font-medium">
                  {option.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      );
    }
    case "gap_fill": {
      const parts = gapParts(question);
      const gaps = (value?.gaps as string[] | undefined) ?? parts.slice(1).map(() => "");
      return (
        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-2">
          {parts.map((part, i) => (
            <Fragment key={i}>
              {part.trim().length > 0 && (
                <Text variant="body" className="text-lg">
                  {part.trim()}
                </Text>
              )}
              {i < parts.length - 1 && (
                <TextInput
                  accessibilityLabel={`Gap ${i + 1}`}
                  value={gaps[i] ?? ""}
                  editable={!disabled}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  placeholder="…"
                  placeholderTextColor={colors.mutedForeground}
                  onChangeText={(text) =>
                    onChange({ gaps: gaps.map((g, j) => (j === i ? text : g)) })
                  }
                  className="min-h-11 min-w-28 rounded-md border border-input bg-card px-3 font-sans text-lg text-foreground"
                />
              )}
            </Fragment>
          ))}
        </View>
      );
    }
    case "word_order": {
      const tokens = questionTokens(question);
      const order = (value?.order as string[] | undefined) ?? [];
      const used = new Set((value?.positions as number[] | undefined) ?? []);
      return (
        <View className="gap-3">
          <View
            accessibilityLabel={
              order.length ? `Your sentence: ${order.join(" ")}` : "Your sentence"
            }
            className="min-h-14 flex-row flex-wrap items-center gap-2 rounded-lg border border-dashed border-input bg-card px-3 py-2"
          >
            {order.length === 0 && <Text variant="muted">Tap the words in the right order.</Text>}
            {order.map((word, i) => (
              <Pressable
                key={`${word}-${i}`}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${word}`}
                disabled={disabled}
                onPress={() => onChange(removeToken(question, value, i))}
                className="min-h-11 justify-center rounded-md bg-secondary px-3"
              >
                <Text variant="body" className="font-medium text-secondary-foreground">
                  {word}
                </Text>
              </Pressable>
            ))}
          </View>
          <View accessibilityLabel="Words to use" className="flex-row flex-wrap gap-2">
            {tokens.map((word, i) => (
              <Pressable
                key={`${word}-${i}`}
                accessibilityRole="button"
                accessibilityLabel={`Add ${word}`}
                accessibilityState={{ disabled: disabled || used.has(i) }}
                disabled={disabled || used.has(i)}
                onPress={() => onChange(addToken(question, value, i))}
                className={cn(
                  "min-h-11 justify-center rounded-md border border-border bg-card px-3",
                  used.has(i) && "opacity-40",
                )}
              >
                <Text variant="body" className="font-medium">
                  {word}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
    }
    case "dictation":
      return (
        <TextInput
          accessibilityLabel="What you heard"
          value={(value?.text as string | undefined) ?? ""}
          editable={!disabled}
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Write what you heard"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={(text) => onChange({ text })}
          className="min-h-14 rounded-md border border-input bg-card p-3 font-sans text-base text-foreground"
        />
      );
    default:
      return (
        <TextInput
          accessibilityLabel="Your answer"
          value={(value?.text as string | undefined) ?? ""}
          editable={!disabled}
          multiline
          placeholder="Your answer"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={(text) => onChange({ text })}
          className="min-h-28 rounded-md border border-input bg-card p-3 font-sans text-base text-foreground"
          textAlignVertical="top"
        />
      );
  }
}
