import { formatBytes } from "@deutschai/domain";
import NetInfo from "@react-native-community/netinfo";
import { CheckCircle2, Download } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { readSettings } from "@/lib/app-settings";
import { useAuth } from "@/lib/auth";
import { downloadChapter, downloadedChapters } from "@/lib/offline/downloads";

/** Downloads a chapter for offline use (PRD PLT-FR-05). With data saver on, only on Wi-Fi. */
export function DownloadButton({ moduleId, title }: { moduleId: string; title: string }) {
  const toast = useToast();
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const [state, setState] = useState(
    () => downloadedChapters(userId).find((c) => c.moduleId === moduleId) ?? null,
  );
  const [progress, setProgress] = useState<string | null>(null);

  async function download() {
    if (readSettings().dataSaver) {
      const net = await NetInfo.fetch();
      if (net.type !== "wifi") {
        toast("Data saver is on: downloads wait for Wi-Fi.", "error");
        return;
      }
    }
    setProgress("Preparing…");
    try {
      const done = await downloadChapter(userId, moduleId, (n, total) =>
        setProgress(total ? `Recordings ${n} of ${total}` : "Saving…"),
      );
      setState(done);
      toast(`${title} is on your phone`, "success");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setProgress(null);
    }
  }

  if (state && !progress) {
    return (
      <View
        className="flex-row items-center gap-1.5"
        accessible
        accessibilityLabel={`${title} downloaded`}
      >
        <Icon as={CheckCircle2} size={16} color="success" />
        <Text variant="caption">
          On this phone{state.sizeBytes ? ` · ${formatBytes(state.sizeBytes)}` : ""}
        </Text>
      </View>
    );
  }
  return (
    <Button
      label={progress ?? `Download for offline`}
      accessibilityHint={`Saves ${title} on this phone`}
      icon={Download}
      size="sm"
      variant="outline"
      className="self-start"
      loading={progress !== null}
      onPress={() => void download()}
    />
  );
}
