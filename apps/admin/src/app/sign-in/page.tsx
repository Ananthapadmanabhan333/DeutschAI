"use client";

import { authErrorMessage, fieldErrors, signInSchema } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { PasswordInput } from "@deutschai/ui/password-input";
import { Spinner } from "@deutschai/ui/spinner";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SignInPage() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    const invalid = fieldErrors(signInSchema, values);
    setErrors(invalid ?? {});
    if (invalid) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase)
      return setError("Sign-in isn't configured. Set the NEXT_PUBLIC_SUPABASE_* values.");
    setBusy(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword(values);
    setBusy(false);
    if (authError) return setError(authErrorMessage(authError));
    router.replace("/");
    router.refresh();
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <p className="font-heading text-lg font-semibold">DeutschAI Admin</p>
      <h1 className="mt-6 text-3xl font-semibold">Staff sign-in</h1>
      <p className="mt-2 text-muted-foreground">For content editors and reviewers.</p>
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-8 space-y-5">
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p id="email-error" className="text-sm text-destructive">
              {errors.email}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
          {errors.password && (
            <p id="password-error" className="text-sm text-destructive">
              {errors.password}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <Spinner label="Signing in" />}
          Sign in
        </Button>
      </form>
    </main>
  );
}
