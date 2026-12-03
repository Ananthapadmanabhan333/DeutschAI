"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheckIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@deutschai/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@deutschai/ui/form";
import { Input } from "@deutschai/ui/input";
import { EmptyState } from "@deutschai/ui/empty-state";
import { Spinner } from "@deutschai/ui/spinner";
import { authErrorMessage } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { forgotSchema } from "./schemas";
import { requireSupabase } from "./use-supabase";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit({ email }: z.infer<typeof forgotSchema>) {
    setError(null);
    try {
      const { error: authError } = await requireSupabase().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (authError) return setError(authErrorMessage(authError));
      setSentTo(email);
    } catch (e) {
      setError(e instanceof Error ? e.message : authErrorMessage({}));
    }
  }

  if (sentTo) {
    return (
      <EmptyState
        icon={MailCheckIcon}
        title="Check your email"
        description={`If ${sentTo} has an account, a link to choose a new password is on its way. The link works once, on this device.`}
      />
    );
  }

  const submitting = form.formState.isSubmitting;
  return (
    <Form {...form}>
      {error && <FormAlert>{error}</FormAlert>}
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" inputMode="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting && <Spinner label="Sending" />}
          Send reset link
        </Button>
      </form>
    </Form>
  );
}
