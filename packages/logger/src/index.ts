/**
 * Structured logger shared by the TypeScript apps.
 *
 * Emits one JSON object per line (or a readable line in "pretty" mode) with the same core
 * fields as the backend's structlog output: timestamp, level, event, service, environment.
 * Values under sensitive keys are redacted before anything is written.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(event: string, fields?: LogFields): void;
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}

export interface LoggerOptions {
  service: string;
  environment: string;
  level?: LogLevel;
  format?: "json" | "pretty";
  /** Where lines go. Defaults to the console method matching the level. */
  sink?: (level: LogLevel, line: string) => void;
  /** Clock for tests. */
  now?: () => Date;
}

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export const SENSITIVE_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "password",
  "secret",
  "token",
  "access_token",
  "refresh_token",
  "api_key",
  "phone",
  "email",
]);
export const REDACTED = "[REDACTED]";

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    out[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? REDACTED : redact(inner, depth + 1);
  }
  return out;
}

const defaultSink = (level: LogLevel, line: string): void => {
  const method = level === "debug" ? "debug" : level;
  console[method](line);
};

export function createLogger(options: LoggerOptions, bound: LogFields = {}): Logger {
  const minimum = LEVEL_ORDER[options.level ?? "info"];
  const sink = options.sink ?? defaultSink;
  const now = options.now ?? (() => new Date());

  const write = (level: LogLevel, event: string, fields: LogFields = {}): void => {
    if (LEVEL_ORDER[level] < minimum) return;
    const record = redact({
      timestamp: now().toISOString(),
      level,
      event,
      service: options.service,
      environment: options.environment,
      ...bound,
      ...fields,
    }) as LogFields;
    if (options.format === "pretty") {
      const { timestamp, level: lvl, event: evt, ...rest } = record;
      const extras = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
      sink(level, `${String(timestamp)} ${String(lvl).toUpperCase()} ${String(evt)}${extras}`);
    } else {
      sink(level, JSON.stringify(record));
    }
  };

  return {
    debug: (event, fields) => write("debug", event, fields),
    info: (event, fields) => write("info", event, fields),
    warn: (event, fields) => write("warn", event, fields),
    error: (event, fields) => write("error", event, fields),
    child: (fields) => createLogger(options, { ...bound, ...fields }),
  };
}
