import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { PublicWorldHero } from "@/components/marketing/public-world-hero";
import { Button } from "@deutschai/ui/button";

export const metadata: Metadata = {
  title: "Play DeutschAI 3D Open-World German City",
  description:
    "Explore an 8-district GTA-inspired 3D German city in third-person, drive a German Elektro-Auto, converse with 10 AI residents, and master A1–C2 German for free.",
};

/** Full-screen public GTA-inspired Open-World German City (`/play` — zero login required). */
export default function PlayOpenWorldPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#0A1813] text-sidebar-foreground">
      <header className="flex h-14 items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6">
        <Logo href="/" onDark />
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="outline" className="rounded-full border-white/20 bg-white/5 text-sidebar-foreground hover:bg-white/15">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild size="sm" variant="stamp" className="rounded-full">
            <Link href="/sign-up">Save Progress (Free)</Link>
          </Button>
        </div>
      </header>
      <main id="main" className="flex-1 p-3 sm:p-4">
        <PublicWorldHero fullscreen />
      </main>
    </div>
  );
}
