import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Pause, Play, RotateCcw } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { config } from "@/lib/config";
import { localAudio } from "@/lib/offline/downloads";
import { cn } from "@/lib/utils";

void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);

/** A recording's source: the downloaded file if there is one, else its signed link. */
export function audioSource(assetId: string, url: string | null | undefined): string | null {
  const local = localAudio(assetId);
  if (local) return local;
  if (!url) return null;
  return url.startsWith("http") ? url : `${config.apiUrl ?? ""}${url}`;
}

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Plays one clip of a recording (a dictation sentence or a question's excerpt), stopping at
 * its end. The end is checked often, so the next word isn't heard.
 */
export function ClipPlayer({
  source,
  startMs = 0,
  endMs,
  label,
}: {
  source: string;
  startMs?: number;
  endMs?: number | null;
  label: string;
}) {
  const player = useAudioPlayer(source, { updateInterval: 50 });
  const status = useAudioPlayerStatus(player);
  const end = endMs ? endMs / 1000 : null;

  useEffect(() => {
    if (end !== null && status.playing && status.currentTime >= end) player.pause();
  }, [end, status.playing, status.currentTime, player]);

  return (
    <Button
      label={status.playing ? `Playing: ${label}` : `Play: ${label}`}
      icon={status.playing ? Pause : Play}
      variant="outline"
      className="self-start"
      onPress={() => {
        if (status.playing) {
          player.pause();
          return;
        }
        void player.seekTo(startMs / 1000).then(() => player.play());
      }}
    />
  );
}

const SPEEDS = [0.75, 0.9, 1, 1.25];

/**
 * A lesson recording (phase 12 on mobile): play and pause, back to the start, a position bar,
 * four speeds, and the transcript after listening. Nothing plays by itself (data saver).
 */
export function RecordingPlayer({
  source,
  title,
  transcript,
  credit,
  onEnded,
}: {
  source: string;
  title: string;
  transcript: string;
  credit?: string | null;
  onEnded?: () => void;
}) {
  const player = useAudioPlayer(source, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const ended = useRef(false);

  useEffect(() => {
    if (status.didJustFinish && !ended.current) {
      ended.current = true;
      setShowTranscript(true);
      onEnded?.();
    }
  }, [status.didJustFinish, onEnded]);

  const duration = status.duration || 0;
  const progress = duration ? Math.min(1, status.currentTime / duration) : 0;
  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-4">
      <Text variant="subheading" accessibilityLanguage="de-DE">
        {title}
      </Text>
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={status.playing ? `Pause ${title}` : `Play ${title}`}
          onPress={() => (status.playing ? player.pause() : player.play())}
          className="size-12 items-center justify-center rounded-full bg-primary active:opacity-80"
        >
          <Icon as={status.playing ? Pause : Play} color="primaryForeground" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to the start"
          onPress={() => void player.seekTo(0)}
          className="size-11 items-center justify-center rounded-full border border-border"
        >
          <Icon as={RotateCcw} size={18} color="foreground" />
        </Pressable>
        <View className="flex-1 gap-1">
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <View className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
          </View>
          <Text variant="caption">
            {clock(status.currentTime)} / {clock(duration)}
          </Text>
        </View>
      </View>
      <View accessibilityLabel="Speed" className="flex-row flex-wrap gap-2">
        {SPEEDS.map((s) => (
          <Pressable
            key={s}
            accessibilityRole="button"
            accessibilityState={{ selected: speed === s }}
            accessibilityLabel={`Speed ${s}`}
            onPress={() => {
              setSpeed(s);
              player.setPlaybackRate(s);
            }}
            className={cn(
              "min-h-11 justify-center rounded-md border px-3",
              speed === s ? "border-primary bg-secondary" : "border-border",
            )}
          >
            <Text variant="label">{s}×</Text>
          </Pressable>
        ))}
      </View>
      {showTranscript ? (
        <Text variant="body" accessibilityLanguage="de-DE" className="leading-7">
          {transcript}
        </Text>
      ) : (
        <Button
          label="Show the transcript"
          variant="ghost"
          size="sm"
          className="self-start"
          onPress={() => setShowTranscript(true)}
        />
      )}
      {credit && <Text variant="caption">{credit}</Text>}
    </View>
  );
}
