"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { PasswordInput } from "@deutschai/ui/password-input";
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
import { Spinner } from "@deutschai/ui/spinner";
import { authErrorMessage } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { MIN_PASSWORD, resetSchema } from "./schemas";
import { requireSupabase } from "./use-supabase";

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
      if (authError) return setError(authErrorMessage(authError));
      toast.success("Password changed");
      form.reset();
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : authErrorMessage({}));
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
              <FormControl>
                <PasswordInput autoComplete="new-password" {...field} />
              </FormControl>
              <FormDescription>At least {MIN_PASSWORD} characters.</FormDescription>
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
              <FormControl>
                <PasswordInput autoComplete="new-password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner label="Saving" />}
          {submitLabel}
        </Button>
      </form>
    </Form>
  );
}
