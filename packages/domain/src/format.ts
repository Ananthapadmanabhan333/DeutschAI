type Unit = "year" | "month" | "week" | "day" | "hour" | "minute";

// Created on first use, not at import: Hermes (React Native on Android) has no
// Intl.RelativeTimeFormat, and a missing constructor must not break every importer.
let rtf: Intl.RelativeTimeFormat | null | undefined;
let dateFormat: Intl.DateTimeFormat | undefined;

/** The same English as Intl.RelativeTimeFormat("en", { numeric: "auto" }). */
export function relativeEnglish(value: number, unit: Unit): string {
  if (value === 0) return unit === "day" ? "today" : `this ${unit}`;
  if (Math.abs(value) === 1 && unit !== "hour" && unit !== "minute") {
    if (unit === "day") return value < 0 ? "yesterday" : "tomorrow";
    return `${value < 0 ? "last" : "next"} ${unit}`;
  }
  const n = Math.abs(value);
  const words = `${n} ${unit}${n === 1 ? "" : "s"}`;
  return value < 0 ? `${words} ago` : `in ${words}`;
}

function relative(value: number, unit: Unit): string {
  if (rtf === undefined) {
    rtf =
      typeof Intl.RelativeTimeFormat === "function"
        ? new Intl.RelativeTimeFormat("en", { numeric: "auto" })
        : null;
  }
  return rtf ? rtf.format(value, unit) : relativeEnglish(value, unit);
}

/** "3 hours ago", "yesterday", "in 5 days". */
export function formatRelative(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const units: [Unit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative(Math.round(seconds / size), unit);
  }
  return "just now";
}

export function formatDate(isoDate: string): string {
  dateFormat ??= new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return dateFormat.format(new Date(`${isoDate.slice(0, 10)}T00:00:00`));
}

/** Whole days from today until a date (negative if it has passed). */
export function daysUntil(isoDate: string, today = new Date()): number {
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - start) / 86_400_000);
}
