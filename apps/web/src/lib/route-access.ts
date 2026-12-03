/** Which paths need a signed-in user, and which are only for signed-out visitors. */
const PROTECTED = [
  "/dashboard",
  "/courses",
  "/mistakes",
  "/notifications",
  "/settings",
  "/onboarding",
  "/reset-password",
];
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up", "/forgot-password"];

const matches = (path: string, prefixes: string[]) =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

export type Access = "protected" | "signed-out-only" | "public";

export function routeAccess(path: string): Access {
  if (matches(path, PROTECTED)) return "protected";
  if (matches(path, SIGNED_OUT_ONLY)) return "signed-out-only";
  return "public";
}
