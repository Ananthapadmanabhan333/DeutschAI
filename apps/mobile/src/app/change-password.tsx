import { useRouter } from "expo-router";

import { NewPasswordForm } from "@/components/auth/new-password-form";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";

export default function ChangePasswordScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Text variant="muted" className="text-base">
        Choose a new password. You&apos;ll use it the next time you sign in.
      </Text>
      <NewPasswordForm submitLabel="Change password" onDone={() => router.back()} />
    </Screen>
  );
}
