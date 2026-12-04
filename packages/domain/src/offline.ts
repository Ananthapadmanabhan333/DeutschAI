/**
 * Offline learning on the device (docs/OFFLINE.md, ADR-014).
 *
 * `previewScore` checks an answer against a downloaded answer key exactly as the server does
 * (`backend/.../content/scoring.py`), so the learner gets feedback offline. It is a preview:
 * the answers are queued as sync events and the server scores them again when they upload.
 * Event ids are made on the device, so an event uploaded twice is applied once.
 */

export type AnswerKey = Record<string, unknown> | null;

/** Trim and collapse whitespace. Case is kept: German capitalises nouns. */
export function normalise(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

const PUNCTUATION = /[\][.,!?;:"„“”«»()–—…]/g;

/** What counts in a dictation: the words, their spelling and capitals. */
export function dictationText(text: string): string {
  return normalise(text.replace(/’/g, "'").replace(PUNCTUATION, " "));
}

/**
 * Whether a response is right, by the same rules as the server; null when only a person can
 * judge it (free text) or there is no key.
 */
export function previewScore(
  type: string,
  key: AnswerKey,
  response: Record<string, unknown>,
): boolean | null {
  if (!key || type === "free_text") return null;
  switch (type) {
    case "single_choice":
      return response.option_id === key.correct_option_id;
    case "multiple_choice": {
      const given = new Set((response.option_ids as string[] | undefined) ?? []);
      const right = new Set((key.correct_option_ids as string[] | undefined) ?? []);
      return given.size === right.size && [...given].every((id) => right.has(id));
    }
    case "gap_fill": {
      const accepted = (key.accepted as string[][] | undefined) ?? [];
      const gaps = (response.gaps as string[] | undefined) ?? [];
      return (
        gaps.length === accepted.length &&
        gaps.every((value, i) => accepted[i]!.map(normalise).includes(normalise(value)))
      );
    }
    case "word_order": {
      const order = ((response.order as string[] | undefined) ?? []).map((t) =>
        normalise(t).toLowerCase(),
      );
      const orders = (key.accepted_orders as string[][] | undefined) ?? [];
      return orders.some(
        (o) =>
          o.length === order.length && o.every((t, i) => normalise(t).toLowerCase() === order[i]),
      );
    }
    case "dictation": {
      const given = dictationText(String(response.text ?? ""));
      return ((key.accepted as string[] | undefined) ?? []).some((a) => dictationText(a) === given);
    }
    default:
      return null;
  }
}

// --- sync events (version 1) ------------------------------------------------------------------

export type SyncEventType = "exercise.submitted" | "lesson.completed" | "review.answered";

export interface SyncEvent {
  id: string;
  type: SyncEventType;
  occurred_at: string;
  payload: Record<string, unknown>;
}

export type SyncStatus = "applied" | "skipped" | "rejected";

/** A UUIDv7 (time-ordered), made on the device. */
export function uuidv7(now: number = Date.now(), random: () => number = Math.random): string {
  const bytes = new Uint8Array(16);
  let ms = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  for (let i = 6; i < 16; i++) bytes[i] = Math.floor(random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function syncEvent(
  type: SyncEventType,
  payload: Record<string, unknown>,
  at: Date = new Date(),
): SyncEvent {
  return { id: uuidv7(at.getTime()), type, occurred_at: at.toISOString(), payload };
}

/** Events still to upload: everything without a final outcome. Applied, skipped and rejected
 * events are final (the server keeps their outcome); only network failures are retried. */
export function pendingEvents<T extends { status: SyncStatus | "pending" }>(events: T[]): T[] {
  return events.filter((e) => e.status === "pending");
}

/** Waiting time before the next upload attempt after `failures` failed ones: 5 s doubling,
 * at most 5 minutes. */
export function retryDelayMs(failures: number): number {
  return Math.min(5 * 60_000, 5_000 * 2 ** Math.max(0, failures - 1));
}

/** "1.2 MB" for a download size. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Whether an app version is older than the oldest supported one ("0.1.0" style). */
export function isOlderVersion(version: string, minimum: string): boolean {
  const a = version.split(".").map(Number);
  const b = minimum.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}
