"use client";

import { formatDate, localDay, meterText } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { useId, useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/reason-dialog";
import {
  type BillingPayment,
  type StaffBilling,
  inr,
  useAdminPlans,
  useGrant,
  useRevokeGrant,
  useSandboxRenew,
  useStaffRefund,
  useUserBilling,
} from "@/lib/billing-api";

/** The learner's plan as staff need it (the learner's own wording is second person). */
function staffLine(a: StaffBilling["account"]): string {
  const day = (iso?: string | null) => (iso ? formatDate(localDay(iso)) : "?");
  if (a.source === "free") return "On the free plan now.";
  if (a.source === "grant") return `Given by support until ${day(a.ends_at)}.`;
  if (a.source === "pass") return `Pass until ${day(a.ends_at)}; doesn't renew.`;
  const where = a.managed_in === "store" ? " (Google Play)" : "";
  if (a.past_due)
    return `Renewal payment failed${where}; access during grace until ${day(a.grace_until)}.`;
  return a.renews
    ? `Subscription${where}, renews on ${day(a.ends_at)}.`
    : `Subscription${where} cancelled; access until ${day(a.ends_at)}.`;
}

type Pending =
  | { kind: "refund"; payment: BillingPayment }
  | { kind: "revoke"; grantId: string }
  | { kind: "grant"; planCode: string; planName: string; days: number };

/**
 * A learner's plan, usage, payments and grants (PRD CMS-FR-11). With billing:manage, staff
 * give a plan or refund a payment, each with a reason recorded in the audit log.
 */
export function BillingCard({ id, canManage }: { id: string; canManage: boolean }) {
  const data = useUserBilling(id);
  const [pending, setPending] = useState<Pending | null>(null);
  const grant = useGrant(id);
  const revoke = useRevokeGrant(id);
  const refund = useStaffRefund(id);
  const busy = grant.isPending || revoke.isPending || refund.isPending;
  return (
    <section
      aria-labelledby="card-billing"
      className="space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <h2 id="card-billing" className="font-semibold">
        Plan and billing
      </h2>
      {data.isPending ? (
        <Skeleton className="h-24" />
      ) : data.isError ? (
        <ErrorState error={data.error} onRetry={() => void data.refetch()} />
      ) : (
        <>
          <div className="space-y-1 text-sm">
            <p className="font-medium">{data.data.billing.account.plan.name}</p>
            <p className="text-muted-foreground">{staffLine(data.data.billing.account)}</p>
          </div>
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
            {data.data.billing.account.meters.map((m) => (
              <div key={m.kind} className="contents">
                <dt className="text-muted-foreground">{m.label}</dt>
                <dd className="text-right tabular-nums">{meterText(m)}</dd>
              </div>
            ))}
          </dl>
          <Subscriptions items={data.data.subscriptions.items} canManage={canManage} />
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Payments</h3>
            {data.data.payments.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">None.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.data.payments.items.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {formatDate(p.paid_at ?? p.created_at)} · {p.description} ·{" "}
                      {inr(p.amount_minor)} · {p.refund_status ?? p.status} · {p.provider}
                      {p.invoice_number && ` · ${p.invoice_number}`}
                    </span>
                    {canManage &&
                      p.status === "succeeded" &&
                      p.refunded_minor === 0 &&
                      !["google_play", "app_store"].includes(p.provider) &&
                      p.refund_status !== "requested" &&
                      p.refund_status !== "processing" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPending({ kind: "refund", payment: p })}
                        >
                          Refund
                        </Button>
                      )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Plans given by support</h3>
            {data.data.billing.grants.length === 0 ? (
              <p className="text-sm text-muted-foreground">None.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.data.billing.grants.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {g.plan_code} until {formatDate(g.ends_at)}: {g.reason}
                      {g.revoked_at && ` (ended ${formatDate(g.revoked_at)})`}
                    </span>
                    {canManage && !g.revoked_at && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPending({ kind: "revoke", grantId: g.id })}
                      >
                        End
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canManage && (
              <GrantForm
                onSubmit={(planCode, planName, days) =>
                  setPending({ kind: "grant", planCode, planName, days })
                }
              />
            )}
          </div>
        </>
      )}
      <ReasonDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        busy={busy}
        destructive={pending?.kind !== "grant"}
        title={
          pending?.kind === "refund"
            ? `Refund ${inr(pending.payment.amount_minor)}?`
            : pending?.kind === "revoke"
              ? "End this plan now?"
              : `Give ${pending?.kind === "grant" ? pending.planName : ""} for ${pending?.kind === "grant" ? pending.days : 0} days?`
        }
        description={
          pending?.kind === "refund"
            ? "The full amount goes back through the provider and what it bought ends now. The learner is told."
            : pending?.kind === "revoke"
              ? "The learner goes back to whatever else they have, usually the free plan."
              : "Nothing is charged. The learner gets a notification."
        }
        confirmLabel={
          pending?.kind === "refund"
            ? "Refund"
            : pending?.kind === "revoke"
              ? "End plan"
              : "Give plan"
        }
        onConfirm={(reason) => {
          const done = {
            onSuccess: () => {
              setPending(null);
              toast.success("Done");
            },
            onError: (error: Error) => toast.error(errorMessage(error)),
          };
          if (pending?.kind === "refund")
            refund.mutate({ paymentId: pending.payment.id, reason }, done);
          else if (pending?.kind === "revoke")
            revoke.mutate({ grantId: pending.grantId, reason }, done);
          else if (pending?.kind === "grant")
            grant.mutate({ plan_code: pending.planCode, days: pending.days, reason }, done);
        }}
      />
    </section>
  );
}

function Subscriptions({
  items,
  canManage,
}: {
  items: {
    id: string;
    plan_code: string;
    provider: string;
    status: string;
    auto_renews: boolean;
    current_period_end: string;
  }[];
  canManage: boolean;
}) {
  const renew = useSandboxRenew();
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">Subscriptions and passes</h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {s.plan_code} · {s.provider} · {s.status}
              {s.auto_renews ? ", renews" : ""} · to {formatDate(s.current_period_end)}
            </span>
            {canManage && s.provider === "sandbox" && s.auto_renews && s.status !== "expired" && (
              <span className="flex gap-1">
                {(["paid", "failed"] as const).map((outcome) => (
                  <Button
                    key={outcome}
                    size="sm"
                    variant="ghost"
                    disabled={renew.isPending}
                    onClick={() =>
                      renew.mutate(
                        { subscriptionId: s.id, outcome },
                        { onError: (error) => toast.error(errorMessage(error)) },
                      )
                    }
                  >
                    {outcome === "paid" ? "Test renewal" : "Test failed renewal"}
                  </Button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function GrantForm({
  onSubmit,
}: {
  onSubmit: (planCode: string, planName: string, days: number) => void;
}) {
  const id = useId();
  const plans = useAdminPlans();
  const [plan, setPlan] = useState("exam_prep_monthly");
  const [days, setDays] = useState(30);
  const options = (plans.data ?? []).filter((p) => p.kind === "subscription" || p.kind === "pass");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(plan, options.find((p) => p.code === plan)?.name ?? plan, days);
      }}
    >
      <div className="space-y-1">
        <Label htmlFor={`${id}-plan`} className="text-xs">
          Plan
        </Label>
        <select
          id={`${id}-plan`}
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          className="h-9 rounded-md border bg-card px-2 text-sm"
        >
          {options.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${id}-days`} className="text-xs">
          Days
        </Label>
        <Input
          id={`${id}-days`}
          type="number"
          min={1}
          max={400}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-9 w-20"
        />
      </div>
      <Button type="submit" size="sm" variant="outline" disabled={days < 1 || days > 400}>
        Give plan
      </Button>
    </form>
  );
}
