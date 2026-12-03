"use client";

import { AlertTriangleIcon, RotateCwIcon } from "lucide-react";

import { Button } from "./button";
import { ApiError } from "@deutschai/api-client";
import { cn } from "./utils";

interface ErrorStateProps {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

/** Shown when data fails to load. Says what failed, offers a retry, and shows a reference. */
export function ErrorState({
  title = "This didn't load",
  error,
  onRetry,
  retrying,
  className,
}: ErrorStateProps) {
  const reference = error instanceof ApiError ? error.correlationId : null;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-5 py-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
        <div className="space-y-1">
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
          {reference && (
            <p className="text-xs text-muted-foreground">
              Reference: <span className="select-all">{reference}</span>
            </p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          <RotateCwIcon aria-hidden className={cn(retrying && "animate-spin")} />
          Try again
        </Button>
      )}
    </div>
  );
}
