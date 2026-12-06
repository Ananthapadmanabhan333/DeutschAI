import "../global.css";

// Each weight from its own entry point: the packages' root index requires every weight, which
// would put all of them in the app bundle.
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { PlayfairDisplay_600SemiBold } from "@expo-google-fonts/playfair-display/600SemiBold";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";
import NetInfo from "@react-native-community/netinfo";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import {
  DarkTheme,
  DefaultTheme,
  SplashScreen,
  Stack,
  ThemeProvider,
  type Theme,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Linking, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { OfflineBanner } from "@/components/offline-banner";
import { Button } from "@/components/ui/button";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { ToastProvider } from "@/components/ui/toast";
import { useUpdateRequired } from "@/lib/app-version";
import { AuthProvider, useAuth } from "@/lib/auth";
import { startErrorTracking } from "@/lib/error-tracking";
import { SyncProvider } from "@/lib/offline/sync";
import { useNotificationLinks } from "@/lib/push";
import { useMe } from "@/lib/queries";
import { AppThemeProvider, useAppTheme } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();
// Crash reporting starts before anything else can fail, when it's configured (docs/LAUNCH.md).
startErrorTracking();

// Queries pause while the device is offline and resume when it is back (TanStack Query).
if (Platform.OS !== "web") {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
}

/** What is kept on the device so the app opens and reviews work offline (docs/OFFLINE.md). */
const PERSISTED = new Set([
  "me",
  "courses",
  "course",
  "progress",
  "review",
  "lesson",
  "exercise",
  "motivation",
]);
const DAY = 24 * 60 * 60_000;

function persister() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Storage } = require("expo-sqlite/kv-store") as {
    Storage: {
      getItemSync(k: string): string | null;
      setItemSync(k: string, v: string): void;
      removeItemSync(k: string): boolean;
    };
  };
  return createSyncStoragePersister({
    key: "deutschai.query-cache",
    storage: {
      getItem: (k) => Storage.getItemSync(k),
      setItem: (k, v) => Storage.setItemSync(k, v),
      removeItem: (k) => void Storage.removeItemSync(k),
    },
    throttleTime: 2_000,
  });
}

function QueryProvider({ client, children }: { client: QueryClient; children: ReactNode }) {
  const [store] = useState(() => (Platform.OS === "web" ? null : persister()));
  if (!store) return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister: store,
        maxAge: 7 * DAY,
        dehydrateOptions: {
          shouldDehydrateQuery: (q) =>
            q.state.status === "success" && PERSISTED.has(String(q.queryKey[0])),
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000, gcTime: 7 * DAY, networkMode: "offlineFirst" },
        },
      }),
  );
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });
  return (
    // Gestures (the review card's swipe) need one root view for the whole app.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryProvider client={queryClient}>
          <AppThemeProvider>
            <AuthProvider>
              <SyncProvider>
                <ToastProvider>{fontsLoaded || fontError ? <RootNavigator /> : null}</ToastProvider>
              </SyncProvider>
            </AuthProvider>
          </AppThemeProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function useNavigationTheme(): Theme {
  const { scheme, colors } = useAppTheme();
  return useMemo(() => {
    const base = scheme === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.card,
        text: colors.foreground,
        border: colors.border,
        notification: colors.primary,
      },
    };
  }, [scheme, colors]);
}

/**
 * Four kinds of visitor, four sets of screens: signed out (welcome and auth), signed in but
 * not yet invited during the closed beta (the invite code), signed in without a profile
 * (onboarding), and signed in with a profile (the learner app).
 */
