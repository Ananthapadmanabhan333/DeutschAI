import { useState } from "react";
import { Switch, View } from "react-native";

import { Button } from "@/components/ui/button";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { ErrorView, Skeleton, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { type ReminderSettings, useReminderSettings, useSaveReminderSettings } from "@/lib/queries";
import { useAppTheme } from "@/lib/theme";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const FREQUENCIES: { value: ReminderSettings["frequency"]; title: string; description: string }[] =
  [
    { value: "daily", title: "Daily", description: "At most one learning reminder a day" },
    { value: "fewer", title: "Fewer", description: "At most one every three days" },
    { value: "off", title: "Off", description: "No learning reminders" },
  ];

/** When learning reminders may come (PRD GAM-FR-06), for this account on every device. */
export function ReminderSettingsCard() {
  const settings = useReminderSettings();
  if (settings.isPending) return <Skeleton className="h-48" />;
  if (settings.isError)
    return <ErrorView error={settings.error} onRetry={() => void settings.refetch()} />;
  return <Editor initial={settings.data} />;
}

function Editor({ initial }: { initial: ReminderSettings }) {
  const toast = useToast();
  const { colors } = useAppTheme();
  const save = useSaveReminderSettings();
  const [values, setValues] = useState(initial);
  const set = (patch: Partial<ReminderSettings>) => setValues((v) => ({ ...v, ...patch }));
  const off = values.frequency === "off";
  const invalid = [values.remind_at, values.quiet_from, values.quiet_until].some(
    (t) => !HHMM.test(t),
  );
  return (
    <View className="gap-4">
      <ChoiceGroup label="How often">
        {FREQUENCIES.map((f) => (
          <ChoiceItem
            key={f.value}
            title={f.title}
            description={f.description}
            selected={values.frequency === f.value}
            onSelect={() => set({ frequency: f.value })}
          />
        ))}
      </ChoiceGroup>
      {!off && (
        <View className="gap-3">
          <TextField
            label="Remind me from (24-hour, HH:MM)"
            value={values.remind_at}
            onChangeText={(remind_at) => set({ remind_at })}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField
                label="Quiet from"
                value={values.quiet_from}
                onChangeText={(quiet_from) => set({ quiet_from })}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
            <View className="flex-1">
              <TextField
                label="Quiet until"
                value={values.quiet_until}
                onChangeText={(quiet_until) => set({ quiet_until })}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>
          {invalid && (
            <Text variant="body" accessibilityRole="alert" className="text-destructive">
              Write times as HH:MM, for example 19:00.
            </Text>
          )}
        </View>
      )}
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-0.5">
          <Text variant="body" className="font-medium">
            Weekly summary on Mondays
          </Text>
          <Text variant="muted">
            Last week&apos;s practice and next week&apos;s focus, even when daily reminders are off.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Weekly summary on Mondays"
          value={values.weekly_summary ?? true}
          onValueChange={(weekly_summary) => set({ weekly_summary })}
          trackColor={{ true: colors.primary, false: colors.muted }}
        />
      </View>
      <Text variant="muted">
        A reminder comes only when today&apos;s goal isn&apos;t met yet, and never in quiet hours.
        Times are in your profile&apos;s time zone.
      </Text>
      <Button
        label="Save reminder settings"
        loading={save.isPending}
        disabled={invalid}
        onPress={() =>
          save.mutate(values, {
            onSuccess: () => toast("Reminder settings saved"),
            onError: (e) => toast(errorMessage(e), "error"),
          })
        }
      />
    </View>
  );
}
