"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@deutschai/ui/skeleton";

/**
 * The live pricing loads after the page: it needs the API client (with Supabase), which would
 * put the landing page over its JavaScript budget (scripts/check-bundle.mjs), and it sits far
 * below the first screen.
 */
export const PricingSection = dynamic(
  () => import("./pricing-preview").then((m) => m.PricingPreview),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 md:grid-cols-3" aria-busy="true">
        <span className="sr-only">Loading plans</span>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-80 rounded-xl" />
        ))}
      </div>
    ),
  },
);
