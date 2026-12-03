import { authErrorMessage, fieldErrors, signInSchema } from "@deutschai/domain";
import { Link } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, View, type TextInputInstance } from "react-native";

import { AuthHeader } from "@/components/auth/auth-header";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { supabase } from "@/lib/supabase";

export default function SignInScreen() {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const password = useRef<TextInputInstance>(null);

  async function submit() {
    const invalid = fieldErrors(signInSchema, values);
    setErrors(invalid ?? {});
    if (invalid) return;
    if (!supabase)
      return setError("Sign-in isn't set up in this build. Set the EXPO_PUBLIC_SUPABASE_* values.");
    setError(null);
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: values.email.trim(),
      password: values.password,
    });
    setBusy(false);
    // On success the session changes and the navigator opens the right screen.
    if (authError) setError(authErrorMessage(authError));
  }

  return (
    <Screen>
      <AuthHeader title="Sign in" description="Pick up where you left off." />
      {error && <FormAlert message={error} />}
      <View className="gap-5">
        <TextField
          label="Email"
          value={values.email}
          onChangeText={(email) => setValues((v) => ({ ...v, email }))}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => password.current?.focus()}
        />
        <TextField
          ref={password}
          label="Password"
          password
          value={values.password}
          onChangeText={(text) => setValues((v) => ({ ...v, password: text }))}
          error={errors.password}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <Link href="/forgot-password" asChild>
          <Pressable accessibilityRole="link" className="min-h-11 justify-center self-start">
            <Text variant="label" className="text-primary">
              Forgot password?
            </Text>
          </Pressable>
        </Link>
        <Button label="Sign in" onPress={() => void submit()} loading={busy} />
      </View>
      <View className="flex-row flex-wrap items-center gap-1 border-t border-border pt-6">
        <Text variant="muted">New to DeutschAI?</Text>
        <Link href="/sign-up" asChild>
          <Pressable accessibilityRole="link" className="min-h-11 justify-center">
            <Text variant="label" className="text-primary">
              Create an account
            </Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}
