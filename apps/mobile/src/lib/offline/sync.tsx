import { retryDelayMs, type SyncEventType } from "@deutschai/domain";
import NetInfo from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import { useAuth } from "../auth";
import { enqueue, flush, pending } from "./outbox";

interface SyncState {
  /** null until the first network check. */
  online: boolean | null;
  pendingCount: number;
  syncing: boolean;
  lastSyncedAt: Date | null;
  lastError: string | null;
  /** Queues an event and uploads it at once if online. */
  record: (type: SyncEventType, payload: Record<string, unknown>) => void;
  syncNow: () => Promise<void>;
}

const SyncContext = createContext<SyncState | null>(null);

/**
 * Keeps the outbox moving (PRD PLT-FR-05, X-NFR-04): uploads queued events when the device
 * comes online, when the app returns to the foreground, after each new event, and on a
 * back-off timer after a failure. Applied events refresh the screens that depend on them.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();
  const [online, setOnline] = useState<boolean | null>(null);
  const [pendingCount, setPendingCount] = useState(() => (userId ? pending(userId).length : 0));
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const failures = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const retry = useRef<() => void>(() => undefined);

  const refreshCount = useCallback(() => {
    setPendingCount(userId ? pending(userId).length : 0);
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!userId || running.current) return;
    if (pending(userId).length === 0) return;
    running.current = true;
    setSyncing(true);
    try {
      const result = await flush(userId);
      failures.current = 0;
      setLastError(null);
      setLastSyncedAt(new Date());
      if (result.sent > 0) {
        for (const key of [
          "progress",
          "review",
          "attempts",
          "mistakes",
          "insights",
          "history",
          "motivation",
        ]) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
      }
    } catch (error) {
      failures.current += 1;
      setLastError(error instanceof Error ? error.message : "Couldn't reach DeutschAI");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => retry.current(), retryDelayMs(failures.current));
    } finally {
      running.current = false;
      setSyncing(false);
      refreshCount();
    }
  }, [userId, queryClient, refreshCount]);

  useEffect(() => {
    retry.current = () => void syncNow();
  }, [syncNow]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const now = state.isConnected !== false && state.isInternetReachable !== false;
      setOnline(now);
      if (now) void syncNow();
    });
    const foreground = AppState.addEventListener("change", (s) => {
      if (s === "active") void syncNow();
    });
    return () => {
      unsubscribe();
      foreground.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [syncNow, refreshCount]);

  const record = useCallback(
    (type: SyncEventType, payload: Record<string, unknown>) => {
      if (!userId) return;
      enqueue(userId, type, payload);
      refreshCount();
      if (online !== false) void syncNow();
    },
    [userId, online, syncNow, refreshCount],
  );

  const value = useMemo(
    () => ({ online, pendingCount, syncing, lastSyncedAt, lastError, record, syncNow }),
    [online, pendingCount, syncing, lastSyncedAt, lastError, record, syncNow],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncState {
  const value = useContext(SyncContext);
  if (!value) throw new Error("useSync needs SyncProvider");
  return value;
}

/** Offline means a network check said so; unknown counts as online. */
export function useOffline(): boolean {
  return useSync().online === false;
}
