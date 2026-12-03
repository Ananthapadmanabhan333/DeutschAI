import { AlertCircle } from "lucide-react-native";
import { View } from "react-native";

import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";

/** A form-level error, announced when it appears. */
export function FormAlert({ message }: { message: string }) {
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      className="flex-row gap-2.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3"
    >
      <Icon as={AlertCircle} color="destructive" size={18} />
      <Text variant="body" className="flex-1 text-sm text-destructive">
        {message}
      </Text>
    </View>
  );
}
