import "server-only";

import { createLogger } from "@deutschai/logger";

import { readServerEnv } from "./env";

const env = readServerEnv();

/** Server-side structured logger; JSON lines on stdout, same fields as the backend. */
export const logger = createLogger({
  service: "deutschai-admin",
  environment: env.appEnv,
  level: env.logLevel,
  format: env.logFormat,
});
