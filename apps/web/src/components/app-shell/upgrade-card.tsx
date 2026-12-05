"use client";

import Link from "next/link";

import { useAccount } from "@/lib/api/billing";
import { cn } from "@/lib/utils";

/**
 * The upgrade panel at the foot of the navigation. Only learners on the free plan see it; it
 * takes them to the plan comparison, never straight to payment.
 */
export function UpgradeCard({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const account = useAccount();
  if (account.data?.source !== "free") return null;
  return (
    <div
      className={cn("rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-4", className)}
    >
      <p className="font-heading text-lg leading-snug text-sidebar-foreground">
        Go further with a plan
      </p>
      <p className="mt-1 text-sm text-sidebar-muted-foreground">
        More tutor time, writing and speaking feedback, and full mock exams.
      </p>
      <Link
        href="/plans"
        onClick={onNavigate}
        className="mt-3 inline-flex h-9 items-center rounded-md bg-stamp px-3 text-sm font-medium text-stamp-foreground transition-colors hover:bg-stamp/90 focus-visible:outline-sidebar-ring"
      >
        Compare plans
      </Link>
    </div>
  );
}
