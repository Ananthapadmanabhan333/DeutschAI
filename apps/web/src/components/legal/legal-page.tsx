import Link from "next/link";
import type { ReactNode } from "react";

/** When the drafts were written; change it with every edit to the wording. */
export const DRAFT_DATE = "6 December 2026";

export const LEGAL_PAGES = [
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms of use" },
  { href: "/refunds", label: "Cancellation and refunds" },
  { href: "/ai", label: "How DeutschAI uses AI" },
] as const;

/**
 * A legal page (docs/LAUNCH.md). Every page is a draft until a lawyer has reviewed it; the
 * banner says so, and details the company must supply appear as highlighted placeholders.
 */
export function LegalPage({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto w-full max-w-3xl">
      <div
        role="note"
        aria-label="Draft"
        className="mb-8 rounded-lg border border-warning/50 bg-warning/10 p-4 text-sm"
      >
        <p className="font-semibold">Draft, pending legal review</p>
        <p className="mt-1 text-muted-foreground">
          This text describes how DeutschAI works today, written by the team on {DRAFT_DATE}. It has
          not been reviewed by a lawyer and may change before launch. Highlighted text is a detail
          still to be supplied.
        </p>
      </div>
      <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{summary}</p>
      <div className="mt-10 space-y-8">{children}</div>
      <nav aria-label="Legal" className="mt-16 border-t pt-6 text-sm">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {LEGAL_PAGES.map((page) => (
            <li key={page.href}>
              <Link href={page.href} className="text-muted-foreground hover:text-foreground">
                {page.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      <div className="space-y-3 leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}

/** A detail the company still has to supply, such as its legal name or a contact. */
export function Placeholder({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-warning/25 px-1 text-foreground">[{children}]</mark>;
}
