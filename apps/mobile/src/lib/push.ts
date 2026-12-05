import { unwrap } from "@deutschai/api-client";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { api } from "./api";
import { appRoute } from "./app-route";
import { updateSettings } from "./app-settings";

/**
 * Push notifications (PRD PLT-FR-06, docs/OFFLINE.md): opt-in, device registration and deep
 * links. Delivery needs FCM (Android) and APNs (iOS) credentials, which this build doesn't
 * have yet; without them the device can't get a push token, and the learner is told.
 */
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export type PushResult =
  | { status: "registered"; delivery: "off" | "log" }
  | { status: "denied" }
  | { status: "unavailable"; detail: string };

/** Only app paths are followed from a notification ("/review", "/exams"). */
/** A notification's link as a screen of this app (or null). */
export function safePath(url: unknown): string | null {
  return appRoute(url);
}

export async function enablePush(): Promise<PushResult> {
  if (Platform.OS === "web") return { status: "unavailable", detail: "Not on the web app." };
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "Reminders",
      importance: AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    updateSettings({ pushOptIn: false });
    return { status: "denied" };
  }
  updateSettings({ pushOptIn: true });
  let token: string;
  try {
    token = (await Notifications.getDevicePushTokenAsync()).data as string;
  } catch {
    return {
      status: "unavailable",
      detail: Device.isDevice
        ? "Push delivery isn't set up in this version of the app yet. Reminders still appear under Notifications."
        : "Push delivery isn't set up in this version of the app yet (and emulators may not receive pushes). Reminders still appear under Notifications.",
    };
  }
  if (!api) return { status: "unavailable", detail: "The app isn't connected to DeutschAI." };
  const out = await unwrap(
    api.PUT("/v1/me/push-devices", {
      body: {
        token,
        platform: Platform.OS === "ios" ? "ios" : "android",
        app_version: Constants.expoConfig?.version ?? null,
      },
    }),
  );
  return { status: "registered", delivery: out.delivery };
}

export async function disablePush(): Promise<void> {
  updateSettings({ pushOptIn: false });
  if (Platform.OS === "web" || !api) return;
  try {
    const token = (await Notifications.getDevicePushTokenAsync()).data as string;
    await unwrap(api.POST("/v1/me/push-devices/remove", { body: { token } }));
  } catch {
    // No token: nothing was registered.
  }
}

/** Opens the screen a tapped notification links to, including one that started the app. */
export function useNotificationLinks() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const path = safePath(response?.notification.request.content.data?.url);
      if (path) router.push(path as never);
    };
    void Notifications.getLastNotificationResponseAsync().then(open);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
