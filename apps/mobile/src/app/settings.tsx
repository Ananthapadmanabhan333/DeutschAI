import * as Notifications from "expo-notifications";
import { useState } from "react";
import { Platform, Switch, View } from "react-native";

import { ReminderSettingsCard } from "@/components/motivation/reminder-settings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { APP_VERSION } from "@/lib/app-version";
import { updateSettings, useAppSettings } from "@/lib/app-settings";
import { disablePush, enablePush } from "@/lib/push";
import { useAppTheme } from "@/lib/theme";
import { ConsentSetting } from "@/components/analytics/consent";

function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-medium">
          {label}
        </Text>
        <Text variant="muted">{description}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.muted }}
      />
    </View>
  );
}

/** Notifications, data saver and vibration on this device (PRD PLT-FR-06, PLT-FR-07). */
export default function SettingsScreen() {
  const settings = useAppSettings();
  const [pushNote, setPushNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Card className="gap-4">
        <Toggle
          label="Notifications on this phone"
          description="Your learning reminders and exam countdown as notifications. Tapping one opens the right page."
          value={settings.pushOptIn}
          onChange={async (on) => {
            setBusy(true);
            setPushNote(null);
            if (!on) {
              await disablePush();
              setBusy(false);
              return;
            }
            const result = await enablePush().catch(() => ({
              status: "unavailable" as const,
              detail: "Reminders couldn't be turned on. Try again later.",
            }));
            setPushNote(
              result.status === "registered"
                ? result.delivery === "off"
                  ? "This phone is registered. Delivery starts once DeutschAI switches push on; until then reminders appear under Notifications."
                  : "Reminders are on."
                : result.status === "denied"
                  ? "Notifications are turned off for DeutschAI in your phone's settings."
                  : result.detail,
            );
            setBusy(false);
          }}
        />
        {busy && <Text variant="muted">Checking…</Text>}
        {pushNote && (
          <Text variant="muted" accessibilityLiveRegion="polite">
            {pushNote}
          </Text>
        )}
        {__DEV__ && Platform.OS !== "web" && (
          <Button
            label="Send a test reminder (development)"
            variant="ghost"
            size="sm"
            className="self-start"
            onPress={() =>
              void Notifications.scheduleNotificationAsync({
                content: {
                  title: "3 words to review",
                  body: "A few minutes of review now keeps them in your memory.",
                  data: { url: "/review" },
                },
                trigger: null,
              })
            }
          />
        )}
      </Card>
      <Card className="gap-4">
        <Text variant="subheading">When to remind me</Text>
        <Card className="gap-3">
          <Text variant="subheading">Help improve DeutschAI</Text>
          <ConsentSetting />
        </Card>
        <ReminderSettingsCard />
      </Card>
      <Card className="gap-4">
        <Toggle
          label="Data saver"
          description="Downloads wait for Wi-Fi, and nothing plays by itself."
          value={settings.dataSaver}
          onChange={(on) => updateSettings({ dataSaver: on })}
        />
      </Card>
      <Card className="gap-4">
        <Text variant="subheading">Motion and feel</Text>
        {Platform.OS !== "web" && (
          <Toggle
            label="Vibration"
            description="A short tap when you check an answer, grade a card or reach a new level. Never on its own."
            value={settings.haptics}
            onChange={(on) => updateSettings({ haptics: on })}
          />
        )}
        <Text variant="muted">
          Animations follow your phone&apos;s Reduce Motion setting: with it on, cards and the map
          change at once instead of moving.
        </Text>
      </Card>
      <Text variant="caption">DeutschAI {APP_VERSION}</Text>
    </Screen>
  );
}
