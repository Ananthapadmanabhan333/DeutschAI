import { z } from "zod";

/** Turns Supabase Auth errors into messages that say what happened and what to do. */
export function authErrorMessage(error: { message?: string; code?: string; status?: number }) {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "That email and password don't match. Check them, or reset your password.";
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered")
  ) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (code === "weak_password" || message.includes("password should")) {
    return "Choose a stronger password: at least 8 characters.";
  }
  if (code === "email_not_confirmed") {
    return "Confirm your email first. Open the link we sent you, then sign in.";
  }
  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    error.status === 429
  ) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  if (code === "same_password") {
    return "Choose a password you haven't used for this account.";
  }
  if (message.includes("fetch") || message.includes("network")) {
    return "Can't reach the sign-in service. Check your connection and try again.";
  }
  return error.message || "Something went wrong. Try again.";
}

/** Only allow redirects to paths inside this app, never to another site. */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}

export const MIN_PASSWORD = 8;
const email = z.string().trim().pipe(z.email("Enter an email address like name@example.com."));
const newPassword = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`)
  .max(72, "Use 72 characters or fewer.");

/** Form rules for the auth screens, shared by web and mobile. */
export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export const signUpSchema = z.object({ email, password: newPassword });
export const forgotPasswordSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "The passwords don't match.",
  });

/** The first error message for each field, or null when the values are valid. */
export function fieldErrors(schema: z.ZodType, values: unknown): Record<string, string> | null {
  const result = schema.safeParse(values);
  if (result.success) return null;
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}
