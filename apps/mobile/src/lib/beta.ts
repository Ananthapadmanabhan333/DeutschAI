import { unwrap } from "@deutschai/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Platform } from "react-native";

import { api } from "./api";
import { APP_VERSION } from "./app-version";
import type { Schemas } from "./queries";

/** Closed beta: invite codes and in-app feedback (docs/LAUNCH.md). */

export type FeedbackKind = Schemas["FeedbackIn"]["kind"];

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string }[] = [
  { value: "bug", label: "Something doesn't work" },
  { value: "content", label: "A mistake in a lesson, exercise or recording" },
  { value: "idea", label: "An idea or suggestion" },
  { value: "other", label: "Something else" },
];

function client() {
  if (!api)
    throw new Error("The app isn't connected to the DeutschAI API. Set EXPO_PUBLIC_API_URL.");
  return api;
}

export function useRedeemInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => unwrap(client().POST("/v1/me/invite", { body: { code } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });
}

export function useSendFeedback() {
  return useMutation({
    mutationFn: ({ kind, message, page }: { kind: FeedbackKind; message: string; page?: string }) =>
      unwrap(
        client().POST("/v1/feedback", {
          body: {
            kind,
            message,
            page: page ?? null,
            app: Platform.OS === "ios" ? "ios" : "android",
            app_version: APP_VERSION,
          },
        }),
      ),
  });
}
