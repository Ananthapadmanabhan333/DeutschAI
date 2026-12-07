"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, LockIcon, MailIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@deutschai/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@deutschai/ui/form";
import { Input } from "@deutschai/ui/input";
import { PasswordInput } from "@deutschai/ui/password-input";
import { Spinner } from "@deutschai/ui/spinner";
import { safeNextPath } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { GoogleSignIn } from "./google-button";
import { fieldIcon, signInSchema } from "./schemas";
import { explainAuthError, requireSupabase } from "./use-supabase";

const LINK_ERRORS: Record<string, string> = {
  link_invalid: "That link has expired or was already used. Sign in, or request a new link.",
};

export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [error, setError] = useState<string | null>(LINK_ERRORS[params.get("error") ?? ""] ?? null);
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof signInSchema>) {
    setError(null);
    try {
      const { error: authError } = await requireSupabase().auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (authError) return setError(explainAuthError(authError));
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError(explainAuthError(e));
    }
  }

  const submitting = form.formState.isSubmitting;
  return (
    <Form {...form}>
      <GoogleSignIn next={next} />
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
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-baseline justify-between gap-2">
                <FormLabel>Password</FormLabel>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="group relative">
                <LockIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <PasswordInput
                    autoComplete="current-password"
                    placeholder="Enter your password"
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
          {submitting && <Spinner label="Signing in" />}
          Sign in
          {!submitting && (
            <ArrowRightIcon
              className="size-4 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              aria-hidden
            />
          )}
        </Button>
        <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span>Stay signed in on this device. Sign out everywhere in Settings.</span>
        </p>
      </form>
    </Form>
  );
}
