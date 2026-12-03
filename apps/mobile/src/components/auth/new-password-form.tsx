import { authErrorMessage, fieldErrors, MIN_PASSWORD, newPasswordSchema } from "@deutschai/domain";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { supabase } from "@/lib/supabase";

import { FormAlert } from "./form-alert";

/** Sets a new password for the signed-in user (after a reset link, or from Profile). */
export function NewPasswordForm({
  onDone,
  submitLabel = "Save new password",
}: {
  onDone: () => void;
  submitLabel?: string;
}) {
  const toast = useToast();
  const [values, setValues] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const invalid = fieldErrors(newPasswordSchema, values);
    setErrors(invalid ?? {});
    if (invalid || !supabase) return;
    setError(null);
    setBusy(true);
    const { error: authError } = await supabase.auth.updateUser({ password: values.password });
    setBusy(false);
    if (authError) return setError(authErrorMessage(authError));
    toast("Password changed");
    onDone();
  }

  return (
    <View className="gap-5">
      {error && <FormAlert message={error} />}
      <TextField
        label="New password"
        password
        hint={`At least ${MIN_PASSWORD} characters.`}
        value={values.password}
        onChangeText={(password) => setValues((v) => ({ ...v, password }))}
        error={errors.password}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Repeat new password"
        password
        value={values.confirm}
        onChangeText={(confirm) => setValues((v) => ({ ...v, confirm }))}
        error={errors.confirm}
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={() => void submit()}
      />
      <Button label={submitLabel} onPress={() => void submit()} loading={busy} />
    </View>
  );
}
