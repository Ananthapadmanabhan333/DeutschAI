"use client";

import { useEffect } from "react";

import { startErrorTracking } from "@/lib/error-tracking";

/** Starts error tracking after the first render, when it's configured (docs/LAUNCH.md). */
export function ErrorTracking() {
  useEffect(() => {
    void startErrorTracking();
  }, []);
  return null;
}
