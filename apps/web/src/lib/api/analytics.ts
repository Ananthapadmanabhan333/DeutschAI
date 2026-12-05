"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import type { Schemas } from "./queries";

/** Product-event consent and the weekly summary (docs/ANALYTICS.md). */

export type WeeklySummary = Schemas["WeeklySummaryOut"];
export type AnalyticsConsent = Schemas["AnalyticsConsentOut"];

export const analyticsKeys = {
  consent: ["analytics", "consent"] as const,
  week: (which: "last" | "current") => ["weekly-summary", which] as const,
};

export function useAnalyticsConsent() {
  return useQuery({
    queryKey: analyticsKeys.consent,
    queryFn: () => unwrap(browserApi().GET("/v1/me/analytics-consent")),
    staleTime: 10 * 60_000,
  });
}

export function useSetAnalyticsConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (granted: boolean) =>
      unwrap(browserApi().PUT("/v1/me/analytics-consent", { body: { granted } })),
    onSuccess: (consent) => queryClient.setQueryData(analyticsKeys.consent, consent),
  });
}

export function useWeeklySummary(which: "last" | "current") {
  return useQuery({
    queryKey: analyticsKeys.week(which),
    queryFn: () =>
      unwrap(browserApi().GET("/v1/me/weekly-summary", { params: { query: { week: which } } })),
  });
}
