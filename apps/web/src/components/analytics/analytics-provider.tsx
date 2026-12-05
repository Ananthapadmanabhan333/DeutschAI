"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAnalyticsConsent } from "@/lib/api/analytics";
import { featureOf, setAnalyticsConsent, track } from "@/lib/analytics";

/** Applies the learner's saved choice and records which area of the app they open. */
export function AnalyticsTracker() {
  const consent = useAnalyticsConsent();
  const decided = consent.data ? consent.data.granted : undefined;
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (decided !== undefined) setAnalyticsConsent(decided ?? null);
  }, [decided]);

  useEffect(() => {
    const feature = featureOf(pathname);
    if (decided === false || !feature || feature === last.current) return;
    last.current = feature;
    track("feature_opened", { feature });
  }, [pathname, decided]);

  return null;
}
