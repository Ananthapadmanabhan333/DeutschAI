"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { BarChart3Icon } from "lucide-react";
import { toast } from "sonner";

import { useAnalyticsConsent, useSetAnalyticsConsent } from "@/lib/api/analytics";

function WhatsCollected() {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground">What is collected</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
        <li>
          Which parts of the app you open, the setup steps you see, when you look at plans, and
          notifications you open.
        </li>
        <li>Stored under a random ID, not your name or email, in DeutschAI&apos;s own database.</li>
        <li>Never what you write or say, never recordings, no advertising tools.</li>
        <li>You can stop it any time in Settings; what was collected is then deleted.</li>
      </ul>
    </details>
  );
}

/** Asked once, on the overview, until the learner answers (PRD X-NFR-19). */
export function ConsentPrompt() {
  const consent = useAnalyticsConsent();
  const set = useSetAnalyticsConsent();
  if (consent.data?.granted !== null || consent.isPending) return null;
  const answer = (granted: boolean) =>
    set.mutate(granted, {
      onSuccess: () =>
        toast.success(granted ? "Thank you" : "Understood", {
          description: "You can change this in Settings.",
        }),
      onError: (error) => toast.error(errorMessage(error)),
    });
  return (
    <section
      aria-labelledby="consent-title"
      className="space-y-3 rounded-xl border border-dashed bg-card p-5"
    >
      <div className="flex gap-3">
        <BarChart3Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="space-y-1">
          <h2 id="consent-title" className="font-semibold">
            Help improve DeutschAI?
          </h2>
          <p className="text-sm text-muted-foreground">
            Share which parts of the app you use, so we can see what helps learners. Nothing you
            write or say is included.
          </p>
        </div>
      </div>
      <WhatsCollected />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={set.isPending} onClick={() => answer(true)}>
          Share usage
        </Button>
        <Button size="sm" variant="outline" disabled={set.isPending} onClick={() => answer(false)}>
          No thanks
        </Button>
      </div>
    </section>
  );
}

/** The same choice in Settings. */
export function ConsentSetting() {
  const consent = useAnalyticsConsent();
  const set = useSetAnalyticsConsent();
  if (consent.isPending) return <Skeleton className="h-24 rounded-lg" />;
  if (consent.isError)
    return <ErrorState error={consent.error} onRetry={() => void consent.refetch()} />;
  const granted = consent.data.granted === true;
  return (
    <div className="max-w-xl space-y-3">
      <div className="flex items-start gap-3">
        <Checkbox
          id="analytics-consent"
          checked={granted}
          disabled={set.isPending}
          onCheckedChange={(checked) =>
            set.mutate(checked === true, {
              onSuccess: (saved) =>
                toast.success(
                  saved.granted ? "Sharing usage" : "Stopped; what was collected is deleted",
                ),
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
        />
        <div className="space-y-1">
          <Label htmlFor="analytics-consent">Share how I use the app</Label>
          <p className="text-sm text-muted-foreground">
            {granted
              ? "On. Thank you."
              : consent.data.granted === false
                ? "Off. Nothing is collected."
                : "Not decided yet. Nothing is collected until you turn it on."}
          </p>
        </div>
      </div>
      <WhatsCollected />
    </div>
  );
}
