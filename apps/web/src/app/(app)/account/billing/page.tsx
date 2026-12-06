"use client";

import {
  accountLine,
  formatDate,
  localDay,
  meterPercent,
  meterText,
  rupees,
} from "@deutschai/domain";
import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@deutschai/ui/dialog";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Progress } from "@deutschai/ui/progress";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { AlertTriangleIcon, ExternalLinkIcon, ReceiptIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";

import { StudioHeader } from "@/components/app-shell/studio-header";
import {
  type Account,
  type Meter,
  type Payment,
  openInvoice,
  useAccount,
  useCancelPlan,
  usePayments,
  useRequestRefund,
} from "@/lib/api/billing";

const STATUS: Record<Payment["status"], string> = {
  pending: "Pending",
  succeeded: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};
const REFUND: Record<NonNullable<Payment["refund_status"]>, string> = {
  requested: "Refund requested",
  processing: "Refund in progress",
  refunded: "Refunded",
  rejected: "Refund declined",
};

/** The learner's plan, usage against its allowances, payments, invoices and refunds. */
export default function BillingPage() {
  const account = useAccount();
  const payments = usePayments();
  return (
    <>
      <StudioHeader
        icon={ReceiptIcon}
        title="Plan and billing"
        description="Your plan, what you have used, your payments and GST invoices."
      />
      {account.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : account.isError ? (
        <ErrorState error={account.error} onRetry={() => void account.refetch()} />
      ) : (
        <div className="space-y-10">
          <CurrentPlan account={account.data} />
          <Usage account={account.data} />
          <section aria-labelledby="payments-title" className="space-y-3">
            <h2 id="payments-title" className="text-2xl font-semibold">
              Payments
            </h2>
            {payments.isPending ? (
              <Skeleton className="h-24 rounded-xl" />
            ) : payments.isError ? (
              <ErrorState error={payments.error} onRetry={() => void payments.refetch()} />
            ) : payments.data.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments yet.</p>
            ) : (
              <ul className="divide-y rounded-2xl border bg-card shadow-card">
                {payments.data.items.map((p) => (
                  <PaymentRow key={p.id} payment={p} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function CurrentPlan({ account }: { account: Account }) {
  return (
    <section
      aria-labelledby="plan-title"
      className="space-y-4 rounded-3xl border bg-card p-6 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="plan-title" className="text-2xl font-semibold">
          {account.plan.name}
        </h2>
        <p>{accountLine(account)}</p>
      </div>
      {account.past_due && (
        <p role="alert" className="flex gap-2 text-sm text-destructive">
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          Payment failed. Your plan continues during the grace period.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {account.managed_in === "web" && account.renews && <CancelRenewal account={account} />}
        {account.managed_in === "store" && account.store_manage_url && (
          <Button variant="outline" asChild>
            <a href={account.store_manage_url} target="_blank" rel="noreferrer">
              Manage in Google Play
              <ExternalLinkIcon className="size-4" aria-hidden />
            </a>
          </Button>
        )}
        <Button variant={account.source === "free" ? "default" : "outline"} asChild>
          <Link href="/plans">{account.source === "free" ? "See plans" : "Plans and add-ons"}</Link>
        </Button>
      </div>
    </section>
  );
}

/** Cancel in two taps (PRD SUB-FR-09): this button, then the confirmation. No offers. */
function CancelRenewal({ account }: { account: Account }) {
  const cancel = useCancelPlan();
  const [open, setOpen] = useState(false);
  const end = account.ends_at
    ? formatDate(localDay(account.ends_at))
    : "the end of the paid period";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Cancel renewal</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel renewal?</DialogTitle>
          <DialogDescription>
            Nothing more will be charged. You keep {account.plan.name} until {end}.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Keep renewing</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={cancel.isPending}
            onClick={() =>
              cancel.mutate(undefined, {
                onSuccess: () => {
                  setOpen(false);
                  toast.success("Renewal cancelled", { description: `Access until ${end}.` });
                },
                onError: (error) => toast.error(errorMessage(error)),
              })
            }
          >
            {cancel.isPending && <Spinner label="Cancelling" />}
            Cancel renewal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Usage({ account }: { account: Account }) {
  const meters = account.meters.filter((m) => m.state !== "unlimited" || m.credits > 0);
  return (
    <section aria-labelledby="usage-title" className="space-y-3">
      <div className="space-y-1">
        <h2 id="usage-title" className="text-2xl font-semibold">
          Usage
        </h2>
        {!account.enforced && (
          <p className="text-sm text-muted-foreground">
            Limits are counted but not applied yet, so nothing stops when one runs out.
          </p>
        )}
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {meters.map((m) => (
          <MeterRow key={m.kind} meter={m} />
        ))}
      </ul>
      {account.meters.some((m) => m.state === "unlimited") && (
        <p className="text-sm text-muted-foreground">
          Unlimited on your plan:{" "}
          {account.meters
            .filter((m) => m.state === "unlimited")
            .map((m) => m.label.toLowerCase().replace(/^ai/, "AI"))
            .join(", ")}
          .
        </p>
      )}
    </section>
  );
}

function MeterRow({ meter }: { meter: Meter }) {
  const percent = meterPercent(meter);
  const tone =
    meter.state === "exhausted" && (meter.limit ?? 0) > 0
      ? "text-destructive"
      : meter.state === "warning"
        ? "text-amber-700 dark:text-amber-400"
        : "text-muted-foreground";
  return (
    <li className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{meter.label}</span>
        {meter.state === "warning" && <Badge variant="secondary">80% used</Badge>}
        {meter.state === "exhausted" && (meter.limit ?? 0) > 0 && (
          <Badge variant="destructive">Used up</Badge>
        )}
      </div>
      {percent !== null && (
        <Progress value={percent} aria-label={`${meter.label}: ${meterText(meter)}`} />
      )}
      <p className={`text-sm ${tone}`}>
        {meterText(meter)}
        {meter.resets_at && meter.state !== "unlimited" && (
          <> · resets {formatDate(localDay(meter.resets_at))}</>
        )}
      </p>
    </li>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  const [opening, setOpening] = useState(false);
  const refundable =
    payment.status === "succeeded" &&
    payment.refunded_minor === 0 &&
    payment.provider !== "google_play" &&
    payment.provider !== "app_store" &&
    (payment.refund_status === null ||
      payment.refund_status === undefined ||
      payment.refund_status === "rejected");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="space-y-0.5">
        <p className="font-medium">{payment.description ?? "Payment"}</p>
        <p className="text-sm text-muted-foreground">
          {formatDate(localDay(payment.paid_at ?? payment.created_at))} ·{" "}
          {rupees(payment.amount_minor)} ·{" "}
          {payment.refund_status ? REFUND[payment.refund_status] : STATUS[payment.status]}
          {payment.provider === "google_play" && " · Google Play"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {payment.invoice_id && (
          <Button
            variant="ghost"
            size="sm"
            disabled={opening}
            onClick={() => {
              setOpening(true);
              openInvoice(payment.invoice_id!)
                .catch((error: Error) => toast.error(error.message))
                .finally(() => setOpening(false));
            }}
          >
            Invoice {payment.invoice_number}
          </Button>
        )}
        {refundable && <RefundDialog payment={payment} />}
      </div>
    </li>
  );
}

function RefundDialog({ payment }: { payment: Payment }) {
  const id = useId();
  const refund = useRequestRefund();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          Ask for a refund
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            refund.mutate(
              { paymentId: payment.id, reason: reason.trim() },
              {
                onSuccess: (r) => {
                  setOpen(false);
                  if (r.status === "refunded" || r.status === "processing")
                    toast.success("Refund on its way", {
                      description: "Banks usually take 5 to 7 working days.",
                    });
                  else toast.success("Request sent", { description: "Support will reply here." });
                },
                onError: (error) => toast.error(errorMessage(error)),
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Refund {rupees(payment.amount_minor)}?</DialogTitle>
            <DialogDescription>
              {payment.refund_automatic
                ? "You're within the refund window, so the full amount goes back straight away and the plan ends now."
                : "Support looks at your request and replies in the app."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-reason`}>Why? (helps us improve)</Label>
            <Textarea
              id={`${id}-reason`}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={3}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Keep it
              </Button>
            </DialogClose>
            <Button type="submit" disabled={reason.trim().length < 3 || refund.isPending}>
              {refund.isPending && <Spinner label="Sending" />}
              {payment.refund_automatic ? "Refund now" : "Send request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
