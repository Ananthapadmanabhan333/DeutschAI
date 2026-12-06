// NativeWind reads tailwind.config.js through Metro, which Jest does not use, so manual
// colour-scheme switching is stubbed here. The tests cover behaviour, not theming.
jest.mock("nativewind", () => ({
  ...jest.requireActual("nativewind"),
  useColorScheme: () => ({
    colorScheme: "light",
    setColorScheme: jest.fn(),
    toggleColorScheme: jest.fn(),
  }),
}));

// Native modules added in phase 14. SQLite is backed by Node's own SQLite, so the offline
// store and outbox run real SQL in tests.
interface MockStatement {
  run: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => object[];
  get: (...params: unknown[]) => object | undefined;
}
interface MockNodeSqlite {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => MockStatement;
  };
}
jest.mock("expo-sqlite", () => {
  const { DatabaseSync } = jest.requireActual<MockNodeSqlite>("node:sqlite");
  return {
    openDatabaseSync: () => {
      const d = new DatabaseSync(":memory:");
      return {
        execSync: (sql: string) => d.exec(sql.replace(/PRAGMA journal_mode = WAL;/, "")),
        runSync: (sql: string, ...params: never[]) => d.prepare(sql).run(...params),
        getAllSync: (sql: string, ...params: never[]) =>
          d
            .prepare(sql)
            .all(...params)
            .map((r) => ({ ...r })),
        getFirstSync: (sql: string, ...params: never[]) => {
          const row = d.prepare(sql).get(...params);
          return row ? { ...row } : null;
        },
      };
    },
  };
});

jest.mock("expo-audio", () => {
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    replace: jest.fn(),
    remove: jest.fn(),
    setPlaybackRate: jest.fn(),
  };
  const recorder = {
    prepareToRecordAsync: jest.fn(() => Promise.resolve()),
    record: jest.fn(),
    stop: jest.fn(() => Promise.resolve()),
    uri: "file:///recording.m4a",
  };
  return {
    setAudioModeAsync: jest.fn(() => Promise.resolve()),
    useAudioPlayer: () => player,
    useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: true }),
    useAudioRecorder: () => recorder,
    useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
    RecordingPresets: { HIGH_QUALITY: {} },
    getRecordingPermissionsAsync: jest.fn(() =>
      Promise.resolve({ granted: true, canAskAgain: true, status: "granted" }),
    ),
    requestRecordingPermissionsAsync: jest.fn(() =>
      Promise.resolve({ granted: true, canAskAgain: true, status: "granted" }),
    ),
  };
});

jest.mock("expo-file-system", () => {
  // Files "exist" once downloaded, so the offline store's file checks behave as on a phone.
  const files = new Set<string>();
  class Entry {
    uri: string;
    size = 1000;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === "string" ? p : p.uri)).join("/");
    }
    get exists() {
      return files.has(this.uri) || !this.uri.endsWith(".audio");
    }
    create() {}
    delete() {
      files.delete(this.uri);
    }
  }
  class File extends Entry {
    static downloadFileAsync = jest.fn((_url: string, to: Entry) => {
      files.add(to.uri);
      return Promise.resolve(to);
    });
  }
  return { File, Directory: Entry, Paths: { document: { uri: "file:///documents" } } };
});

jest.mock("@react-native-community/netinfo", () =>
  jest.requireActual("@react-native-community/netinfo/jest/netinfo-mock.js"),
);

jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getDevicePushTokenAsync: jest.fn(() => Promise.reject(new Error("no Firebase in tests"))),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve("id")),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock("expo-device", () => ({ isDevice: false }));

// Animation stage 9: haptics are a native module; tests check when they are asked for.
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

// Reanimated and worklets start a native runtime on import, which Jest doesn't have. These
// stand-ins run every animation to its end at once (as Reduce Motion does on a phone), so the
// screens' logic is tested and the motion itself is checked on a device.
// `__motion.reduce` sets what `useReducedMotion` returns.
jest.mock("react-native-reanimated", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const motion = { reduce: false };
  function createAnimatedComponent(Component: React.ComponentType<Record<string, unknown>>) {
    return function Animated({
      entering: _entering,
      exiting: _exiting,
      layout: _layout,
      animatedProps,
      ...props
    }: Record<string, unknown>) {
      return React.createElement(Component, { ...props, ...(animatedProps as object) });
    };
  }
  const done = (value: unknown, _config?: unknown, callback?: (finished: boolean) => void) => {
    callback?.(true);
    return value;
  };
  return {
    __esModule: true,
    __motion: motion,
    default: { View: createAnimatedComponent(View), createAnimatedComponent },
    createAnimatedComponent,
    useSharedValue: (initial: unknown) =>
      React.useRef(
        (() => {
          const shared = {
            value: initial,
            get: () => shared.value,
            set: (next: unknown) => {
              shared.value = next;
            },
          };
          return shared;
        })(),
      ).current,
    useAnimatedStyle: (style: () => object) => style(),
    useAnimatedProps: (props: () => object) => props(),
    useReducedMotion: () => motion.reduce,
    withTiming: done,
    withSpring: done,
    withDelay: (_delay: number, value: unknown) => value,
    FadeInUp: (() => {
      const builder: Record<string, () => unknown> = {};
      for (const name of ["duration", "delay", "easing", "withInitialValues", "reduceMotion"]) {
        builder[name] = () => builder;
      }
      return builder;
    })(),
    ReduceMotion: { System: "system", Always: "always", Never: "never" },
    Easing: { bezier: (...points: number[]) => ({ points }) },
  };
});
jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));
// The pan gesture's config is kept in `__lastPan`, so a test can release a swipe.
jest.mock("react-native-gesture-handler", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const gestures: { lastPan: Record<string, unknown> | null } = { lastPan: null };
  return {
    __gestures: gestures,
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    usePanGesture: (config: Record<string, unknown>) => {
      gestures.lastPan = config;
      return { config };
    },
  };
});
