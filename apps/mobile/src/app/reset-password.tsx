import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { AuthHeader } from "@/components/auth/auth-header";
import { NewPasswordForm } from "@/components/auth/new-password-form";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

/** Opened from the password-reset email (deutschai://reset-password?code=…). */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [state, setState] = useState<"exchanging" | "ready" | "failed">(
    code ? "exchanging" : session ? "ready" : "failed",
  );

  useEffect(() => {
    if (!code || !supabase) return;
    void supabase.auth
      .exchangeCodeForSession(code)
      .then(({ error }) => setState(error ? "failed" : "ready"));
  }, [code]);

  return (
    <Screen>
      <AuthHeader
        title="Choose a new password"
        description="You'll use it the next time you sign in."
      />
      {state === "exchanging" && <LoadingView label="Checking your link" />}
      {state === "failed" && (
        <>
          <ErrorView
            title="This link doesn't work"
            error={new Error("It has expired or was already used. Request a new one.")}
          />
          <Button
            label="Request a new link"
            variant="outline"
            onPress={() => router.replace("/forgot-password")}
          />
        </>
      )}
      {state === "ready" && <NewPasswordForm onDone={() => router.replace("/")} />}
    </Screen>
  );
}
