export {
  forgotPasswordSchema as forgotSchema,
  MIN_PASSWORD,
  newPasswordSchema as resetSchema,
  signInSchema,
  signUpSchema,
} from "@deutschai/domain";

/** The icon inside an auth field, left of the text (the input gets `pl-10`). */
export const fieldIcon =
  "pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted-foreground";
