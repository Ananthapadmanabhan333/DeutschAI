"use client";

import { Button } from "@deutschai/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@deutschai/ui/card";
import { errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { useId, useState } from "react";

import { useRedeemInvite } from "@/lib/api/beta";

/**
 * Closed beta (docs/LAUNCH.md): before onboarding, a learner without an invite enters the
 * code from their invitation. Dashes, spaces and letter case don't matter.
 */
export function InviteGate() {
  const id = useId();
  const redeem = useRedeemInvite();
  const [code, setCode] = useState("");
  const error = redeem.error ? errorMessage(redeem.error) : null;
  return (
    <Card className="w-full max-w-md self-start">
      <CardHeader>
        <CardTitle>
          <h1>Enter your invite code</h1>
        </CardTitle>
        <CardDescription>
          DeutschAI is in a closed beta. Your code is in the invitation you received, for example
          ABCD-EFGH-JKMN.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) redeem.mutate(code.trim());
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-code`}>Invite code</Label>
            <Input
              id={`${id}-code`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className="font-mono tracking-wider uppercase"
            />
            {error && (
              <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={!code.trim() || redeem.isPending}>
            {redeem.isPending && <Spinner label="Checking" />}
            Continue
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
