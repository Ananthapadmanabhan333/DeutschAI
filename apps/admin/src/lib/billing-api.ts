"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { type Page, type Schemas, request } from "./admin-api";

/** Plans and prices, refunds and one learner's billing (docs/BILLING.md). */

export type PlanAdmin = Schemas["PlanAdminOut"];
export type PlanUpdate = Schemas["PlanUpdate"];
export type PriceChange = Schemas["PriceChangeOut"];
export type StaffBilling = Schemas["StaffBillingOut"];
export type BillingPayment = Schemas["PaymentOut"];
export type BillingSubscription = Schemas["SubscriptionOut"];
export type RefundAdmin = Schemas["RefundAdminOut"];
export type RefundStatus = RefundAdmin["status"];

export function useUserBilling(id: string, enabled = true) {
  return useQuery({
    queryKey: ["billing", "user", id],
    queryFn: async () => ({
      billing: await request<StaffBilling>("GET", `/v1/admin/users/${id}/billing`),
      subscriptions: await request<Page<BillingSubscription>>(
        "GET",
        `/v1/admin/users/${id}/subscriptions`,
      ),
      payments: await request<Page<BillingPayment>>("GET", `/v1/admin/users/${id}/payments`),
    }),
    enabled,
  });
}

function useBillingAction<T, R = unknown>(fn: (vars: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["billing"] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "audit"] });
    },
  });
}

export function useGrant(userId: string) {
  return useBillingAction((body: Schemas["GrantIn"]) =>
    request("POST", `/v1/admin/users/${userId}/grants`, body),
  );
}

export function useRevokeGrant(userId: string) {
  return useBillingAction(({ grantId, reason }: { grantId: string; reason: string }) =>
    request(
      "DELETE",
      `/v1/admin/users/${userId}/grants/${grantId}?reason=${encodeURIComponent(reason)}`,
    ),
  );
}

export function useStaffRefund(userId: string) {
  return useBillingAction(({ paymentId, reason }: { paymentId: string; reason: string }) =>
    request("POST", `/v1/admin/users/${userId}/payments/${paymentId}/refund`, { reason }),
  );
}

export function useSandboxRenew() {
  return useBillingAction(
    ({ subscriptionId, outcome }: { subscriptionId: string; outcome: "paid" | "failed" }) =>
      request("POST", `/v1/admin/billing/sandbox/subscriptions/${subscriptionId}/renew`, {
        outcome,
      }),
  );
}

export function useAdminPlans() {
  return useQuery({
    queryKey: ["billing", "plans"],
    queryFn: () => request<PlanAdmin[]>("GET", "/v1/admin/billing/plans"),
  });
}

export function useUpdatePlan(code: string) {
  return useBillingAction((body: PlanUpdate) =>
    request<PlanAdmin>("PATCH", `/v1/admin/billing/plans/${code}`, body),
  );
}

export function useProposePrice(code: string) {
  return useBillingAction((body: Schemas["PriceChangeIn"]) =>
    request<PriceChange>("POST", `/v1/admin/billing/plans/${code}/price-changes`, body),
  );
}

export function useDecidePrice() {
  return useBillingAction(
    ({ id, decision, reason }: { id: string; decision: "approve" | "reject"; reason: string }) =>
      request<PriceChange>("POST", `/v1/admin/billing/price-changes/${id}/${decision}`, {
        reason,
      }),
  );
}

export function useRefundQueue(status: RefundStatus | "") {
  return useQuery({
    queryKey: ["billing", "refunds", status],
    queryFn: () =>
      request<RefundAdmin[]>(
        "GET",
        `/v1/admin/billing/refunds${status ? `?status=${status}` : ""}`,
      ),
  });
}

export function useDecideRefund() {
  return useBillingAction(({ id, approve, note }: { id: string; approve: boolean; note: string }) =>
    request("POST", `/v1/admin/billing/refunds/${id}/decide`, { approve, note }),
  );
}

/** "₹4,999.00" from paise (staff screens show paise). */
export function inr(minor: number): string {
  const rupees = (minor / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `₹${rupees}`;
}
