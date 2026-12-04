"use client";

import { Button } from "@deutschai/ui/button";
import { Spinner } from "@deutschai/ui/spinner";
import { Volume2Icon } from "lucide-react";
import { useState } from "react";

import { fetchSpeech } from "@/lib/api/queries";

import { speechErrorMessage } from "./errors";

// One player for the page, so a new sentence stops the previous one; and the audio of each
// text is fetched once per visit (the server caches it too).
const urls = new Map<string, string>();
let player: HTMLAudioElement | null = null;

/** Plays German text in the server's voice. */
export function ListenButton({
  text,
  label = "Listen",
  size = "sm",
}: {
  text: string;
  label?: string;
  size?: "sm" | "default";
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function play() {
    setError(null);
    setLoading(true);
    try {
      let url = urls.get(text);
      if (!url) {
        url = URL.createObjectURL(await fetchSpeech(text));
        urls.set(text, url);
      }
      player?.pause();
      player = new Audio(url);
      await player.play();
    } catch (e) {
      setError(speechErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <Button type="button" variant="outline" size={size} onClick={() => void play()}>
        {loading ? <Spinner className="size-4" /> : <Volume2Icon aria-hidden />}
        {label}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  );
}
