import { Logo } from "@/components/brand/logo";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";

/**
 * Sign in, sign up and password pages: one card on the ivory page, a photograph on the left
 * from large screens up and the form on the right.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col px-4 py-5 sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 items-center justify-center py-8">
        <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border bg-card shadow-raised lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)]">
          <PhotoPanel
            photo="auth"
            sizes="500px"
            className="m-3 hidden min-h-[36rem] rounded-2xl lg:block"
          />
          <div className="flex items-center justify-center px-6 py-10 sm:px-12 sm:py-14">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
