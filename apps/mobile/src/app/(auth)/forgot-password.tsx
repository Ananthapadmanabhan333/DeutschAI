import { authErrorMessage, fieldErrors, forgotPasswordSchema } from "@deutschai/domain";
import * as Linking from "expo-linking";
import { MailCheck } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { AuthHeader } from "@/components/auth/auth-header";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { EmptyView } from "@/components/ui/states";
import { TextField } from "@/components/ui/text-field";
import { supabase } from "@/lib/supabase";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const invalid = fieldErrors(forgotPasswordSchema, { email });
    setFieldError(invalid?.email);
    if (invalid) return;
    if (!supabase) return setError("Password reset isn't set up in this build.");
    setError(null);
    setBusy(true);
    // The email link opens the app's reset-password screen with a one-time code.
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL("/reset-password"),
    });
    setBusy(false);
    if (authError) return setError(authErrorMessage(authError));
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <Screen>
        <EmptyView
          icon={MailCheck}
          title="Check your email"
          description={`If ${sentTo} has an account, a link to choose a new password is on its way. Open it on this phone.`}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader
        title="Reset your password"
        description="Enter the email you signed up with. We'll send you a link to choose a new password."
      />
      {error && <FormAlert message={error} />}
      <View className="gap-5">
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={fieldError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={() => void submit()}
        />
        <Button label="Send reset link" onPress={() => void submit()} loading={busy} />
      </View>
    </Screen>
  );
}
