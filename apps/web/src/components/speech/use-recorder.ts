"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderState = "idle" | "starting" | "recording" | "done";
export type RecorderError = "unsupported" | "denied" | "no_device" | "in_use" | "failed";

/** Browsers record different formats: WebM/Opus (Chrome, Edge, Firefox), MP4/AAC (Safari). */
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
// Below this peak level (0 to 1) the whole take was too quiet to recognise well.
const QUIET_PEAK = 0.04;

export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return undefined;
  return MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

export function recorderErrorKind(error: unknown): RecorderError {
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "no_device";
    case "NotReadableError":
    case "AbortError":
      return "in_use";
    default:
      return "failed";
  }
}

export const RECORDER_ERRORS: Record<RecorderError, string> = {
  unsupported:
    "This browser can't record audio. Use a current version of Chrome, Edge, Firefox or Safari.",
  denied:
    "Microphone access is blocked. Allow the microphone for this site in your browser's address bar or settings, then try again.",
  no_device: "No microphone was found. Connect one and try again.",
  in_use: "The microphone is being used by another app. Close it and try again.",
  failed: "Recording didn't start. Try again, or reload the page.",
};

/**
 * Records from the microphone: a level meter while recording, a timer that stops at
 * ``maxSeconds``, and the finished take as a Blob with a playback URL.
 */
export function useRecorder({
  maxSeconds,
  onTake,
}: {
  maxSeconds: number;
  /** Called with each finished recording. */
  onTake?: (blob: Blob) => void;
}) {
  const onTakeRef = useRef(onTake);
  useEffect(() => {
    onTakeRef.current = onTake;
  });
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<RecorderError | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string; quiet: boolean } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const frame = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const peak = useRef(0);

  const release = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (timer.current !== null) clearInterval(timer.current);
    frame.current = timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void audio.current?.close().catch(() => undefined);
    audio.current = null;
    setLevel(0);
  }, []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("unsupported");
      return;
    }
    setState("starting");
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      setError(recorderErrorKind(e));
      setState("idle");
      return;
    }
    stream.current = media;
    const chunks: Blob[] = [];
    const mimeType = pickMimeType();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
    } catch (e) {
      release();
      setError(recorderErrorKind(e));
      setState("idle");
      return;
    }
    recorder.current = rec;
    peak.current = 0;
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    rec.onstop = () => {
      release();
      const blob = new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" });
      setTake((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { blob, url: URL.createObjectURL(blob), quiet: peak.current < QUIET_PEAK };
      });
      setState("done");
      onTakeRef.current?.(blob);
    };

    // The level meter: loudness of the microphone signal, also used for the quiet warning.
    try {
      const context = new AudioContext();
      audio.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(media).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        let max = 0;
        for (const s of samples) max = Math.max(max, Math.abs(s));
        peak.current = Math.max(peak.current, max);
        setLevel(Math.min(1, max * 2));
        frame.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      peak.current = 1; // no meter available: don't warn about a level we can't measure
    }

    const started = Date.now();
    setElapsed(0);
    timer.current = setInterval(() => {
      const seconds = (Date.now() - started) / 1000;
      setElapsed(seconds);
      if (seconds >= maxSeconds) stop();
    }, 100);
    rec.start(250);
    setState("recording");
  }, [maxSeconds, release, stop]);

  const reset = useCallback(() => {
    stop();
    setTake((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
    setElapsed(0);
    setError(null);
    setState("idle");
  }, [stop]);

  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") {
        recorder.current.onstop = null;
        recorder.current.stop();
      }
      release();
    },
    [release],
  );
  useEffect(() => () => (take ? URL.revokeObjectURL(take.url) : undefined), [take]);

  return { state, error, elapsed, level, take, start, stop, reset };
}
