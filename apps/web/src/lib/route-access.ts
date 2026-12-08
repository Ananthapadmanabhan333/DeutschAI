/** Which paths need a signed-in user, and which are only for signed-out visitors. */
// Every page under app/(app) needs a session (route-access.test.ts checks the list against
// the folders), plus onboarding and setting a new password.
export const APP_SECTIONS = [
  "/academy",
  "/account",
  "/achievements",
  "/checkout",
  "/courses",
  "/dashboard",
  "/exams",
  "/grammar",
  "/history",
  "/lab",
  "/lessons",
  "/listening",
  "/mistakes",
  "/notifications",
  "/plans",
  "/practice",
  "/progress",
  "/review",
  "/settings",
  "/speaking",
  "/tutor",
  "/vocabulary",
  "/world",
  "/writing",
];
const PROTECTED = [...APP_SECTIONS, "/onboarding", "/reset-password"];
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up", "/forgot-password"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

export type Access = "protected" | "signed-out-only" | "public";

export function routeAccess(path: string): Access {
  if (matches(path, PROTECTED)) return "protected";
  if (matches(path, SIGNED_OUT_ONLY)) return "signed-out-only";
  return "public";
}
