"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LockIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { PasswordInput } from "@deutschai/ui/password-input";
import { Button } from "@deutschai/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@deutschai/ui/form";
import { Input } from "@deutschai/ui/input";
import { Spinner } from "@deutschai/ui/spinner";
import { authErrorMessage, safeNextPath } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { GoogleSignIn } from "./google-button";
import { fieldIcon, signInSchema } from "./schemas";
import { requireSupabase } from "./use-supabase";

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
      const { error: authError } = await requireSupabase().auth.signInWithPassword(values);
      if (authError) return setError(authErrorMessage(authError));
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : authErrorMessage({}));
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
              <div className="flex items-baseline justify-between">
                <FormLabel>Password</FormLabel>
                <Link
                  href="/forgot-password"
                  className="text-sm text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <LockIcon className={fieldIcon} aria-hidden />
                <FormControl>
                  <PasswordInput
                    autoComplete="current-password"
                    className="h-11 pl-10"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="lg" className="h-11 w-full" disabled={submitting}>
          {submitting && <Spinner label="Signing in" />}
          Sign in
        </Button>
      </form>
    </Form>
  );
}
