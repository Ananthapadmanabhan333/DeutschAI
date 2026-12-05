import { isOlderVersion } from "@deutschai/domain";
import { unwrap } from "@deutschai/api-client";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";

import { api } from "./api";

export const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

/** What the API says before sign-in: the oldest supported app and the feature switches. */
function useAppConfig() {
  return useQuery({
    queryKey: ["app-config"],
    queryFn: () => {
      if (!api) throw new Error("No API");
      return unwrap(api.GET("/v1/app-config"));
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Whether this app is older than the oldest version the API supports (PRD PLT-FR-10).
 * Unknown (offline, or the check failed) counts as supported. */
export function useUpdateRequired(): boolean {
  const config = useAppConfig();
  return config.data ? isOlderVersion(APP_VERSION, config.data.min_supported_version) : false;
}

/** Whether the team paused a feature in the console (docs/OPERATIONS.md). Unknown: not paused. */
export function useFeaturePaused(feature: "tutor" | "writing" | "speaking"): boolean {
  return useAppConfig().data?.features[feature] === false;
}
