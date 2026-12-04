import { syncEvent, type SyncEvent, type SyncEventType, type SyncStatus } from "@deutschai/domain";
import { unwrap } from "@deutschai/api-client";

import { api } from "../api";
import { db } from "./db";

/**
 * Learning done offline, queued as events (ADR-014). Each event keeps its device-made id, so
 * an upload that is retried after a lost response is applied once by the server.
 */
export interface QueuedEvent extends SyncEvent {
  status: SyncStatus | "pending";
  result: Record<string, unknown> | null;
  failures: number;
}

interface Row {
  id: string;
  type: SyncEventType;
  occurred_at: string;
  payload: string;
  status: SyncStatus | "pending";
  result: string | null;
  failures: number;
}

function parse(row: Row): QueuedEvent {
  return {
    id: row.id,
    type: row.type,
    occurred_at: row.occurred_at,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    status: row.status,
    result: row.result ? (JSON.parse(row.result) as Record<string, unknown>) : null,
    failures: row.failures,
  };
}

export function enqueue(
  userId: string,
  type: SyncEventType,
  payload: Record<string, unknown>,
): SyncEvent {
  const event = syncEvent(type, payload);
  db().runSync(
    "INSERT INTO outbox (id, user_id, type, occurred_at, payload) VALUES (?, ?, ?, ?, ?)",
    event.id,
    userId,
    event.type,
    event.occurred_at,
    JSON.stringify(event.payload),
  );
  return event;
}

export function pending(userId: string): QueuedEvent[] {
  return db()
    .getAllSync<Row>(
      "SELECT * FROM outbox WHERE user_id = ? AND status = 'pending' ORDER BY occurred_at",
      userId,
    )
    .map(parse);
}

export function recent(userId: string, limit = 20): QueuedEvent[] {
  return db()
    .getAllSync<Row>(
      "SELECT * FROM outbox WHERE user_id = ? ORDER BY occurred_at DESC LIMIT ?",
      userId,
      limit,
    )
    .map(parse);
}

export interface FlushResult {
  sent: number;
  applied: number;
  rejected: number;
}

/**
 * Uploads every pending event in batches, oldest first. A network or server failure leaves
 * them pending (and counts a failure for the back-off); each event's outcome is stored.
 */
export async function flush(userId: string, batchSize = 50): Promise<FlushResult> {
  if (!api) throw new Error("The app isn't connected to the DeutschAI API.");
  const result: FlushResult = { sent: 0, applied: 0, rejected: 0 };
  for (;;) {
    const batch = pending(userId).slice(0, batchSize);
    if (batch.length === 0) return result;
    let out;
    try {
      out = await unwrap(
        api.POST("/v1/sync/events", {
          body: {
            events: batch.map((e) => ({
              id: e.id,
              type: e.type,
              occurred_at: e.occurred_at,
              payload: e.payload,
            })),
          },
        }),
      );
    } catch (error) {
      for (const e of batch) {
        db().runSync("UPDATE outbox SET failures = failures + 1 WHERE id = ?", e.id);
      }
      throw error;
    }
    for (const o of out.outcomes) {
      db().runSync(
        "UPDATE outbox SET status = ?, result = ? WHERE id = ?",
        o.status,
        JSON.stringify(o.result),
        o.id,
      );
      result.sent += 1;
      if (o.status === "applied") result.applied += 1;
      if (o.status === "rejected") result.rejected += 1;
    }
  }
}

/** Removes one account's queued events (after they are synced, or on sign-out). */
export function clearOutbox(userId: string, onlyFinished = false) {
  db().runSync(
    onlyFinished
      ? "DELETE FROM outbox WHERE user_id = ? AND status != 'pending'"
      : "DELETE FROM outbox WHERE user_id = ?",
    userId,
  );
}
