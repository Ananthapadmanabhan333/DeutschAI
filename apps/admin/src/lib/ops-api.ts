"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { type Page, type Schemas, request } from "./admin-api";

/** Staff operations (docs/OPERATIONS.md): users and support, AI reports, runtime settings,
 * the audit log and AI usage. */

export type UserRow = Schemas["AdminUserRow"];
export type AdminUser = Schemas["AdminUserOut"];
export type SupportOverview = Schemas["SupportOverview"];
export type Report = Schemas["ReportOut"];
export type ReportStatus = Report["status"];
export type ConfigItem = Schemas["ConfigItemOut"];
export type AuditEvent = Schemas["AuditEventOut"];
export type Usage = Schemas["UsageOut"];
export type Role = AdminUser["roles"][number];

export const ROLE_NAMES: Record<Role, string> = {
  content_editor: "Content editor",
  content_reviewer: "Content reviewer",
  support: "Support",
  examiner: "Examiner",
  ai_quality_reviewer: "AI-quality reviewer",
  product_analyst: "Product analyst",
  finance: "Finance",
  admin: "Administrator",
};

function qs(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") search.set(k, String(v));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

// --- users and support -------------------------------------------------------------------------

export function useFindUsers(q: string, role: string, enabled = true) {
  return useQuery({
    queryKey: ["ops", "users", q, role],
    queryFn: () => request<Page<UserRow>>("GET", `/v1/admin/users${qs({ q, role, limit: 50 })}`),
    enabled,
  });
}

export function useAdminUser(id: string) {
  return useQuery({
    queryKey: ["ops", "user", id],
    queryFn: () => request<AdminUser>("GET", `/v1/admin/users/${id}`),
  });
}

/** Opening this is recorded in the audit log. */
export function useSupportOverview(id: string, enabled = true) {
  return useQuery({
    queryKey: ["ops", "support", id],
    queryFn: () => request<SupportOverview>("GET", `/v1/admin/support/users/${id}`),
    enabled,
    // Each load is a recorded view: load once, refresh only on request.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

function useUserAction<T>(id: string, fn: (vars: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["ops", "user", id] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "users"] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "audit"] });
    },
  });
}

export function useSetRole(id: string) {
  return useUserAction(
    id,
    ({ role, grant, reason }: { role: Role; grant: boolean; reason: string }) =>
      request(grant ? "PUT" : "DELETE", `/v1/admin/users/${id}/roles/${role}${qs({ reason })}`),
  );
}

export function useSetStatus(id: string) {
  return useUserAction(id, (body: { status: AdminUser["status"]; reason: string }) =>
    request<AdminUser>("PATCH", `/v1/admin/users/${id}/status`, body),
  );
}

/** Downloads everything stored about the learner as a JSON file (recorded with the reason). */
export async function exportUserData(id: string, reason: string): Promise<void> {
  const data = await request<unknown>("POST", `/v1/admin/support/users/${id}/export`, { reason });
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `deutschai-${id}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Deletes the learner's account on their request (recorded with the reason; can't be undone). */
export function useDeleteAccount(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      request<void>("POST", `/v1/admin/support/users/${id}/delete`, {
        reason,
        confirm_user_id: id,
      }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["ops", "user", id] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "users"] });
      void queryClient.invalidateQueries({ queryKey: ["ops", "audit"] });
    },
  });
}

// --- AI reports ------------------------------------------------------------------------------

export function useReportCounts(enabled = true) {
  return useQuery({
    queryKey: ["ops", "reports", "counts"],
    queryFn: () => request<Schemas["QueueCounts"]>("GET", "/v1/admin/quality/reports/counts"),
    enabled,
    refetchInterval: 60_000,
  });
}

export function useReports(status: string, feature: string) {
  return useQuery({
    queryKey: ["ops", "reports", status, feature],
    queryFn: () =>
      request<Page<Report>>(
        "GET",
        `/v1/admin/quality/reports${qs({ status, feature, limit: 50 })}`,
      ),
  });
}

export function useReport(id: string) {
  return useQuery({
    queryKey: ["ops", "report", id],
    queryFn: () => request<Report>("GET", `/v1/admin/quality/reports/${id}`),
  });
}

function useReportAction<T>(id: string, fn: (vars: T) => Promise<Report>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (report) => {
      queryClient.setQueryData(["ops", "report", id], report);
      void queryClient.invalidateQueries({ queryKey: ["ops", "reports"] });
    },
  });
}

export function useTriage(id: string) {
  return useReportAction(id, (body: Schemas["TriageIn"]) =>
    request<Report>("PATCH", `/v1/admin/quality/reports/${id}`, body),
  );
}

export function useReply(id: string) {
  return useReportAction(id, (text: string) =>
    request<Report>("POST", `/v1/admin/quality/reports/${id}/reply`, { text }),
  );
}

// --- runtime settings ---------------------------------------------------------------------------

export function useConfig() {
  return useQuery({
    queryKey: ["ops", "config"],
    queryFn: () => request<ConfigItem[]>("GET", "/v1/admin/config"),
  });
}

export function useSetConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value, reason }: { key: string; value: unknown; reason: string }) =>
      value === null
        ? request<ConfigItem[]>("DELETE", `/v1/admin/config/${key}${qs({ reason })}`)
        : request<ConfigItem[]>("PUT", `/v1/admin/config/${key}`, { value, reason }),
    onSuccess: (items) => queryClient.setQueryData(["ops", "config"], items),
  });
}

// --- audit log and AI usage ---------------------------------------------------------------------

export function useAudit(filters: { actor?: string; target?: string; action?: string }) {
  return useQuery({
    queryKey: ["ops", "audit", filters],
    queryFn: () =>
      request<Page<AuditEvent>>("GET", `/v1/admin/audit${qs({ ...filters, limit: 100 })}`),
  });
}

export function useUsage(days: number, groupBy: string) {
  return useQuery({
    queryKey: ["ops", "usage", days, groupBy],
    queryFn: () => request<Usage>("GET", `/v1/admin/ai/usage${qs({ days, group_by: groupBy })}`),
  });
}
