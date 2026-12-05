"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import type { Schemas } from "./queries";

/** Deleting the account (docs/SECURITY.md, "Account deletion"). */

export type DeletionPreview = Schemas["DeletionPreviewOut"];

export function useDeletionPreview(enabled: boolean) {
  return useQuery({
    queryKey: ["me", "deletion"],
    queryFn: () => unwrap(browserApi().GET("/v1/me/deletion")),
    enabled,
    staleTime: 0,
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => unwrap(browserApi().POST("/v1/me/delete", { body: { confirm: "DELETE" } })),
  });
}
