import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <header className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" className="flex-1 py-12">
        {children}
      </main>
    </div>
  );
}
