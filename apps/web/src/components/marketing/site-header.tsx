import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";
import { Button } from "@deutschai/ui/button";

export function SiteHeader() {
  return (
    <header className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-5 sm:px-8">
      <Logo />
      <nav aria-label="Page sections" className="ml-8 hidden md:block">
        <a
          href="#how-it-works"
          className="rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          How it works
        </a>
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <ThemeToggle />
        <Button asChild variant="ghost">
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild className="hidden sm:inline-flex">
          <Link href="/sign-up">Create account</Link>
        </Button>
      </div>
    </header>
  );
}
