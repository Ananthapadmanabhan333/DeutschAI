import { Flag } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, View } from "react-native";

import { Button } from "@/components/ui/button";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { type ReportIn, reportAnswer } from "@/lib/queries";

type Category = ReportIn["category"];

const CATEGORIES: { value: Category; label: string; features: ReportIn["feature"][] }[] = [
  {
    value: "wrong_german",
    label: "The German is wrong",
    features: ["tutor", "writing", "speaking"],
  },
  {
    value: "wrong_explanation",
    label: "The explanation is wrong",
    features: ["tutor", "writing", "speaking"],
  },
  {
    value: "wrong_score",
    label: "The score or correction is unfair",
    features: ["writing", "speaking"],
  },
  { value: "misheard", label: "It heard something I didn't say", features: ["speaking"] },
  { value: "unclear", label: "It's unclear", features: ["tutor", "writing", "speaking"] },
  {
    value: "inappropriate",
    label: "It's inappropriate",
    features: ["tutor", "writing", "speaking"],
  },
  { value: "other", label: "Something else", features: ["tutor", "writing", "speaking"] },
];

/** "Report a problem" for an AI answer (PRD CMS-FR-12); a person on the team reviews it. */
export function ReportButton({
  feature,
  sourceId,
}: {
  feature: ReportIn["feature"];
  sourceId: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) return <Text variant="caption">Reported. Thank you.</Text>;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Report a problem with this answer"
        onPress={() => setOpen(true)}
        hitSlop={8}
        className="min-h-11 flex-row items-center gap-1 self-start"
      >
        <Icon as={Flag} size={14} color="mutedForeground" />
        <Text variant="caption">Report a problem</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <View className="flex-1 justify-center px-5">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={() => setOpen(false)}
            className="absolute inset-0 bg-black/55"
          />
          <View
            accessibilityViewIsModal
            className="gap-4 rounded-xl border border-border bg-popover p-5"
          >
            <Text variant="heading" className="text-popover-foreground">
              Report a problem
            </Text>
            <Text variant="muted">
              A person on the team reviews it with what the AI was given and what it said.
            </Text>
            <ChoiceGroup label="What's wrong?">
              {CATEGORIES.filter((c) => c.features.includes(feature)).map((c) => (
                <ChoiceItem
                  key={c.value}
                  title={c.label}
                  selected={category === c.value}
                  onSelect={() => setCategory(c.value)}
                />
              ))}
            </ChoiceGroup>
            <TextField
              label="Anything to add? (optional)"
              value={comment}
              onChangeText={setComment}
              maxLength={1000}
              multiline
            />
            <View className="flex-row justify-end gap-2">
              <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
              <Button
                label="Send report"
                disabled={!category}
                loading={busy}
                onPress={async () => {
                  if (!category) return;
                  setBusy(true);
                  try {
                    await reportAnswer({
                      feature,
                      source_id: sourceId,
                      category,
                      comment: comment.trim() || null,
                    });
                    toast("Thanks for telling us. A person will look at it.");
                    setSent(true);
                    setOpen(false);
                  } catch (e) {
                    if ((e as { code?: string }).code === "already_reported") {
                      setSent(true);
                      setOpen(false);
                    } else toast(errorMessage(e), "error");
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
