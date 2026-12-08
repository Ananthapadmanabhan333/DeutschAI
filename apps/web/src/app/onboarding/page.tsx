"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";

import { InviteGate } from "@/components/beta/invite-gate";
import { LandmarkShowcase } from "@/components/brand/landmark-showcase";
import { Logo } from "@/components/brand/logo";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";
import { useMe } from "@/lib/api/queries";

export default function OnboardingPage() {
  const router = useRouter();
  const me = useMe();
  const needsInvite = me.data?.access === "invite_required";
  const done = Boolean(me.data?.profile) && !needsInvite;

  useEffect(() => {
    if (done) router.replace("/dashboard");
  }, [done, router]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
      <LandmarkShowcase
        variant="valley"
        className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:mask-wave-right"
      >
        <PhotoPanel photo="onboarding" sizes="38vw" decorative className="size-full" />
      </LandmarkShowcase>
      <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between gap-2">
          <Logo href="/onboarding" />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <SignOutButton variant="ghost" />
          </div>
        </header>
        <main id="main" className="flex flex-1 justify-center py-10 lg:py-14">
          {me.isPending || done ? (
            <Spinner className="size-6" label="Loading your account" />
          ) : me.isError ? (
            <ErrorState
              className="max-w-2xl self-start"
              title="Your account didn't load"
              error={me.error}
              onRetry={() => void me.refetch()}
              retrying={me.isFetching}
            />
          ) : needsInvite ? (
            <InviteGate />
          ) : (
            <Suspense>
              <OnboardingFlow />
            </Suspense>
          )}
        </main>
      </div>
    </div>
  );
}
