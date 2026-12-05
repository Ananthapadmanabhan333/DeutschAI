"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { type Page, type Schemas, request } from "./admin-api";

/** Closed beta (docs/LAUNCH.md): invite codes and the feedback queue. */

export type Invite = Schemas["InviteOut"];
export type InviteCreated = Schemas["InviteCreatedOut"];
export type InviteIn = Schemas["InviteIn"];
export type Feedback = Schemas["FeedbackOut"];
export type FeedbackStatus = Feedback["status"];
export type FeedbackKind = Feedback["kind"];

export const INVITE_STATUS_NAMES: Record<Invite["status"], string> = {
  active: "Active",
  expired: "Expired",
  used_up: "Used up",
  revoked: "Revoked",
};

export const FEEDBACK_STATUS_NAMES: Record<FeedbackStatus, string> = {
  new: "New",
  in_review: "In review",
  resolved: "Resolved",
  not_actionable: "Not actionable",
};

export const FEEDBACK_KIND_NAMES: Record<FeedbackKind, string> = {
  bug: "Something doesn't work",
  content: "Content mistake",
  idea: "Idea",
  other: "Other",
};

export function useInvites() {
  return useQuery({
    queryKey: ["beta", "invites"],
    queryFn: () => request<Invite[]>("GET", "/v1/admin/invites"),
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: InviteIn) => request<InviteCreated>("POST", "/v1/admin/invites", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["beta", "invites"] }),
  });
}

export function useRevokeInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      request<Invite>(
        "POST",
        `/v1/admin/invites/${id}/revoke?reason=${encodeURIComponent(reason)}`,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["beta", "invites"] }),
  });
}

export function useFeedbackCounts(enabled = true) {
  return useQuery({
    queryKey: ["beta", "feedback", "counts"],
    queryFn: () => request<Schemas["FeedbackCounts"]>("GET", "/v1/admin/feedback/counts"),
    enabled,
    refetchInterval: 60_000,
  });
}

export function useFeedbackQueue(status: string, kind: string) {
  const search = new URLSearchParams({ limit: "50" });
  if (status) search.set("status", status);
  if (kind) search.set("kind", kind);
  return useQuery({
    queryKey: ["beta", "feedback", status, kind],
    queryFn: () => request<Page<Feedback>>("GET", `/v1/admin/feedback?${search}`),
  });
}

export function useTriageFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Schemas["FeedbackTriageIn"]) =>
      request<Feedback>("PATCH", `/v1/admin/feedback/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["beta", "feedback"] }),
  });
}
