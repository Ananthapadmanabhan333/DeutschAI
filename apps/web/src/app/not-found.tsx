import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Button } from "@deutschai/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5">
      <Logo />
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">This page doesn&apos;t exist</h1>
        <p className="text-muted-foreground">The link may be old or mistyped.</p>
      </div>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/dashboard">Go to your dashboard</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </main>
  );
}
