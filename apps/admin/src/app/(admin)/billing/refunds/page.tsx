"use client";

import { formatDate, formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { can, useMe } from "@/lib/admin-api";
import {
  type RefundAdmin,
  type RefundStatus,
  inr,
  useDecideRefund,
  useRefundQueue,
} from "@/lib/billing-api";

const FILTERS: { value: RefundStatus | ""; label: string }[] = [
  { value: "requested", label: "Waiting" },
  { value: "processing", label: "In progress" },
  { value: "refunded", label: "Refunded" },
  { value: "rejected", label: "Declined" },
];

/** Refund requests outside a plan's automatic window (PRD SUB-FR-10): support decides. */
export default function RefundsPage() {
  const me = useMe();
  const [status, setStatus] = useState<RefundStatus | "">("requested");
  const queue = useRefundQueue(status);
  const manage = can(me.data, "billing:manage");
  return (
    <>
      <PageHeader
        title="Refunds"
        description="Requests outside a plan's refund window. Approving sends the money back through the payment provider; the learner is told either way."
      />
      <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            size="sm"
            variant={status === f.value ? "default" : "outline"}
            aria-pressed={status === f.value}
            onClick={() => setStatus(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {queue.isPending ? (
        <Skeleton className="h-48" />
      ) : queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
      ) : queue.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here.</p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {queue.data.map((r) => (
            <RefundRow key={r.id} refund={r} manage={manage && r.status === "requested"} />
          ))}
        </ul>
      )}
    </>
  );
}

function RefundRow({ refund, manage }: { refund: RefundAdmin; manage: boolean }) {
  const decide = useDecideRefund();
  const [decision, setDecision] = useState<boolean | null>(null);
  const p = refund.payment;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="space-y-1 text-sm">
        <p className="font-medium">
          {inr(refund.amount_minor)} · {p.description} · paid{" "}
          {formatDate(p.paid_at ?? p.created_at)}
        </p>
        <p>&ldquo;{refund.reason}&rdquo;</p>
        <p className="text-muted-foreground">
          Asked {formatRelative(refund.created_at)} ·{" "}
          <Link href={`/users/${refund.user_id}`} className="underline underline-offset-4">
            Learner
          </Link>
          {refund.note && ` · Note: ${refund.note}`}
        </p>
      </div>
      {manage && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setDecision(true)}>
            Refund
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDecision(false)}>
            Decline
          </Button>
        </div>
      )}
      <ReasonDialog
        open={decision !== null}
        onOpenChange={(open) => !open && setDecision(null)}
        busy={decide.isPending}
        destructive={decision === true}
        title={decision ? `Refund ${inr(refund.amount_minor)}?` : "Decline this request?"}
        description={
          decision
            ? "The money goes back through the provider and what it bought ends now. Your note is sent to the learner."
            : "Your note is sent to the learner as the reply, so write it to them."
        }
        confirmLabel={decision ? "Refund" : "Decline"}
        onConfirm={(note) =>
          decide.mutate(
            { id: refund.id, approve: decision === true, note },
            {
              onSuccess: () => {
                setDecision(null);
                toast.success(decision ? "Refunded" : "Declined");
              },
              onError: (error) => toast.error(errorMessage(error)),
            },
          )
        }
      />
    </li>
  );
}
