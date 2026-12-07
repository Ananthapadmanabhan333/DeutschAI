import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

import { AuthEditorialPanel } from "@/components/auth/auth-editorial-panel";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";

/**
 * Sign in, sign up and password pages: an editorial folio on warm ivory paper, with Berlin
 * photography and a live German word card on the left and the form on the right.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-background px-4 py-5 sm:px-8">
      {/* Soft ambient editorial washes in sage and champagne */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(48rem 32rem at 92% 4%, color-mix(in srgb, var(--secondary) 55%, transparent), transparent 65%), radial-gradient(42rem 28rem at 6% 96%, color-mix(in srgb, var(--stamp) 14%, transparent), transparent 62%)",
        }}
        aria-hidden
      />

      <header className="mx-auto flex w-full max-w-[66rem] items-center justify-between gap-4">
        <Logo />
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-card/75 px-3.5 text-sm font-medium text-muted-foreground backdrop-blur-sm transition-colors hover:border-input hover:text-foreground"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden />
            <span>Home</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main id="main" className="flex flex-1 items-center justify-center py-4 sm:py-6">
        <div className="grid w-full max-w-[66rem] overflow-hidden rounded-[2rem] border border-border/90 bg-card shadow-raised lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)]">
          <AuthEditorialPanel />
          <div className="flex items-center justify-center px-6 py-8 sm:px-12 sm:py-10">
            {children}
          </div>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-[66rem] flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
        <span>DeutschAI · German exam coach</span>
        <nav aria-label="Legal" className="flex items-center gap-4">
          <Link href="/terms" className="transition-colors hover:text-foreground">
            Terms
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-foreground">
            Privacy
          </Link>
          <Link href="/ai" className="transition-colors hover:text-foreground">
            How AI is used
          </Link>
        </nav>
      </footer>
    </div>
  );
}
