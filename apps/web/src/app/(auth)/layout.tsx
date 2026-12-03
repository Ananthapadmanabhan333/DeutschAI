import { Logo } from "@/components/brand/logo";
import { LevelLadder } from "@deutschai/ui/level-ladder";
import { ThemeToggle } from "@deutschai/ui/theme-toggle";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <header className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </header>
        <main id="main" className="flex flex-1 items-center py-12">
          {children}
        </main>
      </div>
      <aside
        className="hidden flex-col justify-end gap-8 border-l bg-card p-12 lg:flex"
        aria-label="About DeutschAI"
      >
        <LevelLadder current="A2" target="B1" size="lg" className="max-w-md" />
        <p className="max-w-md text-xl text-foreground">
          Every route to Germany has a German level attached. DeutschAI starts from yours and works
          towards that one certificate.
        </p>
      </aside>
    </div>
  );
}
