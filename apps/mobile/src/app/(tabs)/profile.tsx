import { examLabel, explanationLanguages, findRoute } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Platform, View } from "react-native";

import { Button } from "@/components/ui/button";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { ConfirmDialog } from "@/components/ui/dialog";
import { List, ListRow } from "@/components/ui/list";
import { removeAllChapters } from "@/lib/offline/downloads";
import { disablePush } from "@/lib/push";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import { useMe } from "@/lib/queries";
import { useAppTheme } from "@/lib/theme";

const LEGAL_PAGES = [
  { path: "/privacy", title: "Privacy policy" },
  { path: "/terms", title: "Terms of use" },
  { path: "/refunds", title: "Cancellation and refunds" },
  { path: "/ai", title: "How DeutschAI uses AI" },
];

export default function ProfileScreen() {
  const router = useRouter();
  const toast = useToast();
  const { session, signOut } = useAuth();
  const { preference, setPreference } = useAppTheme();
  const profile = useMe().data?.profile;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<"local" | "global" | null>(null);
  if (!profile) return null;

  async function leave(scope: "local" | "global") {
    setBusy(scope);
    // Downloads (with their answer keys) stay with the account; queued answers stay too and
    // upload when this learner signs in again.
    // The push token goes too, so a shared phone doesn't get this learner's reminders.
    if (session && Platform.OS !== "web") {
      removeAllChapters(session.user.id);
      await disablePush();
    }
    const { error } = await signOut(scope);
    setBusy(null);
    if (error) toast(error, "error");
  }

  const language = explanationLanguages.find((l) => l.id === profile.explanation_language);
  return (
    <Screen edgeTop>
      <View className="gap-1">
        <Text variant="title">{profile.display_name || "Profile"}</Text>
        <Text variant="muted">{session?.user.email}</Text>
      </View>

      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Goal and level
        </Text>
        <List>
          <ListRow first title="Route" trailing={findRoute(profile.route)?.label ?? "Not set"} />
          <ListRow
            title="Level"
            trailing={`${profile.current_level ?? "New"} to ${profile.target_level ?? "?"}`}
          />
          <ListRow title="Exam" trailing={examLabel(profile.target_exam) ?? "Not decided"} />
          <ListRow title="Explanations" trailing={language?.label ?? "English"} />
          <ListRow title="Daily practice" trailing={`${profile.daily_goal_minutes} min`} />
        </List>
        <Button
          label="Edit goal and level"
          variant="outline"
          onPress={() => router.push("/edit-profile")}
        />
      </View>

      <List>
        <ListRow
          first
          title="Progress"
          description="What DeutschAI knows about your learning"
          onPress={() => router.push("/progress")}
        />
        <ListRow
          title="History"
          description="Your last 30 days"
          onPress={() => router.push("/history")}
        />
        <ListRow
          title="Downloads"
          description="Chapters on this phone, and offline answers"
          onPress={() => router.push("/downloads")}
        />
        <ListRow
          title="Plan"
          description="Your plan and what you've used"
          onPress={() => router.push("/plan")}
        />
        <ListRow
          title="Reminders, data saver and vibration"
          onPress={() => router.push("/settings")}
        />
        <ListRow
          title="Send feedback"
          description="Tell the team what's broken or missing"
          onPress={() => router.push("/feedback")}
        />
      </List>

      {config.webUrl && (
        <List>
          {LEGAL_PAGES.map((page, i) => (
            <ListRow
              key={page.path}
              first={i === 0}
              title={page.title}
              accessibilityHint="Opens in your browser"
              onPress={() => void Linking.openURL(`${config.webUrl}${page.path}`)}
            />
          ))}
        </List>
      )}

      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Appearance
        </Text>
        <ChoiceGroup label="Appearance">
          <ChoiceItem
            title="Light"
            selected={preference === "light"}
            onSelect={() => setPreference("light")}
          />
          <ChoiceItem
            title="Dark"
            selected={preference === "dark"}
            onSelect={() => setPreference("dark")}
          />
          <ChoiceItem
            title="Match device"
            selected={preference === "system"}
            onSelect={() => setPreference("system")}
          />
        </ChoiceGroup>
      </View>

      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Account
        </Text>
        <Button
          label="Change password"
          variant="outline"
          onPress={() => router.push("/change-password")}
        />
        <Button
          label="Sign out"
          variant="outline"
          onPress={() => void leave("local")}
          loading={busy === "local"}
        />
        <Button
          label="Sign out of all devices"
          variant="ghost"
          onPress={() => setConfirmOpen(true)}
        />
        <Button
          label="Delete account"
          variant="ghost"
          onPress={() => router.push("/delete-account")}
        />
      </View>

      <ConfirmDialog
        open={confirmOpen}
        title="Sign out of all devices?"
        description="You'll be signed out here and on every phone and browser where you use DeutschAI. Your progress is kept."
        confirmLabel="Sign out everywhere"
        destructive
        loading={busy === "global"}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void leave("global")}
      />
    </Screen>
  );
}
