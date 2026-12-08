import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { LEGAL_PAGES } from "@/components/legal/legal-page";
import { landingSections } from "@/components/marketing/site-header";
import { creditedPhotos } from "@/lib/photos";

const groups = [
  { title: "DeutschAI", links: landingSections },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create account" },
    ],
  },
  { title: "Legal", links: LEGAL_PAGES },
];

/** The public pages' footer, on the emerald of the app's navigation column. */
export function SiteFooter() {
  const credits = creditedPhotos();
  return (
    <footer className="bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:gap-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <Logo onDark />
          <p className="max-w-sm text-sm text-sidebar-muted-foreground">
            Level requirements are based on published guidance from German missions in India and the
            Goethe-Institut. Always confirm with the authority handling your application.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-8">
          {groups.map((group) => (
            <div key={group.title} className={group.title === "Legal" ? "col-span-2 sm:col-span-1" : undefined}>
              <h2 className="font-sans text-sm font-semibold">{group.title}</h2>
              <ul
                className={
                  group.title === "Legal"
                    ? "mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:block sm:space-y-2"
                    : "mt-3 space-y-2 text-sm"
                }
              >
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="rounded-sm text-sidebar-muted-foreground transition-colors hover:text-sidebar-foreground focus-visible:outline-sidebar-ring"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      {credits.length > 0 && (
        <div className="border-t border-sidebar-border">
          <p className="mx-auto w-full max-w-6xl px-5 py-5 text-xs text-sidebar-muted-foreground sm:px-8">
            Photos:{" "}
            {credits.map((photo, i) => (
              <span key={photo.credit.url}>
                {i > 0 && "; "}
                <a
                  href={photo.credit.url}
                  className="underline underline-offset-2 hover:text-sidebar-foreground"
                  rel="noreferrer"
                >
                  {photo.credit.author}
                </a>
                , {photo.credit.source} ({photo.credit.licence})
              </span>
            ))}
            .
          </p>
        </div>
      )}
    </footer>
  );
}
