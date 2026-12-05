import { unwrap } from "@deutschai/api-client";
import { useMutation, useQuery } from "@tanstack/react-query";

import { api } from "./api";
import type { Schemas } from "./queries";

/** Deleting the account (docs/SECURITY.md, "Account deletion"). */

export type DeletionPreview = Schemas["DeletionPreviewOut"];

function client() {
  if (!api)
    throw new Error("The app isn't connected to the DeutschAI API. Set EXPO_PUBLIC_API_URL.");
  return api;
}

export function useDeletionPreview() {
  return useQuery({
    queryKey: ["me", "deletion"],
    queryFn: () => unwrap(client().GET("/v1/me/deletion")),
    staleTime: 0,
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => unwrap(client().POST("/v1/me/delete", { body: { confirm: "DELETE" } })),
  });
}
