import { RecordingPresets, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { Mic, Square } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { View } from "react-native";

import { MicPermission } from "@/components/mic-permission";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Press Record, speak, press Stop: the take is sent at once (``onRecorded`` gets the file).
 * Recording stops by itself at ``maxSeconds``. Asks for the microphone first, with an
 * explanation (PRD PLT-FR-09).
 */
export function Recorder({
  maxSeconds,
  onRecorded,
  busy = false,
  label = "Record",
}: {
  maxSeconds: number;
  onRecorded: (uri: string) => void;
  busy?: boolean;
  label?: string;
}) {
  return (
    <MicPermission>
      <RecorderControls maxSeconds={maxSeconds} onRecorded={onRecorded} busy={busy} label={label} />
    </MicPermission>
  );
}

function RecorderControls({
  maxSeconds,
  onRecorded,
  busy,
  label,
}: {
  maxSeconds: number;
  onRecorded: (uri: string) => void;
  busy: boolean;
  label: string;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const stopping = useRef(false);

  async function stop() {
    if (stopping.current) return;
    stopping.current = true;
    await recorder.stop();
    stopping.current = false;
    if (recorder.uri) onRecorded(recorder.uri);
  }

  useEffect(() => {
    if (state.isRecording && state.durationMillis >= maxSeconds * 1000) void stop();
    // stop() is stable enough for this check; re-running on its identity isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isRecording, state.durationMillis, maxSeconds]);

  return (
    <View className="gap-2">
      {state.isRecording ? (
        <Button label="Stop" icon={Square} variant="destructive" onPress={() => void stop()} />
      ) : (
        <Button
          label={label}
          icon={Mic}
          loading={busy}
          onPress={async () => {
            await recorder.prepareToRecordAsync();
            recorder.record();
          }}
        />
      )}
      {state.isRecording && (
        <Text variant="muted" accessibilityLiveRegion="polite">
          Recording {clock(state.durationMillis)} of {clock(maxSeconds * 1000)}
        </Text>
      )}
    </View>
  );
}
