"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { request } from "@/lib/admin-api";
import { mfaStep } from "@/lib/mfa";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface Assurance {
  required: boolean;
  current: string | null;
  enrolled: { id: string; friendlyName?: string } | null;
}

async function assurance(supabase: SupabaseClient | null): Promise<Assurance> {
  const config = await request<{ staff_mfa_required: boolean }>("GET", "/v1/app-config");
  if (!config.staff_mfa_required || !supabase)
    return { required: false, current: null, enrolled: null };
  const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level.error) throw level.error;
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) throw factors.error;
  const totp = factors.data.totp.find((f) => f.status === "verified") ?? null;
  return {
    required: true,
    current: level.data.currentLevel,
    enrolled: totp ? { id: totp.id, friendlyName: totp.friendly_name } : null,
  };
}

/**
 * Staff tools need a sign-in confirmed with a second factor (PRD CMS-NFR-02). When the API
 * requires it and this session hasn't passed one, staff enrol an authenticator app (first
 * time) or enter its code; the tools appear once the session is verified.
 */
export function MfaGate({ children }: { children: ReactNode }) {
  const supabase = createSupabaseBrowserClient();
  const state = useQuery({
    queryKey: ["mfa"],
    queryFn: () => assurance(supabase),
    staleTime: 60_000,
  });
  if (state.isPending) return <Skeleton className="h-64 w-full" />;
  if (state.isError)
    return (
      <ErrorState
        title="Couldn't check your sign-in"
        error={state.error}
        onRetry={() => void state.refetch()}
      />
    );
  const s = state.data;
  const step = mfaStep(s.required, s.current, s.enrolled !== null);
  if (step === "tools") return <>{children}</>;
  return step === "verify" && s.enrolled ? (
    <Verify factorId={s.enrolled.id} supabase={supabase!} />
  ) : (
    <Enrol supabase={supabase!} />
  );
}

function useDone() {
  const queryClient = useQueryClient();
  return () => {
    // The session now carries aal2: reload everything with the new token.
    void queryClient.invalidateQueries();
  };
}

function CodeForm({
  label,
  busy,
  onSubmit,
  error,
}: {
  label: string;
  busy: boolean;
  onSubmit: (code: string) => void;
  error: string | null;
}) {
  const [code, setCode] = useState("");
  return (
    <form
      className="max-w-xs space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(code.trim());
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="mfa-code">{label}</Label>
        <Input
          id="mfa-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          aria-describedby={error ? "mfa-error" : undefined}
          required
        />
      </div>
      {error && (
        <p id="mfa-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || code.length !== 6}>
        {busy && <Spinner label="Checking" />}
        Confirm
      </Button>
    </form>
  );
}

function Verify({ factorId, supabase }: { factorId: string; supabase: SupabaseClient }) {
  const done = useDone();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">Confirm it&apos;s you</h1>
      <p className="text-muted-foreground">
        Staff tools need the 6-digit code from your authenticator app.
      </p>
      <CodeForm
        label="Code from your authenticator app"
        busy={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true);
          setError(null);
          const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
          setBusy(false);
          if (result.error)
            setError("That code didn't work. Check the time on your phone and try the next code.");
          else done();
        }}
      />
    </div>
  );
}

function Enrol({ supabase }: { supabase: SupabaseClient }) {
  const done = useDone();
  const enrolment = useQuery({
    queryKey: ["mfa", "enrol"],
    queryFn: async () => {
      const result = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `DeutschAI staff ${new Date().toISOString().slice(0, 10)}`,
      });
      if (result.error) throw result.error;
      return result.data;
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (enrolment.isPending) return <Skeleton className="h-64 w-full" />;
  if (enrolment.isError)
    return (
      <ErrorState
        title="Couldn't start setting up your authenticator app"
        error={enrolment.error}
        onRetry={() => void enrolment.refetch()}
      />
    );
  const { id, totp } = enrolment.data;
  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold">Set up a second sign-in step</h1>
      <p className="text-muted-foreground">
        Staff tools need an authenticator app (such as Google Authenticator, Microsoft Authenticator
        or 1Password). Scan the code with it, then enter the 6-digit code it shows.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URI from Supabase */}
      <img
        src={totp.qr_code}
        alt="QR code to add DeutschAI to your authenticator app"
        className="size-48 rounded-lg border bg-white p-2"
      />
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Can&apos;t scan it?</summary>
        <p className="mt-2">
          Enter this key in the app instead:{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono break-all">{totp.secret}</code>
        </p>
      </details>
      <CodeForm
        label="Code from your authenticator app"
        busy={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true);
          setError(null);
          const result = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code });
          setBusy(false);
          if (result.error) setError(errorMessage(result.error));
          else done();
        }}
      />
    </div>
  );
}
