"use client";

import { ArrowRightIcon, CheckIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@deutschai/ui/button";
import { StudioHeader } from "@/components/app-shell/studio-header";

/**
 * Account access summary: DeutschAI is completely free with no paid plans, renewals, or billing.
 */
export default function BillingPage() {
  return (
    <>
      <StudioHeader
        icon={SparklesIcon}
        title="Free Access"
        description="DeutschAI is completely free. There are no paid tiers, subscriptions, or charges on your account."
      />
      <section
        aria-labelledby="free-account-heading"
        className="max-w-2xl rounded-3xl border bg-card p-6 shadow-card sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <CheckIcon className="size-5" aria-hidden />
          </span>
          <div>
            <h2 id="free-account-heading" className="font-heading text-2xl font-semibold">
              Full platform unlocked
            </h2>
            <p className="text-sm text-muted-foreground">
              Unlimited access to A1–C1 courses, 3D learning worlds, AI tutor, and exam practice.
            </p>
          </div>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
          You don&apos;t need to manage subscriptions, payment methods, or renewals. Everything in
          DeutschAI is open and free to use.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild className="rounded-full px-5">
            <Link href="/dashboard">
              Back to Home
              <ArrowRightIcon aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/courses/map">Explore 3D World Map</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
