import { describe, expect, it } from "vitest";

import {
  authErrorMessage,
  fieldErrors,
  newPasswordSchema,
  safeNextPath,
  signUpSchema,
} from "./auth.ts";

describe("authErrorMessage", () => {
  it.each([
    [{ code: "invalid_credentials" }, "don't match"],
    [{ code: "user_already_exists" }, "already exists"],
    [{ code: "weak_password" }, "stronger password"],
    [{ code: "email_not_confirmed" }, "Confirm your email"],
    [{ status: 429 }, "Too many attempts"],
    [{ message: "Failed to fetch" }, "Can't reach"],
  ])("explains %o", (error, expected) => {
    expect(authErrorMessage(error)).toContain(expected);
  });

  it("falls back to the service message", () => {
    expect(authErrorMessage({ message: "Signups not allowed" })).toBe("Signups not allowed");
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/mistakes?category=case", "/mistakes?category=case"],
    [null, "/dashboard"],
    ["https://evil.example", "/dashboard"],
    ["//evil.example", "/dashboard"],
    ["/\\evil.example", "/dashboard"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("auth form rules", () => {
  it("reports one message per field", () => {
    expect(fieldErrors(signUpSchema, { email: "nope", password: "short" })).toEqual({
      email: "Enter an email address like name@example.com.",
      password: "Use at least 8 characters.",
    });
    expect(fieldErrors(signUpSchema, { email: "a@b.test", password: "long-enough" })).toBeNull();
  });

  it("requires the repeated password to match", () => {
    expect(
      fieldErrors(newPasswordSchema, { password: "long-enough", confirm: "different!" }),
    ).toEqual({
      confirm: "The passwords don't match.",
    });
  });
});
