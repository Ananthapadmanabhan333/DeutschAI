import { accountLine, formatDate, localDay, meterPercent, meterText } from "@deutschai/domain";
import { Linking, View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, Skeleton } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { type BillingAccount, useBillingAccount } from "@/lib/queries";
import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

/**
 * The learner's plan and usage (PRD SUB-FR-06, 07). Store purchases are managed in Google
 * Play. Buying in the app needs Google Play Billing, which isn't built yet (docs/BILLING.md).
 */
export default function PlanScreen() {
  const account = useBillingAccount();
  const tracked = useRef(false);
  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    track("paywall_viewed", { surface: "plan_page" });
  }, []);
  if (account.isPending)
    return (
      <Screen>
        <Skeleton className="h-64" />
      </Screen>
    );
  if (account.isError)
    return (
      <Screen>
        <ErrorView error={account.error} onRetry={() => void account.refetch()} />
      </Screen>
    );
  const a = account.data;
  return (
    <Screen refreshing={account.isRefetching} onRefresh={() => void account.refetch()}>
      <Card className="gap-2">
        <Text variant="heading" className="text-lg">
          {a.plan.name}
        </Text>
        <Text variant="body">{accountLine(a)}</Text>
        <Manage account={a} />
      </Card>
      <Text variant="heading" className="text-lg">
        Usage
      </Text>
      {!a.enforced && (
        <Text variant="muted">
          Limits are counted but not applied yet, so nothing stops when one runs out.
        </Text>
      )}
      {a.meters
        .filter((m) => m.state !== "unlimited" || m.credits > 0)
        .map((m) => {
          const percent = meterPercent(m);
          return (
            <Card key={m.kind} className="gap-2">
              <View className="flex-row items-baseline justify-between gap-2">
                <Text variant="body" className="flex-1 font-medium">
                  {m.label}
                </Text>
                {m.state === "warning" && <Text variant="caption">80% used</Text>}
                {m.state === "exhausted" && (m.limit ?? 0) > 0 && (
                  <Text variant="caption" className="text-destructive">
                    Used up
                  </Text>
                )}
              </View>
              {percent !== null && (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel={m.label}
                  accessibilityValue={{ min: 0, max: 100, now: percent }}
                  className="h-2 overflow-hidden rounded-full bg-muted"
                >
                  <View
                    className={m.state === "exhausted" ? "h-2 bg-destructive" : "h-2 bg-primary"}
                    style={{ width: `${percent}%` }}
                  />
                </View>
              )}
              <Text variant="muted">
                {meterText(m)}
                {m.resets_at ? ` · resets ${formatDate(localDay(m.resets_at))}` : ""}
              </Text>
            </Card>
          );
        })}
    </Screen>
  );
}

function Manage({ account }: { account: BillingAccount }) {
  if (account.managed_in === "store" && account.store_manage_url) {
    const url = account.store_manage_url;
    return (
      <Button
        variant="outline"
        label="Manage in Google Play"
        onPress={() => void Linking.openURL(url)}
      />
    );
  }
  if (account.managed_in === "web")
    return (
      <Text variant="muted">
        Bought on the DeutschAI website: change or cancel it on the Plan page there.
      </Text>
    );
  if (account.source === "free")
    return <Text variant="muted">Plans can&apos;t be bought in the app yet.</Text>;
  return null;
}
