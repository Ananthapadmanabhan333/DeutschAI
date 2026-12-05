import { PauseCircle } from "lucide-react-native";
import { View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useFeaturePaused } from "@/lib/app-version";

const NAMES = { tutor: "The AI tutor", writing: "Writing feedback", speaking: "Speaking" } as const;

/** Says up front when the team has paused a feature, so nobody records or writes in vain. */
export function FeaturePaused({ feature }: { feature: keyof typeof NAMES }) {
  if (!useFeaturePaused(feature)) return null;
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-start gap-2 rounded-lg border border-warning bg-warning/10 p-3"
    >
      <Icon as={PauseCircle} size={18} color="warning" />
      <Text variant="body" className="flex-1">
        {NAMES[feature]} is paused for now and will be back soon. You can still read what you did
        before.
      </Text>
    </View>
  );
}
