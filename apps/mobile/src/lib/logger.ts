import { createLogger } from "@deutschai/logger";

/** App logger: readable lines in development, JSON in release builds. */
export const logger = createLogger({
  service: "deutschai-mobile",
  environment: __DEV__ ? "local" : "production",
  level: __DEV__ ? "debug" : "info",
  format: __DEV__ ? "pretty" : "json",
});
