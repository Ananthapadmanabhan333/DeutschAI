"use client";

import { accountLine, allowanceText, planTerms, priceLine } from "@deutschai/domain";
import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { CheckIcon, CreditCardIcon } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { BuyDialog } from "@/components/billing/buy-dialog";
import { useTrackOnce } from "@/lib/analytics";
import { type Account, type Plan, useAccount, usePlans } from "@/lib/api/billing";

/**
 * The paywall (PRD SUB-FR-13): for each plan, what it contains, the price with GST, how it
 * renews and how to cancel, in one view. Add-ons are bought separately.
 */
export default function PlansPage() {
  useTrackOnce("paywall_viewed", { surface: "plans_page" });
  const plans = usePlans();
  const account = useAccount();
  return (
    <>
      <StudioHeader
        icon={CreditCardIcon}
        title="Plans"
        description="Get more from DeutschAI: what each plan includes, what it costs, how it renews and how to cancel. Prices include GST."
      />
      {plans.isPending || account.isPending ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : plans.isError || account.isError ? (
        <ErrorState
          error={plans.error ?? account.error}
          onRetry={() => {
            void plans.refetch();
            void account.refetch();
          }}
        />
      ) : (
        <Catalogue plans={plans.data} account={account.data} />
      )}
    </>
  );
}

function Catalogue({ plans, account }: { plans: Plan[]; account: Account }) {
  const main = plans.filter((p) => p.kind !== "addon");
  const addons = plans.filter((p) => p.kind === "addon");
  const indicative = plans.some((p) => p.kind !== "free" && !p.price_approved);
  const hasPlan = account.source !== "free";
  return (
    <div className="space-y-10">
      {indicative && (
        <p className="max-w-prose rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground">
          These prices aren&apos;t final yet: DeutschAI is still in testing.
        </p>
      )}
      {hasPlan && (
        <p className="max-w-prose text-sm">
          You have <strong>{account.plan.name}</strong>. {accountLine(account)}{" "}
          <Link href="/account/billing" className="underline underline-offset-4">
            Plan and billing
          </Link>
        </p>
      )}
      <section aria-labelledby="plans-title" className="space-y-4">
        <h2 id="plans-title" className="sr-only">
          Plans
        </h2>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {main.map((plan) => (
            <li key={plan.code}>
              <PlanCard plan={plan} account={account} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="addons-title" className="space-y-4">
        <div className="space-y-1">
          <h2 id="addons-title" className="text-2xl font-semibold">
            Add-ons
          </h2>
          <p className="text-sm text-muted-foreground">
            Bought once, with any plan. Unused minutes stay for 12 months.
          </p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {addons.map((plan) => (
            <li key={plan.code}>
              <PlanCard plan={plan} account={account} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PlanCard({ plan, account }: { plan: Plan; account: Account }) {
  const current = account.plan.code === plan.code;
  const busy = account.source !== "free" && plan.kind !== "addon";
  return (
    <article
      aria-labelledby={`plan-${plan.code}`}
      className={cn(
        "flex h-full flex-col gap-4 rounded-3xl border bg-card p-6 shadow-card",
        current && "border-primary ring-1 ring-primary",
        plan.kind === "subscription" && !current && "bg-stamp/10",
      )}
    >
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 id={`plan-${plan.code}`} className="font-heading text-2xl font-semibold">
            {plan.name}
          </h3>
          {current && <Badge variant="secondary">Your plan</Badge>}
        </div>
        <PriceLine text={plan.kind === "free" ? "₹0" : priceLine(plan)} />
        <p className="text-sm text-muted-foreground">{plan.summary}</p>
      </header>
      <ul className="space-y-1.5 text-sm">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      {plan.allowances.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Limits</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {plan.allowances.map((a) => (
              <li key={a.kind}>{allowanceText(a)}</li>
            ))}
          </ul>
        </details>
      )}
      <ul className="mt-auto space-y-1 border-t pt-3 text-xs text-muted-foreground">
        {planTerms(plan).map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {plan.kind === "free" ? (
        <Button variant="outline" disabled className="w-full">
          {current ? "Your plan" : "Included"}
        </Button>
      ) : current ? (
        <Button variant="outline" asChild className="w-full">
          <Link href="/account/billing">Manage your plan</Link>
        </Button>
      ) : busy ? (
        <Button variant="outline" disabled className="w-full">
          Available after your plan ends
        </Button>
      ) : (
        <BuyDialog
          plan={plan}
          label={plan.kind === "addon" ? `Buy ${plan.name}` : `Choose ${plan.name}`}
        />
      )}
    </article>
  );
}

/** "₹699 a month" with the amount large and the period beside it. */
function PriceLine({ text }: { text: string }) {
  const gap = text.indexOf(" ");
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="font-heading text-3xl font-semibold tabular-nums">
        {gap < 0 ? text : text.slice(0, gap)}
      </span>
      {gap >= 0 && (
        <>
          {" "}
          <span className="text-sm text-muted-foreground">{text.slice(gap + 1)}</span>
        </>
      )}
    </p>
  );
}
