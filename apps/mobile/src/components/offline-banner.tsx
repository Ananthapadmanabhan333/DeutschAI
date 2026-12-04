import { CloudOff, RefreshCw } from "lucide-react-native";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSync } from "@/lib/offline/sync";

import { Icon } from "./ui/icon";
import { Text } from "./ui/text";

/**
 * The online/offline indicator (PRD PLT-FR-05): shown while offline, and while learning done
 * offline is waiting to upload. Tapping it uploads now.
 */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const { online, pendingCount, syncing, syncNow } = useSync();
  if (Platform.OS === "web") return null;
  const offline = online === false;
  if (!offline && pendingCount === 0) return null;
  const label = offline
    ? pendingCount > 0
      ? `Offline. ${pendingCount} ${pendingCount === 1 ? "answer" : "answers"} will upload when you're back online.`
      : "Offline. Downloaded lessons and your reviews still work."
    : syncing
      ? "Uploading what you did offline…"
      : `${pendingCount} offline ${pendingCount === 1 ? "answer" : "answers"} waiting to upload. Tap to try now.`;
  return (
    <Pressable
      accessibilityRole={offline ? "text" : "button"}
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
      disabled={offline || syncing}
      onPress={() => void syncNow()}
      style={{ paddingTop: insets.top }}
      className={offline ? "bg-muted" : "bg-secondary"}
    >
      <View className="flex-row items-center gap-2 px-5 py-2">
        <Icon as={offline ? CloudOff : RefreshCw} size={16} color="mutedForeground" />
        <Text variant="caption" className="flex-1 text-foreground">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
