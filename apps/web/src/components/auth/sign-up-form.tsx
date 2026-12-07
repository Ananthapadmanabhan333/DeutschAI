"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, CompassIcon, LockIcon, MailCheckIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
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
import { PasswordInput } from "@deutschai/ui/password-input";
import { Spinner } from "@deutschai/ui/spinner";
import { authErrorMessage, findRoute } from "@deutschai/domain";

import { FormAlert } from "./form-alert";
import { GoogleSignIn } from "./google-button";
import { PasswordStrength } from "./password-strength";
import { fieldIcon, MIN_PASSWORD, signUpSchema } from "./schemas";
import { explainAuthError, requireSupabase } from "./use-supabase";

export function SignUpForm() {
  const router = useRouter();
  // A route chosen on the landing page is carried through to onboarding.
  const selectedRoute = findRoute(useSearchParams().get("route"));
  const onboarding = selectedRoute ? `/onboarding?route=${selectedRoute.id}` : "/onboarding";
  const [error, setError] = useState<string | null>(null);
  const [existingAccount, setExistingAccount] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof signUpSchema>) {
    setError(null);
    setExistingAccount(false);
    const trimmedEmail = values.email.trim();
    try {
      const { data, error: authError } = await requireSupabase().auth.signUp({
        email: trimmedEmail,
        password: values.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(onboarding)}`,
        },
      });
      if (authError) {
        const isExisting =
          authError.code === "user_already_exists" ||
          authError.code === "email_exists" ||
          (authError.message ?? "").toLowerCase().includes("already registered");
        setExistingAccount(isExisting);
        return setError(explainAuthError(authError));
      }
      // Supabase returns a user with no identities when the email is already registered.
      if (data.user && data.user.identities?.length === 0) {
        setExistingAccount(true);
        return setError(authErrorMessage({ code: "user_already_exists" }));
      }
      if (data.session) {
        router.replace(onboarding);
        router.refresh();
      } else {
        setSentTo(trimmedEmail);
      }
    } catch (e) {
      setError(explainAuthError(e));
    }
  }

  if (sentTo) {
    return (
      <EmptyState
        icon={MailCheckIcon}
        title="Confirm your email"
        description={`We sent a link to ${sentTo}. Open it on this device to finish creating your account.`}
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
              Use a different email
            </Button>
            <Button asChild size="sm">
              <Link href="/sign-in">Go to sign in</Link>
            </Button>
          </div>
        }
      />
    );
  }

  const submitting = form.formState.isSubmitting;
  return (
    <Form {...form}>
      {selectedRoute && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-primary/15 bg-secondary/55 px-3.5 py-2.5 text-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <CompassIcon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Selected route
              </p>
              <p className="truncate font-medium text-foreground">{selectedRoute.label}</p>
            </div>
          </div>
          {selectedRoute.level && (
            <span className="shrink-0 rounded-full border border-primary/20 bg-card px-2.5 py-0.5 font-heading text-xs font-semibold text-primary">
              Target {selectedRoute.level}
            </span>
          )}
        </div>
      )}

      <GoogleSignIn next={onboarding} />
      {error && (
        <FormAlert
          action={
            existingAccount ? (
              <Link
                href="/sign-in"
                className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:opacity-80"
              >
                Sign in instead
                <ArrowRightIcon className="size-3.5" aria-hidden />
              </Link>
            ) : undefined
          }
        >
          {error}
        </FormAlert>
      )}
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
              <FormLabel>Password</FormLabel>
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
        <Button
          type="submit"
          size="lg"
          className="group h-11 w-full rounded-lg text-[0.9375rem] font-medium"
          disabled={submitting}
        >
          {submitting && <Spinner label="Creating your account" />}
          Create account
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
