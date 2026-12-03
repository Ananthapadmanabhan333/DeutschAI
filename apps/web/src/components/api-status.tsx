import { getReadiness } from "@deutschai/api-client";
import { io } from "next/cache";
import { headers } from "next/headers";

import { createServerApi } from "@/lib/api";
import { logger } from "@/lib/logger";

const LABELS = {
  ok: "API ready",
  degraded: "API running, but a dependency is unavailable",
  unreachable: "API unreachable",
} as const;

/** Live check of the backend's /health/ready endpoint (rendered per request). */
export async function ApiStatus() {
  // Request-time only: the API client generates random request IDs, which must not run during
  // prerendering (Cache Components).
  await io();
  const requestId = (await headers()).get("x-request-id") ?? undefined;
  const readiness = await getReadiness(createServerApi(requestId));
  if (readiness.state !== "ok") {
    logger.warn("api.not_ready", { request_id: requestId, ...readiness });
  }
  return (
    <div data-testid="api-status" data-state={readiness.state}>
      <p className="font-medium">{LABELS[readiness.state]}</p>
      {Object.keys(readiness.checks).length > 0 && (
        <ul className="mt-2 text-sm">
          {Object.entries(readiness.checks).map(([name, state]) => (
            <li key={name}>
              {name}: {state}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
