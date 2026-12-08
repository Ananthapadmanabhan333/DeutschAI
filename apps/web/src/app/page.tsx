import {
  ArrowRightIcon,
  BotIcon,
  CompassIcon,
  GraduationCapIcon,
  ScrollTextIcon,
} from "lucide-react";
import Link from "next/link";

import { PublicWorldHero } from "@/components/marketing/public-world-hero";

const QUICK_DESTINATIONS = [
  {
    href: "/play",
    icon: CompassIcon,
    accent: "#38BDF8",
    title: "3D City & Missions",
    desc: "Walk or drive across 8 German districts and practice real-world dialogues.",
  },
  {
    href: "/courses",
    icon: GraduationCapIcon,
    accent: "#D7B56D",
    title: "A1–C2 Academy",
    desc: "71 structured CEFR courses from beginner greetings to C2 mastery.",
  },
  {
    href: "/grammar",
    icon: ScrollTextIcon,
    accent: "#8B5CF6",
    title: "Grammar & Vocabulary",
    desc: "Visual V2 word order, 4 German cases, and interactive 3D room vocabulary.",
  },
  {
    href: "/tutor",
    icon: BotIcon,
    accent: "#A78BFA",
    title: "AI Tutor & Exams",
    desc: "Instant German sentence corrections, 4-skill drills, and Goethe/telc mocks.",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-[#0B0E14] text-[#F4F7FB]">
      {/* Minimal, Calm Top Bar */}
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#38BDF8] via-[#3B82F6] to-[#8B5CF6] text-xs font-bold text-[#0B0E14] shadow-md"
            aria-hidden
          >
            D
          </span>
          <span className="font-heading text-lg font-semibold tracking-tight text-[#F4F7FB]">
            DeutschAI
          </span>
        </Link>

        <nav aria-label="Primary" className="flex shrink-0 items-center gap-2 sm:gap-4">
          <Link
            href="/play"
            className="hidden text-sm font-medium whitespace-nowrap text-[#9AA7BD] transition-colors hover:text-[#F4F7FB] sm:inline"
          >
            Fullscreen 3D
          </Link>
          <Link
            href="/courses"
            className="hidden text-sm font-medium whitespace-nowrap text-[#9AA7BD] transition-colors hover:text-[#F4F7FB] sm:inline"
          >
            Courses
          </Link>
          <Link
            href="/sign-in"
            className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-[#DCE7F8] transition-colors hover:bg-white/10"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-4 py-1.5 text-sm font-semibold whitespace-nowrap text-white shadow-[0_0_20px_rgba(59,130,246,0.35)] transition-opacity hover:opacity-95"
          >
            Start Free
            <ArrowRightIcon className="size-3.5" aria-hidden />
          </Link>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6">
        {/* Clean, Focused Hero Header */}
        <section aria-label="Interactive 3D German Learning Universe" className="pt-2 pb-10">
          <div className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h1 className="font-heading text-3xl leading-[1.1] font-semibold tracking-tight text-[#F4F7FB] sm:text-4xl lg:text-[2.75rem]">
                Learn German in a Living 3D World
              </h1>
              <p className="mt-2 text-sm text-[#9AA7BD] sm:text-base">
                Explore a 3D German city, A1–C2 academy, visual grammar chamber, and AI tutor —
                completely free.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href="/play"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F7FB] px-4 py-2 text-xs font-semibold text-[#0B0E14] transition-opacity hover:opacity-90 sm:text-sm"
              >
                Open Fullscreen 3D
                <ArrowRightIcon className="size-3.5" aria-hidden />
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#DCE7F8] transition-colors hover:border-sky-400/50 hover:bg-white/10 sm:text-sm"
              >
                Save Progress Free
              </Link>
            </div>
          </div>

          {/* Unobstructed Interactive 3D Stage */}
          <PublicWorldHero />
        </section>

        {/* Single Calm Quick-Access Strip */}
        <section aria-label="Core learning studios" className="border-t border-white/10 pt-10">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_DESTINATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121722] p-5 transition-colors hover:border-sky-400/40 hover:bg-[#151C2B]"
                >
                  <div>
                    <span
                      className="inline-grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5"
                      aria-hidden
                    >
                      <Icon className="size-4" style={{ color: item.accent }} />
                    </span>
                    <h2 className="mt-4 font-heading text-base font-semibold text-[#F4F7FB]">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9AA7BD]">{item.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8] group-hover:translate-x-0.5 transition-transform">
                    Open
                    <ArrowRightIcon className="size-3" aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[#9AA7BD] sm:px-6">
          <p>DeutschAI · 100% Free A1–C2 German Learning Platform</p>
          <div className="flex items-center gap-5">
            <Link href="/plans" className="hover:text-[#F4F7FB]">
              Free Access
            </Link>
            <Link href="/privacy" className="hover:text-[#F4F7FB]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#F4F7FB]">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
