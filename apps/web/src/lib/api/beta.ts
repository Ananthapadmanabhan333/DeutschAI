"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import { keys, type Schemas } from "./queries";

/** Closed beta: invite codes and in-app feedback (docs/LAUNCH.md). */

export type FeedbackIn = Schemas["FeedbackIn"];
export type FeedbackKind = FeedbackIn["kind"];

export function useRedeemInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => unwrap(browserApi().POST("/v1/me/invite", { body: { code } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useSendFeedback() {
  return useMutation({
    mutationFn: (body: FeedbackIn) => unwrap(browserApi().POST("/v1/feedback", { body })),
  });
}
