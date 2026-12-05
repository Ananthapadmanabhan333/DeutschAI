"use client";

import { rupees } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { CircleCheckIcon, CircleXIcon, FlaskConicalIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import { useCheckout, useCompleteSandbox, usePlans } from "@/lib/api/billing";

/**
 * The sandbox gateway's payment page (docs/BILLING.md): it stands in for Razorpay while
 * DeutschAI is in testing. The choice made here reaches the API as a signed webhook.
 */
export default function SandboxCheckoutPage() {
  const { id } = useParams<{ id: string }>();
  const checkout = useCheckout(id);
  const plans = usePlans();
  const complete = useCompleteSandbox(id);
  if (checkout.isPending) return <Skeleton className="h-72 rounded-xl" />;
  if (checkout.isError)
    return <ErrorState error={checkout.error} onRetry={() => void checkout.refetch()} />;
  const c = complete.data ?? checkout.data;
  const plan = plans.data?.find((p) => p.code === c.plan_code);
  const name = plan?.name ?? c.plan_code;
  if (c.status === "paid")
    return (
      <Result
        icon={<CircleCheckIcon className="size-8 text-primary" aria-hidden />}
        title="Payment received"
        text={`${name} is on your account. A receipt and invoice are on your Plan page.`}
        action={{ href: "/account/billing", label: "Go to Plan and billing" }}
      />
    );
  if (c.status !== "open")
    return (
      <Result
        icon={<CircleXIcon className="size-8 text-destructive" aria-hidden />}
        title="The payment didn't go through"
        text="Nothing was charged. You can try again."
        action={{ href: "/plans", label: "Back to plans" }}
      />
    );
  const pay = (outcome: "paid" | "failed") =>
    complete.mutate(outcome, { onError: (error) => toast.error(errorMessage(error)) });
  return (
    <>
      <PageHeader title="Test payment" />
      <div className="max-w-lg space-y-5 rounded-xl border bg-card p-6">
        <p className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <FlaskConicalIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          This test checkout takes no money. It stands in for the payment provider while DeutschAI
          is in testing.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-muted-foreground">For</dt>
          <dd>{name}</dd>
          <dt className="text-muted-foreground">Amount</dt>
          <dd className="tabular-nums">{rupees(c.amount_minor)} (GST included)</dd>
        </dl>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => pay("paid")} disabled={complete.isPending}>
            {complete.isPending && complete.variables === "paid" && <Spinner label="Paying" />}
            Pay {rupees(c.amount_minor)}
          </Button>
          <Button variant="outline" onClick={() => pay("failed")} disabled={complete.isPending}>
            Make the payment fail
          </Button>
        </div>
      </div>
    </>
  );
}

function Result({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action: { href: string; label: string };
}) {
  return (
    <div role="status" className="max-w-lg space-y-4 rounded-xl border bg-card p-6">
      {icon}
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
      <Button asChild>
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </div>
  );
}
