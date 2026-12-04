"use client";

import { Button } from "@deutschai/ui/button";
import { errorMessage } from "@deutschai/ui/error-state";
import { PlayIcon, Volume2Icon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { mediaUrl } from "@/components/listening/audio-player";
import { type ExamAudio, playExamAudio } from "@/lib/api/queries";

/**
 * A listening text. In a running mock it plays from the start to the end, as often as the
 * exam allows: no pause, no skipping, and each play is counted by the server first (so a reload
 * can't reset the count). In practice and after a part is handed in it has normal controls.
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
  const element = useRef<HTMLAudioElement>(null);
  const [used, setUsed] = useState(audio.plays_used);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [asking, setAsking] = useState(false);

  if (audio.url) {
    return (
      <audio
        controls
        preload="none"
        src={mediaUrl(audio.url)}
        aria-label={label}
        className="w-full max-w-md"
      />
    );
  }

  const allowed = audio.plays_allowed ?? 0;
  const left = Math.max(0, allowed - used);

  async function play() {
    setAsking(true);
    try {
      const granted = await playExamAudio(attemptId, audio.id);
      setUsed(granted.plays_used);
      const el = element.current;
      if (!el) return;
      el.src = mediaUrl(granted.url);
      el.currentTime = 0;
      await el.play();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <audio
        ref={element}
        preload="none"
        onPlay={() => setPlaying(true)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setProgress(el.duration ? el.currentTime / el.duration : 0);
        }}
      />
      <Button
        type="button"
        variant={left > 0 ? "default" : "outline"}
        size="sm"
        disabled={left === 0 || playing || asking}
        onClick={() => void play()}
        aria-label={`Play ${label}`}
      >
        {playing ? <Volume2Icon aria-hidden /> : <PlayIcon aria-hidden />}
        {playing ? "Playing" : `Play ${label}`}
      </Button>
      {playing && (
        <span
          className="h-1.5 w-32 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${label} playing`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <span
            className="block h-full bg-primary"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </span>
      )}
      <span className="text-sm text-muted-foreground">
        {left === 0
          ? `Played ${allowed === 1 ? "once" : `${allowed} times`}`
          : `${left} of ${allowed} ${allowed === 1 ? "play" : "plays"} left`}
      </span>
    </div>
  );
}
