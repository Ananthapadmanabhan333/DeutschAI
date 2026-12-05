import { useState } from "react";
import { Linking, Platform, View } from "react-native";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView, errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { type DeletionPreview, useDeleteAccount, useDeletionPreview } from "@/lib/account";
import { updateSettings } from "@/lib/app-settings";
import { useAuth } from "@/lib/auth";
import { removeAllChapters } from "@/lib/offline/downloads";
import { clearOutbox } from "@/lib/offline/outbox";

const CONFIRM_WORD = "DELETE";

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function consequences(preview: DeletionPreview): string[] {
  const lines = [
    "Your progress, mistakes, vocabulary, writing, recordings, tutor conversations, exam results and settings are deleted, along with your sign-in.",
  ];
  if (preview.plan_name) {
    const until = preview.access_until ? ` (until ${day(preview.access_until)})` : "";
    const plan = preview.renewal_cancelled
      ? `Your ${preview.plan_name} plan stops renewing, so nothing more is charged.`
      : `Your ${preview.plan_name} plan ends with the account.`;
    lines.push(
      `${plan} Deleting doesn't refund the time left${until}; if you want a refund, ask for it in Plan first.`,
    );
  }
  if (preview.invoices_kept > 0) {
    const which = preview.invoices_kept === 1 ? "Your invoice is" : "Your invoices are";
    lines.push(`${which} kept, without your account, because tax law requires it.`);
  }
  lines.push("Downloaded lessons and anything waiting to upload are removed from this phone.");
  lines.push("This can't be undone. You can sign up again later with a new account.");
  return lines;
}

/** Me → Delete account: what happens, the typed word, then deletion and sign-out. */
export default function DeleteAccountScreen() {
  const toast = useToast();
  const { session, signOut } = useAuth();
  const preview = useDeletionPreview();
  const remove = useDeleteAccount();
  const [typed, setTyped] = useState("");
  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

  async function onDelete() {
    try {
      await remove.mutateAsync();
    } catch {
      void preview.refetch(); // the error shows above the field
      return;
    }
    // The account is gone on the server, with its push devices; clear this phone too.
    if (session && Platform.OS !== "web") {
      removeAllChapters(session.user.id);
      clearOutbox(session.user.id);
    }
    updateSettings({ pushOptIn: false });
    // The sign-in user is already deleted; this clears the session on this phone.
    await signOut("local");
    toast("Your account has been deleted", "success");
  }

  if (preview.isPending) return <LoadingView label="Checking your account" />;
  if (preview.isError)
    return (
      <Screen>
        <ErrorView error={preview.error} onRetry={() => void preview.refetch()} />
      </Screen>
    );
  const data = preview.data;

  if (!data.can_delete) {
    return (
      <Screen>
        {data.blocked_reason === "staff_account" ? (
          <View className="gap-2">
            <Text variant="heading">Staff accounts can&apos;t be deleted here</Text>
            <Text variant="body">Ask an admin to remove your staff roles first.</Text>
          </View>
        ) : (
          <View className="gap-3">
            <Text variant="heading">Cancel your plan in Google Play first</Text>
            <Text variant="body">
              It renews through Google Play, which we can&apos;t stop for you. Cancel it there, then
              come back to delete your account.
            </Text>
            {data.store_manage_url && (
              <Button
                label="Open Google Play subscriptions"
                variant="outline"
                onPress={() => void Linking.openURL(data.store_manage_url!)}
              />
            )}
          </View>
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="heading">Delete your account?</Text>
      <View className="gap-2">
        {consequences(data).map((line) => (
          <Text key={line} variant="body">
            {"• "}
            {line}
          </Text>
        ))}
      </View>
      {remove.error && <FormAlert message={errorMessage(remove.error)} />}
      <TextField
        label={`Type ${CONFIRM_WORD} to confirm`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
      />
      <Button
        label="Delete my account"
        variant="destructive"
        disabled={!confirmed}
        loading={remove.isPending}
        onPress={() => void onDelete()}
      />
    </Screen>
  );
}
