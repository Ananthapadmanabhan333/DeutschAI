import type { ReactNode } from "react";

import { LogoMark } from "@/components/brand/logo";

/** Heading and body for an auth form, inside the auth layout's card. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full max-w-sm">
      <LogoMark className="size-9" />
      <h1 className="mt-5 text-[2rem] leading-tight font-semibold">{title}</h1>
      {description && <p className="mt-2 text-muted-foreground">{description}</p>}
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-8 border-t pt-6 text-sm text-muted-foreground">{footer}</div>}
    </div>
  );
}
