import {
  authErrorMessage,
  fieldErrors,
  findRoute,
  MIN_PASSWORD,
  signUpSchema,
} from "@deutschai/domain";
import { Link, useLocalSearchParams } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, View, type TextInputInstance } from "react-native";

import { AuthHeader } from "@/components/auth/auth-header";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { EmptyView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { setPendingRoute } from "@/lib/pending-route";
import { supabase } from "@/lib/supabase";

export default function SignUpScreen() {
  const params = useLocalSearchParams<{ route?: string }>();
  const route = findRoute(params.route);
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const password = useRef<TextInputInstance>(null);

  async function submit() {
    const invalid = fieldErrors(signUpSchema, values);
    setErrors(invalid ?? {});
    if (invalid) return;
    if (!supabase)
      return setError("Sign-up isn't set up in this build. Set the EXPO_PUBLIC_SUPABASE_* values.");
    setError(null);
    setBusy(true);
    // Onboarding starts with the route chosen on the welcome screen.
    setPendingRoute(route?.id ?? null);
    const { data, error: authError } = await supabase.auth.signUp({
      email: values.email.trim(),
      password: values.password,
    });
    setBusy(false);
    if (authError) return setError(authErrorMessage(authError));
    if (data.user && data.user.identities?.length === 0)
      return setError(authErrorMessage({ code: "user_already_exists" }));
    if (!data.session) setSentTo(values.email.trim());
  }

  if (sentTo) {
    return (
      <Screen>
        <EmptyView
          icon={MailCheck}
          title="Confirm your email"
          description={`We sent a link to ${sentTo}. Open it, then come back and sign in.`}
          action={
            <Link href="/sign-in" asChild>
              <Pressable accessibilityRole="link" className="min-h-11 justify-center">
                <Text variant="label" className="text-primary">
                  Go to sign in
                </Text>
              </Pressable>
            </Link>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader
        title="Create your account"
        description={
          route
            ? `Your goal: ${route.label}${route.level ? `, ${route.level}` : ""}.`
            : "Free to start. Next, you'll tell us which certificate you need."
        }
      />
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
          hint={`At least ${MIN_PASSWORD} characters.`}
          value={values.password}
          onChangeText={(text) => setValues((v) => ({ ...v, password: text }))}
          error={errors.password}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <Button label="Create account" onPress={() => void submit()} loading={busy} />
      </View>
      <View className="flex-row flex-wrap items-center gap-1 border-t border-border pt-6">
        <Text variant="muted">Already have an account?</Text>
        <Link href="/sign-in" asChild>
          <Pressable accessibilityRole="link" className="min-h-11 justify-center">
            <Text variant="label" className="text-primary">
              Sign in
            </Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}
