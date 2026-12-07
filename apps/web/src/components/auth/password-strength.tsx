"use client";

import { MIN_PASSWORD } from "@deutschai/domain";
import { cn } from "@/lib/utils";

interface StrengthLevel {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
}

function evaluatePassword(password: string): StrengthLevel {
  if (!password) {
    return {
      score: 0,
      label: `At least ${MIN_PASSWORD} characters.`,
      barClass: "bg-border",
      textClass: "text-muted-foreground",
    };
  }

  if (password.length < MIN_PASSWORD) {
    const remaining = MIN_PASSWORD - password.length;
    return {
      score: 1,
      label: `${remaining} more ${remaining === 1 ? "character" : "characters"} needed.`,
      barClass: "bg-terracotta",
      textClass: "text-terracotta",
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const variety = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (password.length >= 12 && variety >= 3) {
    return {
      score: 4,
      label: "Strong password.",
      barClass: "bg-primary",
      textClass: "text-success",
    };
  }

  if (variety >= 2) {
    return {
      score: 3,
      label: "Good password.",
      barClass: "bg-success",
      textClass: "text-success",
    };
  }

  return {
    score: 2,
    label: "Meets the minimum — add a number or capital letter to make it stronger.",
    barClass: "bg-warning",
    textClass: "text-warning",
  };
}

/**
 * Calm, informative password readiness indicator. Never blocks submission beyond the real
 * 8-character rule; simply gives live feedback while typing.
 */
export function PasswordStrength({ password }: { password: string }) {
  const { score, label, barClass, textClass } = evaluatePassword(password);

  return (
    <div className="space-y-1.5 pt-1">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              "h-1 rounded-full transition-colors duration-200",
              segment <= score ? barClass : "bg-border",
            )}
          />
        ))}
      </div>
      <p className={cn("text-xs leading-normal transition-colors duration-200", textClass)}>
        {label}
      </p>
    </div>
  );
}
