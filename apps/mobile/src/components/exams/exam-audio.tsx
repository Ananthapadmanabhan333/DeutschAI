import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Play, Volume2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { ClipPlayer, audioSource } from "@/components/audio/players";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { type ExamAudio, playExamAudio } from "@/lib/queries";

/**
 * A listening text. In a running mock it plays from the start to the end, as often as the
 * exam allows: no pause and no skipping, and the server counts each play first (so closing the
 * app doesn't reset the count). In practice and after handing in, it has normal controls.
 */
export function ExamAudioControl({
  attemptId,
  audio,
  label,
}: {
  attemptId: string;
  audio: ExamAudio;
  label: string;
}) {
  const source = audio.url ? audioSource(audio.id, audio.url) : null;
  if (source) return <ClipPlayer source={source} label={label} />;
  return <LimitedPlayer attemptId={attemptId} audio={audio} label={label} />;
}

function LimitedPlayer({
  attemptId,
  audio,
  label,
}: {
  attemptId: string;
  audio: ExamAudio;
  label: string;
}) {
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const toast = useToast();
  const [used, setUsed] = useState(audio.plays_used);
  const [asking, setAsking] = useState(false);
  const allowed = audio.plays_allowed ?? 0;
  const left = Math.max(0, allowed - used);
  const playing = status.playing;
  const progress = status.duration ? status.currentTime / status.duration : 0;

  async function play() {
    setAsking(true);
    try {
      const granted = await playExamAudio(attemptId, audio.id);
      setUsed(granted.plays_used);
      const uri = audioSource(audio.id, granted.url);
      if (!uri) return;
      player.replace({ uri });
      await player.seekTo(0);
      player.play();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setAsking(false);
    }
  }

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant={left > 0 ? "primary" : "outline"}
          icon={playing ? Volume2 : Play}
          label={playing ? "Playing" : `Play ${label}`}
          loading={asking}
          disabled={left === 0 || playing || asking}
          onPress={() => void play()}
        />
        <Text variant="muted">
          {left === 0
            ? `Played ${allowed === 1 ? "once" : `${allowed} times`}`
            : `${left} of ${allowed} ${allowed === 1 ? "play" : "plays"} left`}
        </Text>
      </View>
      {playing && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${label} playing`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
          className="h-1.5 w-40 overflow-hidden rounded-full bg-muted"
        >
          <View className="h-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
        </View>
      )}
    </View>
  );
}
