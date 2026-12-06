"use client";

import { CheckIcon } from "lucide-react";
import Link from "next/link";

import { priceLine } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { usePlans, type Plan } from "@/lib/api/billing";
import { cn } from "@/lib/utils";

/**
 * The plans on sale, from the public catalogue (`GET /v1/billing/plans`), so the landing page
 * never shows a price the checkout doesn't charge. Add-ons are listed on the Plans page.
 */
export function PricingPreview() {
  const plans = usePlans();
  if (plans.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-3" aria-busy="true">
        <span className="sr-only">Loading plans</span>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-xl" />
        ))}
      </div>
    );
  }
  if (plans.isError) {
    return (
      <ErrorState
        title="Plans didn't load"
        error={plans.error}
        onRetry={() => void plans.refetch()}
        retrying={plans.isFetching}
      />
    );
  }
  const main = plans.data.filter((p) => p.kind !== "addon");
  const indicative = main.some((p) => p.kind !== "free" && !p.price_approved);
  return (
    <div className="space-y-5">
      <ul
        className={cn(
          "grid gap-4 md:grid-cols-2",
          main.length >= 3 && "lg:grid-cols-3",
          main.length >= 4 && "xl:grid-cols-4",
        )}
      >
        {main.map((plan) => (
          <li key={plan.code}>
            <PlanSummary plan={plan} />
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Prices include GST.
        {indicative && " They aren't final yet: DeutschAI is still in testing."} Add-ons, such as
        extra tutor minutes, are on the Plans page once you have an account.
      </p>
    </div>
  );
}

function PlanSummary({ plan }: { plan: Plan }) {
  const free = plan.kind === "free";
  // "₹699 a month" → the amount large, "a month" beside it.
  const line = free ? "₹0" : priceLine(plan);
  const gap = line.indexOf(" ");
  const amount = gap < 0 ? line : line.slice(0, gap);
  const period = gap < 0 ? "" : line.slice(gap + 1);
  return (
    <article
      aria-labelledby={`landing-plan-${plan.code}`}
      className="flex h-full flex-col rounded-xl border bg-card p-6 shadow-card"
    >
      <h3 id={`landing-plan-${plan.code}`} className="text-lg font-semibold">
        {plan.name}
      </h3>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
        <span className="font-heading text-3xl font-semibold tabular-nums">{amount}</span>
        {period && (
          <>
            {" "}
            <span className="text-sm text-muted-foreground">{period}</span>
          </>
        )}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{plan.summary}</p>
      <ul className="mt-5 space-y-2 border-t pt-5 text-sm">
        {plan.features.slice(0, 5).map((feature) => (
          <li key={feature} className="flex gap-2.5">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        <Button asChild variant={free ? "outline" : "default"} className="w-full">
          <Link href="/sign-up">{free ? "Start free" : "Create account"}</Link>
        </Button>
      </div>
    </article>
  );
}
