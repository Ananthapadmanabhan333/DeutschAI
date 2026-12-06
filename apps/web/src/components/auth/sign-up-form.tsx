"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LockIcon, MailCheckIcon, MailIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { Input } from "@deutschai/ui/input";
import { EmptyState } from "@deutschai/ui/empty-state";
import { Spinner } from "@deutschai/ui/spinner";
import { authErrorMessage, findRoute } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { GoogleSignIn } from "./google-button";
import { fieldIcon, MIN_PASSWORD, signUpSchema } from "./schemas";
import { requireSupabase } from "./use-supabase";

export function SignUpForm() {
  const router = useRouter();
  // A route chosen on the landing page is carried through to onboarding.
  const route = findRoute(useSearchParams().get("route"))?.id;
  const onboarding = route ? `/onboarding?route=${route}` : "/onboarding";
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof signUpSchema>) {
    setError(null);
    try {
      const { data, error: authError } = await requireSupabase().auth.signUp({
        ...values,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(onboarding)}`,
        },
      });
      if (authError) return setError(authErrorMessage(authError));
      // Supabase returns a user with no identities when the email is already registered.
      if (data.user && data.user.identities?.length === 0) {
        return setError(authErrorMessage({ code: "user_already_exists" }));
      }
      if (data.session) {
        router.replace(onboarding);
        router.refresh();
      } else {
        setSentTo(values.email);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : authErrorMessage({}));
    }
  }

  if (sentTo) {
    return (
      <EmptyState
        icon={MailCheckIcon}
        title="Confirm your email"
        description={`We sent a link to ${sentTo}. Open it on this device to finish creating your account.`}
      />
    );
  }

  const submitting = form.formState.isSubmitting;
  return (
    <Form {...form}>
      <GoogleSignIn next={onboarding} />
      {error && <FormAlert>{error}</FormAlert>}
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <div className="relative">
                <MailIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    className="h-11 pl-10"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <div className="relative">
                <LockIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <PasswordInput autoComplete="new-password" className="h-11 pl-10" {...field} />
                </FormControl>
              </div>
              <FormDescription>At least {MIN_PASSWORD} characters.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="h-11 w-full" disabled={submitting}>
          {submitting && <Spinner label="Creating your account" />}
          Create account
        </Button>
      </form>
    </Form>
  );
}
