/**
 * The mobile screen for a path the server sends (recommendations, notification links). The
 * server uses the web app's paths; most match, a few are named differently here. Only paths
 * inside the app are accepted: anything else returns null.
 */
const RENAMED: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/lessons\/([\w-]+)$/, (m) => `/lesson/${m[1]}`],
  [/^\/courses\/([\w-]+)$/, (m) => `/course/${m[1]}`],
  [/^\/exams\/papers\/([\w-]+)$/, (m) => `/exams/paper/${m[1]}`],
  [/^\/exams\/attempts\/([\w-]+)$/, (m) => `/exams/attempt/${m[1]}`],
  [/^\/tutor(\/.*)?$/, () => "/tutor"],
  [/^\/settings$/, () => "/edit-profile"],
  [/^\/dashboard$/, () => "/"],
  // Billing notifications: the plan screen (buying happens on the web for now).
  [/^\/account\/billing$/, () => "/plan"],
  [/^\/plans$/, () => "/plan"],
];

export function appRoute(href: unknown): string | null {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return null;
  const path = href.split(/[?#]/)[0] ?? "/";
  if (!/^\/[a-z0-9/_-]*$/i.test(path)) return null;
  for (const [pattern, to] of RENAMED) {
    const m = path.match(pattern);
    if (m) return to(m);
  }
  return path;
}
