"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LockIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { Button } from "@deutschai/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@deutschai/ui/form";
import { PasswordInput } from "@deutschai/ui/password-input";
import { Spinner } from "@deutschai/ui/spinner";

import { FormAlert } from "./form-alert";
import { PasswordStrength } from "./password-strength";
import { fieldIcon, MIN_PASSWORD, resetSchema } from "./schemas";
import { explainAuthError, requireSupabase } from "./use-supabase";

/** Sets a new password for the signed-in user. Used after a reset link and in Settings. */
export function NewPasswordForm({
  onDone,
  submitLabel = "Save new password",
}: {
  onDone?: () => void;
  submitLabel?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit({ password }: z.infer<typeof resetSchema>) {
    setError(null);
    try {
      const { error: authError } = await requireSupabase().auth.updateUser({ password });
      if (authError) return setError(explainAuthError(authError));
      toast.success("Password changed");
      form.reset();
      onDone?.();
    } catch (e) {
      setError(explainAuthError(e));
    }
  }

  const submitting = form.formState.isSubmitting;
  return (
    <Form {...form}>
      {error && <FormAlert>{error}</FormAlert>}
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <div className="group relative">
                <LockIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    placeholder={`At least ${MIN_PASSWORD} characters`}
                    className="h-11 rounded-lg pl-10 transition-colors hover:border-foreground/40"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormDescription className="sr-only">
                At least {MIN_PASSWORD} characters.
              </FormDescription>
              <PasswordStrength password={field.value} />
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirm"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Repeat new password</FormLabel>
              <div className="group relative">
                <LockIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <PasswordInput
                    autoComplete="new-password"
                    placeholder="Enter the same password again"
                    className="h-11 rounded-lg pl-10 transition-colors hover:border-foreground/40"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="h-11 w-full rounded-lg" disabled={submitting}>
          {submitting && <Spinner label="Saving" />}
          {submitLabel}
        </Button>
      </form>
    </Form>
  );
}
