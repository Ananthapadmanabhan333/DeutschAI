import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

/**
 * Device settings that aren't part of the learner's profile (PRD PLT-FR-07): data saver,
 * push opt-in and haptics (animation stage 9). Stored on the device only.
 */
export interface AppSettings {
  /** No autoplay; downloads wait for Wi-Fi. */
  dataSaver: boolean;
  /** The learner asked for push notifications on this device. */
  pushOptIn: boolean;
  /** A short vibration when the learner answers, grades a card or reaches a new level. */
  haptics: boolean;
}

const KEY = "deutschai.app-settings";
const DEFAULTS: AppSettings = { dataSaver: false, pushOptIn: false, haptics: true };

interface KeyValue {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
}

function storage(): KeyValue | null {
  if (Platform.OS === "web") {
    const ls = globalThis.localStorage;
    return ls
      ? { getItemSync: (k) => ls.getItem(k), setItemSync: (k, v) => ls.setItem(k, v) }
      : null;
  }
  // Loaded lazily so tests and the web build don't need the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require("expo-sqlite/kv-store") as { Storage: KeyValue }).Storage;
}

let current: AppSettings | null = null;
const listeners = new Set<() => void>();

export function readSettings(): AppSettings {
  if (current) return current;
  try {
    const raw = storage()?.getItemSync(KEY);
    current = { ...DEFAULTS, ...(raw ? (JSON.parse(raw) as Partial<AppSettings>) : {}) };
  } catch {
    current = { ...DEFAULTS };
  }
  return current;
}

export function updateSettings(change: Partial<AppSettings>) {
  current = { ...readSettings(), ...change };
  try {
    storage()?.setItemSync(KEY, JSON.stringify(current));
  } catch {
    // Unsaved settings still apply until the app restarts.
  }
  for (const listener of listeners) listener();
}

export function useAppSettings(): AppSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readSettings,
    readSettings,
  );
}
