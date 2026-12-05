"use client";

import Link from "next/link";
import { planTerms, priceLine } from "@deutschai/domain";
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
import { errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Spinner } from "@deutschai/ui/spinner";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

import { track } from "@/lib/analytics";
import { type Plan, useStartCheckout, useStates } from "@/lib/api/billing";

import { openRazorpay } from "./razorpay";

const STATE_KEY = "deutschai.billing.state";

function savedState(): string {
  try {
    return localStorage.getItem(STATE_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Buying a plan or add-on: the learner confirms the price and terms and says which state they
 * live in (GST place of supply: CGST and SGST in the seller's state, IGST elsewhere). Payment
 * then happens with the provider: the sandbox page now, Razorpay Checkout once it is set up.
 */
export function BuyDialog({ plan, label }: { plan: Plan; label: string }) {
  const id = useId();
  const router = useRouter();
  const states = useStates();
  const start = useStartCheckout();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && !state) setState(savedState());
        if (next) track("plan_chosen", { plan_code: plan.code });
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button className="w-full">{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!state) return;
            try {
              localStorage.setItem(STATE_KEY, state);
            } catch {
              // Remembering the state is a convenience only.
            }
            start.mutate(
              { plan_code: plan.code, buyer_state: state },
              {
                onSuccess: (checkout) => {
                  const client = checkout.client as Record<string, unknown>;
                  if (checkout.provider === "razorpay") {
                    setOpen(false);
                    openRazorpay(checkout, client, router);
                  } else if (typeof client.url === "string") {
                    router.push(new URL(client.url).pathname);
                  }
                },
                onError: (error) => toast.error(errorMessage(error)),
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>{plan.name}</DialogTitle>
            <DialogDescription>{priceLine(plan)}, GST included.</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {planTerms(plan)
              .slice(1)
              .map((t) => (
                <li key={t}>{t}</li>
              ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Read the{" "}
            <Link href="/refunds" target="_blank" className="underline underline-offset-4">
              cancellation and refund terms
            </Link>{" "}
            and{" "}
            <Link href="/terms" target="_blank" className="underline underline-offset-4">
              terms of use
            </Link>{" "}
            before you pay.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-state`}>State you live in</Label>
            <Select value={state} onValueChange={setState}>
              <SelectTrigger id={`${id}-state`} className="w-full">
                <SelectValue placeholder={states.isPending ? "Loading…" : "Choose your state"} />
              </SelectTrigger>
              <SelectContent>
                {(states.data ?? []).map((s) => (
                  <SelectItem key={s.code} value={s.code}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              It decides how GST appears on your invoice. The price stays the same.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Not now
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!state || start.isPending}>
              {start.isPending && <Spinner label="Starting payment" />}
              Continue to payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
