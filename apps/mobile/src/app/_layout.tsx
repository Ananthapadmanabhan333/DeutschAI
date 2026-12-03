import "../global.css";

import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
} from "@expo-google-fonts/archivo";
import {
  ArchivoNarrow_600SemiBold,
  ArchivoNarrow_700Bold,
} from "@expo-google-fonts/archivo-narrow";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useMe } from "@/lib/queries";
import { AppThemeProvider, useAppTheme } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }),
  );
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    ArchivoNarrow_600SemiBold,
    ArchivoNarrow_700Bold,
  });
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider>
          <AuthProvider>
            <ToastProvider>{fontsLoaded || fontError ? <RootNavigator /> : null}</ToastProvider>
          </AuthProvider>
        </AppThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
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
 * Three kinds of visitor, three sets of screens: signed out (welcome and auth), signed in
 * without a profile (onboarding), and signed in with a profile (the learner app).
 */
function RootNavigator() {
  const { ready, session, signOut } = useAuth();
  const { scheme, colors } = useAppTheme();
  const theme = useNavigationTheme();
  const me = useMe();
  const signedIn = Boolean(session);
  const hasProfile = Boolean(me.data?.profile);
  const waiting = !ready || (signedIn && me.isPending);

  useEffect(() => {
    if (!waiting) void SplashScreen.hideAsync();
  }, [waiting]);

  if (waiting) return <LoadingView label="Loading DeutschAI" className="flex-1 bg-background" />;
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
    headerTitleStyle: { fontFamily: "Archivo_600SemiBold" },
    headerBackButtonDisplayMode: "minimal" as const,
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !hasProfile}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && hasProfile}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="notifications" options={{ ...header, title: "Notifications" }} />
          <Stack.Screen name="course/[id]" options={{ ...header, title: "Course" }} />
          <Stack.Screen name="lesson/[id]" options={{ ...header, title: "Lesson" }} />
          <Stack.Screen name="edit-profile" options={{ ...header, title: "Goal and level" }} />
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
