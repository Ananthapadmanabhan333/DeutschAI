import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Button } from "@deutschai/ui/button";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";

/** Sections of the landing page, in page order. */
export const landingSections = [
  { href: "/#features", label: "Features" },
  { href: "/#levels", label: "Courses" },
  { href: "/#exams", label: "Exams" },
  { href: "/#free-access", label: "100% Free" },
];

export function SiteHeader() {
  return (
    <header className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:h-18 sm:px-8">
      <Logo />
      <nav aria-label="Landing page" className="mx-auto hidden md:block">
        <ul className="flex items-center gap-8">
          {landingSections.map((section) => (
            <li key={section.href}>
              <Link
                href={section.href}
                className="rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {section.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2 md:ml-0">
        <ThemeToggle />
        <Button asChild variant="outline" className="rounded-full px-3.5 sm:px-4">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild className="hidden rounded-full px-5 sm:inline-flex">
          <Link href="/play">Play 3D World</Link>
        </Button>
      </div>
    </header>
  );
}
