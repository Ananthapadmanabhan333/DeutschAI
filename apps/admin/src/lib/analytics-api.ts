"use client";

import { useQuery } from "@tanstack/react-query";

import { type Schemas, request } from "./admin-api";

/** Launch KPIs and the metrics dictionary (docs/ANALYTICS.md). Opening the dashboard is
 * recorded in the audit log. */

export type Dashboard = Schemas["Dashboard"];
export type MetricValue = Schemas["MetricValue"];
export type MetricDefinition = Schemas["MetricDefinition"];

export function useDashboard(days: number) {
  return useQuery({
    queryKey: ["analytics", "dashboard", days],
    queryFn: () => request<Dashboard>("GET", `/v1/admin/analytics/dashboard?days=${days}`),
    // Each load is a recorded view: load once, refresh only on request.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useMetricDefinitions() {
  return useQuery({
    queryKey: ["analytics", "metrics"],
    queryFn: () => request<MetricDefinition[]>("GET", "/v1/admin/analytics/metrics"),
    staleTime: Infinity,
  });
}

/** A metric value in its unit: "42.5%", "3.1 per 1,000", "ρ 0.72", "$0.0410". */
export function formatValue(unit: MetricDefinition["unit"], value: number): string {
  switch (unit) {
    case "percent":
      return `${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`;
    case "per_1000":
      return `${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })} per 1,000`;
    case "rho":
      return `ρ ${value.toFixed(2)}`;
    case "usd":
      return `$${value.toFixed(4)}`;
    case "months":
      return `${value} months`;
    default:
      return value.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  }
}

/** The target in words: "≥ 20%" or "≤ 5 per 1,000". */
export function formatTarget(m: MetricDefinition, target: number | null | undefined): string {
  if (target === null || target === undefined) return "–";
  return `${m.better === "higher" ? "≥" : "≤"} ${formatValue(m.unit, target)}`;
}
