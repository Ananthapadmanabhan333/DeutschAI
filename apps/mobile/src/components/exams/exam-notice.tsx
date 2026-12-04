import { Info } from "lucide-react-native";
import { View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";

export const NON_AFFILIATION =
  "DeutschAI is independent. It is not affiliated with the Goethe-Institut, telc gGmbH, ÖSD or the TestDaF-Institut, issues no certificates and cannot guarantee a pass. Exam names only describe which format a practice paper follows. Scores are practice estimates.";

/** On every exam screen (PRD EXM-FR-12). */
export function ExamNotice() {
  return (
    <View className="flex-row items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
      <Icon as={Info} size={16} color="mutedForeground" />
      <Text variant="caption" className="flex-1">
        {NON_AFFILIATION}
      </Text>
    </View>
  );
}

export const STATUS_LABELS = {
  no_evidence: "No mock yet",
  not_ready: "Not ready yet",
  getting_close: "Getting close",
  practice_ready: "Practice-ready",
} as const;

export function countdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export function points(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
