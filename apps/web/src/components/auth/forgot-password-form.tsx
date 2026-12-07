"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, MailCheckIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@deutschai/ui/form";
import { Input } from "@deutschai/ui/input";
import { Spinner } from "@deutschai/ui/spinner";

import { FormAlert } from "./form-alert";
import { fieldIcon, forgotSchema } from "./schemas";
import { explainAuthError, requireSupabase } from "./use-supabase";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit({ email }: z.infer<typeof forgotSchema>) {
    setError(null);
    const trimmedEmail = email.trim();
    try {
      const { error: authError } = await requireSupabase().auth.resetPasswordForEmail(
        trimmedEmail,
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        },
      );
      if (authError) return setError(explainAuthError(authError));
      setSentTo(trimmedEmail);
    } catch (e) {
      setError(explainAuthError(e));
    }
  }

  if (sentTo) {
    return (
      <EmptyState
        icon={MailCheckIcon}
        title="Check your email"
        description={`If ${sentTo} has an account, a link to choose a new password is on its way. The link works once, on this device.`}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
            >
              Try another email
            </Button>
            <Button asChild size="sm">
              <Link href="/sign-in">Back to sign in</Link>
            </Button>
          </div>
        }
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
              <div className="group relative">
                <MailIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="name@example.com"
                    className="h-11 rounded-lg pl-10 transition-colors hover:border-foreground/40"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          size="lg"
          className="group h-11 w-full rounded-lg text-[0.9375rem] font-medium"
          disabled={submitting}
        >
          {submitting && <Spinner label="Sending" />}
          Send reset link
          {!submitting && (
            <ArrowRightIcon
              className="size-4 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              aria-hidden
            />
          )}
        </Button>
      </form>
    </Form>
  );
}
