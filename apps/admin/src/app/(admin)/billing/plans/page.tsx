"use client";

import { allowanceText, formatRelative } from "@deutschai/domain";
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
} from "@deutschai/ui/dialog";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useId, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { can, useMe } from "@/lib/admin-api";
import {
  type PlanAdmin,
  inr,
  useAdminPlans,
  useDecidePrice,
  useProposePrice,
  useUpdatePlan,
} from "@/lib/billing-api";

const PERIODS = ["day", "week", "month", "lifetime"] as const;

/**
 * The plan catalogue (PRD SUB-FR-01, CMS-FR-10): contents and limits are edited here with a
 * reason; a new price needs a second person with plans:manage to approve it (CMS-NFR-02).
 */
export default function PlansPage() {
  const me = useMe();
  const plans = useAdminPlans();
  const manage = can(me.data, "plans:manage");
  return (
    <>
      <PageHeader
        title="Plans and prices"
        description="What learners can buy and what each plan allows. Prices include GST. A price change applies only after a second person approves it."
      />
      {plans.isPending ? (
        <Skeleton className="h-96" />
      ) : plans.isError ? (
        <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
      ) : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {plans.data.map((p) => (
            <li key={p.code}>
              <PlanCard plan={p} manage={manage} myId={me.data?.user_id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function PlanCard({
  plan,
  manage,
  myId,
}: {
  plan: PlanAdmin;
  manage: boolean;
  myId: string | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const [pricing, setPricing] = useState(false);
  const pending = plan.pending_price_change;
  return (
    <article
      aria-labelledby={`plan-${plan.code}`}
      className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={`plan-${plan.code}`} className="font-semibold">
            {plan.name} <span className="font-mono text-xs text-muted-foreground">{plan.code}</span>
          </h2>
          <p className="text-sm text-muted-foreground">{plan.summary}</p>
        </div>
        <div className="flex gap-1">
          {!plan.active && <Badge variant="outline">Not on sale</Badge>}
          {plan.kind !== "free" &&
            (plan.price_approved ? (
              <Badge variant="secondary">Price approved</Badge>
            ) : (
              <Badge variant="outline">Price not approved</Badge>
            ))}
        </div>
      </header>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Price</dt>
        <dd className="tabular-nums">
          {plan.kind === "free"
            ? "Free"
            : `${inr(plan.price_minor)} (${plan.gst_rate_bp / 100}% GST included)`}
        </dd>
        <dt className="text-muted-foreground">Kind</dt>
        <dd>
          {plan.kind}
          {plan.period_months ? `, every ${plan.period_months} month(s)` : ""}
          {plan.access_days ? `, ${plan.access_days} days` : ""}
        </dd>
        <dt className="text-muted-foreground">Limits</dt>
        <dd>
          {plan.allowances.length === 0
            ? "None"
            : plan.allowances.map((a) => allowanceText(a)).join("; ")}
        </dd>
        {Object.keys(plan.credits).length > 0 && (
          <>
            <dt className="text-muted-foreground">Gives</dt>
            <dd>
              {Object.entries(plan.credits)
                .map(([k, v]) => `${v} ${k}`)
                .join(", ")}
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Refund window</dt>
        <dd>{plan.refund_days ? `${plan.refund_days} days` : "None (support decides)"}</dd>
        <dt className="text-muted-foreground">Store products</dt>
        <dd className="font-mono text-xs">
          {Object.entries(plan.store_product_ids)
            .map(([k, v]) => `${k}: ${v}`)
            .join(", ") || "–"}
        </dd>
      </dl>
      {pending && <PendingPrice plan={plan} myId={myId} manage={manage} />}
      {manage && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Edit contents and limits
          </Button>
          {plan.kind !== "free" && !pending && (
            <Button size="sm" variant="outline" onClick={() => setPricing(true)}>
              Propose a new price
            </Button>
          )}
        </div>
      )}
      {editing && <EditDialog plan={plan} onClose={() => setEditing(false)} />}
      {pricing && <PriceDialog plan={plan} onClose={() => setPricing(false)} />}
    </article>
  );
}

function PendingPrice({
  plan,
  myId,
  manage,
}: {
  plan: PlanAdmin;
  myId: string | undefined;
  manage: boolean;
}) {
  const change = plan.pending_price_change!;
  const decide = useDecidePrice();
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const own = change.requested_by === myId;
  return (
    <div role="status" className="space-y-2 rounded-md border border-dashed p-3 text-sm">
      <p>
        <strong>Waiting for approval:</strong> {inr(plan.price_minor)} → {inr(change.price_minor)},
        proposed {formatRelative(change.created_at)}. {change.reason}
      </p>
      {manage &&
        (own ? (
          <p className="text-muted-foreground">
            You proposed this change, so someone else must approve it.
          </p>
        ) : (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setDecision("approve")}>
              Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDecision("reject")}>
              Reject
            </Button>
          </div>
        ))}
      {manage && own && (
        <Button size="sm" variant="ghost" onClick={() => setDecision("reject")}>
          Withdraw
        </Button>
      )}
      <ReasonDialog
        open={decision !== null}
        onOpenChange={(open) => !open && setDecision(null)}
        busy={decide.isPending}
        destructive={decision === "reject"}
        title={
          decision === "approve" ? `Approve ${inr(change.price_minor)}?` : "Reject this price?"
        }
        description={
          decision === "approve"
            ? "Learners see and pay the new price from now on. Existing subscriptions are not changed here."
            : "The current price stays."
        }
        confirmLabel={decision === "approve" ? "Approve price" : own ? "Withdraw" : "Reject"}
        onConfirm={(reason) =>
          decide.mutate(
            { id: change.id, decision: decision!, reason },
            {
              onSuccess: () => {
                setDecision(null);
                toast.success(
                  decision === "approve"
                    ? "Price approved"
                    : own
                      ? "Proposal withdrawn"
                      : "Price change rejected",
                );
              },
              onError: (error) => toast.error(errorMessage(error)),
            },
          )
        }
      />
    </div>
  );
}

function PriceDialog({ plan, onClose }: { plan: PlanAdmin; onClose: () => void }) {
  const id = useId();
  const propose = useProposePrice(plan.code);
  const [rupees, setRupees] = useState(String(plan.price_minor / 100));
  const [reason, setReason] = useState("");
  const minor = Math.round(Number(rupees) * 100);
  const valid = Number.isFinite(minor) && minor > 0 && reason.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            propose.mutate(
              { price_minor: minor, reason: reason.trim() },
              {
                onSuccess: () => {
                  toast.success("Price change proposed", {
                    description: "It applies once someone else approves it.",
                  });
                  onClose();
                },
                onError: (error) => toast.error(errorMessage(error)),
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>New price for {plan.name}</DialogTitle>
            <DialogDescription>
              Including GST. Someone else with plans permission must approve it before learners see
              it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-price`}>Price in rupees</Label>
            <Input
              id={`${id}-price`}
              inputMode="decimal"
              value={rupees}
              onChange={(e) => setRupees(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-reason`}>Reason</Label>
            <Textarea
              id={`${id}-reason`}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="For example: price agreed in the pricing review on 12 January."
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!valid || propose.isPending}>
              {propose.isPending && <Spinner label="Proposing" />}
              Propose price
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Rule = { limit: number; per: (typeof PERIODS)[number]; by_scope?: boolean };

function EditDialog({ plan, onClose }: { plan: PlanAdmin; onClose: () => void }) {
  const id = useId();
  const update = useUpdatePlan(plan.code);
  const [name, setName] = useState(plan.name);
  const [summary, setSummary] = useState(plan.summary);
  const [features, setFeatures] = useState(plan.features.join("\n"));
  const [rules, setRules] = useState<Record<string, Rule>>(
    plan.raw_allowances as Record<string, Rule>,
  );
  const [refundDays, setRefundDays] = useState(plan.refund_days);
  const [active, setActive] = useState(plan.active);
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate(
              {
                name,
                summary,
                features: features
                  .split("\n")
                  .map((f) => f.trim())
                  .filter(Boolean),
                allowances: Object.fromEntries(
                  Object.entries(rules).map(([k, r]) => [
                    k,
                    { ...r, by_scope: r.by_scope ?? false },
                  ]),
                ),
                refund_days: refundDays,
                active,
                reason: reason.trim(),
              },
              {
                onSuccess: () => {
                  toast.success("Plan saved");
                  onClose();
                },
                onError: (error) => toast.error(errorMessage(error)),
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit {plan.name}</DialogTitle>
            <DialogDescription>Learners see changes within a few minutes.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-summary`}>Summary</Label>
            <Input
              id={`${id}-summary`}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-features`}>What it includes (one per line)</Label>
            <Textarea
              id={`${id}-features`}
              rows={5}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Limits</legend>
            {Object.entries(rules).map(([kind, rule]) => (
              <div key={kind} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-40 font-mono text-xs">{kind}</span>
                <Input
                  aria-label={`${kind} limit`}
                  type="number"
                  min={0}
                  className="h-8 w-24"
                  value={rule.limit}
                  onChange={(e) =>
                    setRules({ ...rules, [kind]: { ...rule, limit: Number(e.target.value) } })
                  }
                />
                <select
                  aria-label={`${kind} period`}
                  className="h-8 rounded-md border bg-card px-2"
                  value={rule.per}
                  onChange={(e) =>
                    setRules({ ...rules, [kind]: { ...rule, per: e.target.value as Rule["per"] } })
                  }
                >
                  {PERIODS.map((p) => (
                    <option key={p} value={p}>
                      per {p}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-refund`}>Refund window (days)</Label>
              <Input
                id={`${id}-refund`}
                type="number"
                min={0}
                max={30}
                className="w-24"
                value={refundDays}
                onChange={(e) => setRefundDays(Number(e.target.value))}
              />
            </div>
            <label className="flex items-center gap-2 self-end text-sm">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              On sale
            </label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-reason`}>Reason (kept in the audit log)</Label>
            <Textarea
              id={`${id}-reason`}
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={reason.trim().length < 3 || update.isPending}>
              {update.isPending && <Spinner label="Saving" />}
              Save plan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
