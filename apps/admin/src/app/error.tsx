"use client";

import { RotateCwIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@deutschai/ui/button";

import { reportError } from "@/lib/error-tracking";

/** Shown when a page crashes while rendering; the error is reported when tracking is on. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => reportError(error), [error]);
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">This page stopped working</h1>
        <p className="text-muted-foreground">Try again, or go back to the start.</p>
        {error.digest && <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>}
      </div>
      <div className="flex gap-3">
        <Button onClick={reset}>
          <RotateCwIcon aria-hidden />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Start</Link>
        </Button>
      </div>
    </main>
  );
}
