"use client";

import { Button } from "@deutschai/ui/button";
import { Spinner } from "@deutschai/ui/spinner";
import { MicIcon, SquareIcon } from "lucide-react";
import { useState } from "react";

import { transcribeVoiceTurn } from "@/lib/api/queries";

import { speechErrorMessage } from "./errors";
import { LiveWaveform } from "./live-waveform";
import { RECORDER_ERRORS, useRecorder } from "./use-recorder";

/**
 * Push to talk for the role play: the recording is recognised and the text put into the
 * message box, for the learner to check before sending. Nothing is stored.
 */
export function VoiceInput({
  onText,
  disabled,
}: {
  onText: (text: string, unclear: string[]) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function transcribe(blob: Blob) {
    setBusy(true);
    setMessage(null);
    transcribeVoiceTurn(blob)
      .then((turn) => {
        if (turn.outcome === "scored" && turn.transcript) {
          onText(turn.transcript, turn.unsure_words);
          setMessage(
            turn.unsure_words.length
              ? `Check the words the recogniser wasn't sure of: ${turn.unsure_words.join(", ")}.`
              : null,
          );
        } else {
          setMessage(turn.hint ?? "Nothing was heard. Try again.");
        }
      })
      .catch((e: unknown) => setMessage(speechErrorMessage(e)))
      .finally(() => setBusy(false));
  }

  const r = useRecorder({ maxSeconds: 60, onTake: transcribe });
  const recording = r.state === "recording";

  return (
    <div className="flex flex-col items-end gap-1">
      {recording ? (
        <div className="flex items-center gap-2">
          <LiveWaveform analyser={r.analyser} className="[&_canvas]:w-16" />
          <Button
            type="button"
            variant="destructive"
            size="icon"
            aria-label="Stop recording"
            onClick={r.stop}
          >
            <SquareIcon aria-hidden />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Speak your message"
          disabled={disabled || busy || r.state === "starting"}
          onClick={() => {
            r.reset();
            void r.start();
          }}
        >
          {busy ? <Spinner className="size-4" /> : <MicIcon aria-hidden />}
        </Button>
      )}
      {(r.error || message) && (
        <p role="status" className="max-w-64 text-right text-xs text-muted-foreground">
          {r.error ? RECORDER_ERRORS[r.error] : message}
        </p>
      )}
    </div>
  );
}