function RootNavigator() {
  const { ready, session, signOut } = useAuth();
  const { scheme, colors } = useAppTheme();
  const theme = useNavigationTheme();
  const me = useMe();
  const signedIn = Boolean(session);
  const hasProfile = Boolean(me.data?.profile);
  const needsInvite = me.data?.access === "invite_required";
  const waiting = !ready || (signedIn && me.isPending && me.fetchStatus !== "paused");
  const updateRequired = useUpdateRequired();
  useNotificationLinks();

  useEffect(() => {
    if (!waiting) void SplashScreen.hideAsync();
  }, [waiting]);

  if (waiting) return <LoadingView label="Loading DeutschAI" className="flex-1 bg-background" />;
  if (updateRequired) return <UpdateRequired />;
  if (signedIn && me.isPending) {
    return (
      <View className="flex-1 justify-center gap-4 bg-background px-6">
        <Text variant="heading">You&apos;re offline</Text>
        <Text variant="body">
          Connect to the internet once so DeutschAI can load your account. After that, downloaded
          lessons and reviews work offline.
        </Text>
      </View>
    );
  }
  if (signedIn && me.isError) {
    return (
      <View className="flex-1 justify-center gap-4 bg-background px-6">
        <ErrorView
          title="Your account didn't load"
          error={me.error}
          onRetry={() => void me.refetch()}
          retrying={me.isFetching}
        />
        <Button
          label="Sign out"
          variant="outline"
          onPress={() => void signOut()}
          className="self-start"
        />
      </View>
    );
  }

  const header = {
    headerShown: true,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.foreground,
    headerTitleStyle: { fontFamily: "PlayfairDisplay_600SemiBold" },
    headerBackButtonDisplayMode: "minimal" as const,
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {signedIn && <OfflineBanner />}
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && needsInvite}>
          <Stack.Screen name="invite" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !needsInvite && !hasProfile}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !needsInvite && hasProfile}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="feedback" options={{ ...header, title: "Send feedback" }} />
          <Stack.Screen name="notifications" options={{ ...header, title: "Notifications" }} />
          <Stack.Screen name="course/[id]" options={{ ...header, title: "Course" }} />
          <Stack.Screen name="lesson/[id]" options={{ ...header, title: "Lesson" }} />
          <Stack.Screen name="review" options={{ ...header, title: "" }} />
          <Stack.Screen name="map" options={{ ...header, title: "Learning map" }} />
          <Stack.Screen name="mistakes" options={{ ...header, title: "" }} />
          <Stack.Screen name="grammar/index" options={{ ...header, title: "Grammar" }} />
          <Stack.Screen name="grammar/[id]" options={{ ...header, title: "Grammar" }} />
          <Stack.Screen name="vocabulary" options={{ ...header, title: "Vocabulary" }} />
          <Stack.Screen name="listening" options={{ ...header, title: "Listening" }} />
          <Stack.Screen name="history" options={{ ...header, title: "History" }} />
          <Stack.Screen name="downloads" options={{ ...header, title: "Downloads" }} />
          <Stack.Screen name="progress" options={{ ...header, title: "Progress" }} />
          <Stack.Screen name="practice-session" options={{ ...header, title: "Practice" }} />
          <Stack.Screen name="settings" options={{ ...header, title: "Settings" }} />
          <Stack.Screen name="achievements" options={{ ...header, title: "Milestones" }} />
          <Stack.Screen name="plan" options={{ ...header, title: "Plan" }} />
          <Stack.Screen name="tutor/index" options={{ ...header, title: "AI tutor" }} />
          <Stack.Screen name="tutor/[id]" options={{ ...header, title: "Role play" }} />
          <Stack.Screen name="writing/index" options={{ ...header, title: "Writing" }} />
          <Stack.Screen name="writing/[taskId]" options={{ ...header, title: "Writing" }} />
          <Stack.Screen name="writing/result/[id]" options={{ ...header, title: "Feedback" }} />
          <Stack.Screen name="speaking/index" options={{ ...header, title: "Speaking" }} />
          <Stack.Screen name="speaking/set/[id]" options={{ ...header, title: "Speaking" }} />
          <Stack.Screen name="speaking/task/[id]" options={{ ...header, title: "Speaking" }} />
          <Stack.Screen name="exams/paper/[id]" options={{ ...header, title: "Paper" }} />
          <Stack.Screen name="exams/attempt/[id]" options={{ ...header, title: "Exam" }} />
          <Stack.Screen name="edit-profile" options={{ ...header, title: "Goal and level" }} />
          <Stack.Screen name="delete-account" options={{ ...header, title: "Delete account" }} />
          <Stack.Screen
            name="change-password"
            options={{ ...header, title: "Change password", presentation: "modal" }}
          />
        </Stack.Protected>
        <Stack.Screen name="reset-password" options={{ ...header, title: "New password" }} />
      </Stack>
    </ThemeProvider>
  );
}

/** Shown when the API no longer supports this version of the app (PRD PLT-FR-10). */
function UpdateRequired() {
  const store =
    Platform.OS === "ios"
      ? "https://apps.apple.com/"
      : "https://play.google.com/store/apps/details?id=app.deutschai.mobile";
  return (
    <View className="flex-1 justify-center gap-4 bg-background px-6">
      <Text variant="title">Please update DeutschAI</Text>
      <Text variant="body">
        This version of the app is too old to work with DeutschAI any more. Update it to keep
        learning; your progress is saved on your account.
      </Text>
      <Button label="Update the app" onPress={() => void Linking.openURL(store)} />
    </View>
  );
}
