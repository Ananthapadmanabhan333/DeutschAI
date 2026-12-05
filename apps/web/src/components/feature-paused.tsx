"use client";

import { PauseCircleIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { browserApi, unwrap } from "@/lib/api/client";

const NAMES = { tutor: "The AI tutor", writing: "Writing feedback", speaking: "Speaking" } as const;

/** Says up front when the team has paused a feature in the console (docs/OPERATIONS.md), so
 * nobody writes or records something that can't be checked right now. */
export function FeaturePaused({ feature }: { feature: keyof typeof NAMES }) {
  const config = useQuery({
    queryKey: ["app-config"],
    queryFn: () => unwrap(browserApi().GET("/v1/app-config")),
    staleTime: 30_000,
  });
  if (config.data?.features[feature] !== false) return null;
  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm"
    >
      <PauseCircleIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p>
        {NAMES[feature]} is paused for now and will be back soon. You can still read what you did
        before, and everything else works as usual.
      </p>
    </div>
  );
}
