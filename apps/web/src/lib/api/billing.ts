"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import type { Schemas } from "./queries";

/** Plans, the learner's plan and usage, checkout, cancellation and refunds (docs/BILLING.md). */

export type Plan = Schemas["PlanOut"];
export type Account = Schemas["AccountOut"];
export type Meter = Schemas["MeterOut"];
export type Payment = Schemas["PaymentOut"];
export type Checkout = Schemas["CheckoutOut"];
export type Refund = Schemas["RefundOut"];

export const billingKeys = {
  plans: ["billing", "plans"] as const,
  states: ["billing", "states"] as const,
  account: ["billing", "account"] as const,
  payments: ["billing", "payments"] as const,
  checkout: (id: string) => ["billing", "checkout", id] as const,
};

export function usePlans() {
  return useQuery({
    queryKey: billingKeys.plans,
    queryFn: () => unwrap(browserApi().GET("/v1/billing/plans")),
    staleTime: 5 * 60_000,
  });
}

export function useStates() {
  return useQuery({
    queryKey: billingKeys.states,
    queryFn: () => unwrap(browserApi().GET("/v1/billing/states")),
    staleTime: Infinity,
  });
}

export function useAccount() {
  return useQuery({
    queryKey: billingKeys.account,
    queryFn: () => unwrap(browserApi().GET("/v1/billing/account")),
  });
}

export function usePayments() {
  return useQuery({
    queryKey: billingKeys.payments,
    queryFn: () =>
      unwrap(browserApi().GET("/v1/billing/payments", { params: { query: { limit: 50 } } })),
  });
}

export function useCheckout(id: string) {
  return useQuery({
    queryKey: billingKeys.checkout(id),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/billing/checkouts/{checkout_id}", {
          params: { path: { checkout_id: id } },
        }),
      ),
  });
}

function useRefreshBilling() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["billing"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };
}

export function useStartCheckout() {
  return useMutation({
    mutationFn: (body: Schemas["CheckoutIn"]) =>
      unwrap(browserApi().POST("/v1/billing/checkouts", { body })),
  });
}

export function useCompleteSandbox(id: string) {
  const refresh = useRefreshBilling();
  return useMutation({
    mutationFn: (outcome: "paid" | "failed") =>
      unwrap(
        browserApi().POST("/v1/billing/sandbox/checkouts/{checkout_id}/complete", {
          params: { path: { checkout_id: id } },
          body: { outcome },
        }),
      ),
    onSuccess: refresh,
  });
}

export function useConfirmRazorpay(id: string) {
  const refresh = useRefreshBilling();
  return useMutation({
    mutationFn: (body: Schemas["RazorpayConfirmIn"]) =>
      unwrap(
        browserApi().POST("/v1/billing/checkouts/{checkout_id}/razorpay-confirm", {
          params: { path: { checkout_id: id } },
          body,
        }),
      ),
    onSuccess: refresh,
  });
}

export function useCancelPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(browserApi().POST("/v1/billing/subscription/cancel")),
    onSuccess: (account) => {
      queryClient.setQueryData(billingKeys.account, account);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useRequestRefund() {
  const refresh = useRefreshBilling();
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      unwrap(
        browserApi().POST("/v1/billing/payments/{payment_id}/refund", {
          params: { path: { payment_id: paymentId } },
          body: { reason },
        }),
      ),
    onSuccess: refresh,
  });
}

/** Opens an invoice (a printable page) in a new tab; it needs the session, so it's fetched. */
export async function openInvoice(invoiceId: string): Promise<void> {
  const win = window.open("", "_blank");
  const result = await browserApi().GET("/v1/billing/invoices/{invoice_id}", {
    params: { path: { invoice_id: invoiceId } },
    parseAs: "text",
  });
  if (!result.response.ok || typeof result.data !== "string") {
    win?.close();
    throw new Error("The invoice didn't load. Try again.");
  }
  const url = URL.createObjectURL(new Blob([result.data], { type: "text/html" }));
  if (win) win.location.href = url;
  else window.location.href = url;
}
