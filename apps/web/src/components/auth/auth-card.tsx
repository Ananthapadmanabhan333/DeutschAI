import { Suspense, type ReactNode } from "react";

import { LogoMark } from "@/components/brand/logo";
import { enterClass, enterDelay } from "@/lib/motion";

import { AuthModeTabs } from "./auth-mode-tabs";

/**
 * Heading, optional mode switcher, and body for an auth form, inside the auth folio card.
 */
export function AuthCard({
  title,
  description,
  mode,
  eyebrow,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  mode?: "sign-in" | "sign-up";
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full max-w-[24.5rem]">
      <div className={enterClass} style={enterDelay(0)}>
        {mode ? (
          <Suspense
            fallback={
              <div
                className="mb-7 h-10 rounded-full border border-border bg-muted/70"
                aria-hidden
              />
            }
          >
            <AuthModeTabs active={mode} />
          </Suspense>
        ) : (
          <div className="mb-5 flex items-center gap-2.5">
            <LogoMark className="size-8" />
            {eyebrow && (
              <span className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                {eyebrow}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          {mode && <LogoMark className="size-8 shrink-0 lg:hidden" />}
          <h1 className="text-[2rem] leading-[1.12] font-semibold sm:text-[2.125rem]">{title}</h1>
        </div>
        {description && (
          <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      <div className={`mt-7 ${enterClass}`} style={enterDelay(1)}>
        {children}
      </div>

      {footer && (
        <div
          className={`mt-7 border-t border-border/80 pt-5 text-center text-sm text-muted-foreground ${enterClass}`}
          style={enterDelay(2)}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
