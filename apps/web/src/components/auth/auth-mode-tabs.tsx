"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * Pill switcher between Sign in and Create account that preserves `route` and `next` query
 * parameters as learners move between the two pages.
 */
export function AuthModeTabs({ active }: { active: "sign-in" | "sign-up" }) {
  const params = useSearchParams();
  const preserved = new URLSearchParams();
  const route = params.get("route");
  const next = params.get("next");
  if (route) preserved.set("route", route);
  if (next) preserved.set("next", next);
  const query = preserved.toString();
  const suffix = query ? `?${query}` : "";

  return (
    <nav
      aria-label="Account access"
      className="mb-7 grid grid-cols-2 rounded-full border border-border bg-muted/70 p-1"
    >
      <Link
        href={`/sign-in${suffix}`}
        aria-current={active === "sign-in" ? "page" : undefined}
        className={cn(
          "rounded-full py-2 text-center text-sm font-medium transition-all duration-200",
          active === "sign-in"
            ? "bg-card text-foreground shadow-card ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        Sign in
      </Link>
      <Link
        href={`/sign-up${suffix}`}
        aria-current={active === "sign-up" ? "page" : undefined}
        className={cn(
          "rounded-full py-2 text-center text-sm font-medium transition-all duration-200",
          active === "sign-up"
            ? "bg-card text-foreground shadow-card ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        Create account
      </Link>
    </nav>
  );
}
