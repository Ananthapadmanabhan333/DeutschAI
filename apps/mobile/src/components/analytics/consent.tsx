import { useEffect } from "react";
import { Switch, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { setAnalyticsConsent } from "@/lib/analytics";
import { useAnalyticsConsent, useSetAnalyticsConsent } from "@/lib/queries";
import { useAppTheme } from "@/lib/theme";

const COLLECTED =
  "Which parts of the app you open, the setup steps you see, when you look at your plan, and notifications you open. Stored under a random ID, never what you write or say, no advertising tools. Turning it off deletes what was collected.";

/** Applies the learner's saved choice to the event client (mounted in the signed-in tabs). */
export function AnalyticsConsentSync() {
  const consent = useAnalyticsConsent();
  const decided = consent.data ? consent.data.granted : undefined;
  useEffect(() => {
    if (decided !== undefined) setAnalyticsConsent(decided ?? null);
  }, [decided]);
  return null;
}

/** Asked once on Home until the learner answers (PRD X-NFR-19). */
export function ConsentPrompt() {
  const toast = useToast();
  const consent = useAnalyticsConsent();
  const set = useSetAnalyticsConsent();
  if (consent.isPending || consent.data?.granted !== null) return null;
  const answer = (granted: boolean) =>
    set.mutate(granted, {
      onSuccess: () => toast(granted ? "Thank you" : "Understood. Change it in Settings."),
      onError: (e) => toast(errorMessage(e), "error"),
    });
  return (
    <Card className="gap-3 border-dashed">
      <Text variant="subheading">Help improve DeutschAI?</Text>
      <Text variant="muted">{COLLECTED}</Text>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button label="Share usage" size="sm" onPress={() => answer(true)} />
        </View>
        <View className="flex-1">
          <Button label="No thanks" size="sm" variant="outline" onPress={() => answer(false)} />
        </View>
      </View>
    </Card>
  );
}

/** The same choice in Settings. */
export function ConsentSetting() {
  const toast = useToast();
  const { colors } = useAppTheme();
  const consent = useAnalyticsConsent();
  const set = useSetAnalyticsConsent();
  const granted = consent.data?.granted === true;
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-0.5">
          <Text variant="body" className="font-medium">
            Share how I use the app
          </Text>
          <Text variant="muted">{COLLECTED}</Text>
        </View>
        <Switch
          accessibilityLabel="Share how I use the app"
          value={granted}
          disabled={consent.isPending || set.isPending}
          onValueChange={(on) =>
            set.mutate(on, {
              onSuccess: (saved) =>
                toast(saved.granted ? "Sharing usage" : "Stopped; what was collected is deleted"),
              onError: (e) => toast(errorMessage(e), "error"),
            })
          }
          trackColor={{ true: colors.primary, false: colors.muted }}
        />
      </View>
    </View>
  );
}
