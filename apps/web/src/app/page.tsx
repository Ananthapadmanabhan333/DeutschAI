import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  CheckIcon,
  ClipboardCheckIcon,
  HeadphonesIcon,
  LayersIcon,
  MicIcon,
  PenLineIcon,
  SparklesIcon,
  SpellCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { PhotoPanel } from "@/components/brand/photo-panel";
import { LandingHeroScene } from "@/components/marketing/landing-hero-scene";
import { RouteChooser } from "@/components/marketing/route-chooser";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { explanationLanguages } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { IconTile } from "@deutschai/ui/icon-tile";

const highlights: { icon: LucideIcon; value: string; label: string }[] = [
  { icon: BookOpenIcon, value: "A1 to C1", label: "100% free curriculum" },
  { icon: BotIcon, value: "3D & AI tutor", label: "GraphRAG + 3D worlds" },
  { icon: ClipboardCheckIcon, value: "Exam prep", label: "Goethe & telc mocks" },
];

const practiceAreas: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: BookOpenIcon,
    title: "Lessons",
    body: "Short lessons for life and work in Germany, each checked the moment you submit.",
  },
  {
    icon: SpellCheckIcon,
    title: "Grammar",
    body: "Each rule explained in plain words, with exercises that use it.",
  },
  {
    icon: LayersIcon,
    title: "Vocabulary",
    body: "Flashcards that come back just before you would forget them.",
  },
  {
    icon: BotIcon,
    title: "AI tutor",
    body: "Write to it in English or German. It corrects your sentence and says why.",
  },
  {
    icon: MicIcon,
    title: "Speaking",
    body: "Answer aloud and get feedback on pronunciation and fluency.",
  },
  {
    icon: HeadphonesIcon,
    title: "Listening",
    body: "Recordings at your level, with questions and the transcript afterwards.",
  },
  {
    icon: PenLineIcon,
    title: "Writing",
    body: "Emails and short texts marked against the exam's own criteria.",
  },
  {
    icon: ClipboardCheckIcon,
    title: "Mock exams",
    body: "Timed papers in the exam's format, scored part by part.",
  },
];

const courses = [
  {
    level: "A1",
    name: "German for a new start",
    body: "Greetings, family, shopping, your flat, your day and a visit to the doctor.",
    chapters: ["Hallo!", "Zahlen und Familie", "Essen und Einkaufen", "Wohnen", "Mein Tag"],
  },
  {
    level: "A2",
    name: "German for everyday life and work",
    body: "Your experiences, your job, your health, your home and dealing with offices.",
    chapters: ["Erlebnisse", "Arbeit und Beruf", "Gesundheit", "Wohnen und Nachbarn", "Ämter"],
  },
];

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-8 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-6 lg:pt-10 lg:pb-24">
          <div className="lg:py-10">
            <h1 className="text-[2.75rem] leading-[1.05] font-semibold sm:text-6xl lg:text-[4.25rem]">
              Learn German with clarity, confidence and joy
            </h1>
            <p className="mt-6 max-w-[32rem] text-lg text-muted-foreground">
              Lessons, an AI tutor and exam practice for adults in India working towards the German
              level their visa, job or degree asks for.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-6">
                <Link href="/sign-up">
                  Start learning free
                  <ArrowRightIcon aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-6">
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>
            <dl className="mt-12 grid max-w-xl grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-4">
              {highlights.map((item) => (
                <div key={item.value} className="flex items-center gap-3">
                  <IconTile icon={item.icon} tone="terracotta" size="md" className="rounded-full" />
                  <div className="flex flex-col-reverse">
                    <dt className="text-sm text-muted-foreground">{item.label}</dt>
                    <dd className="font-heading text-lg leading-tight font-semibold">
                      {item.value}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
          <LandingHeroScene className="aspect-[4/3] rounded-3xl bg-sidebar sm:aspect-[16/10] lg:-mr-8 lg:aspect-[5/6] lg:rounded-l-none lg:rounded-r-[2.5rem] lg:mask-wave-left">
            <PhotoPanel
              photo="landing"
              priority
              decorative
              sizes="(min-width: 1024px) 560px, 100vw"
              className="size-full"
            />
          </LandingHeroScene>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="route-title"
          className="scroll-mt-6 border-y bg-card"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
            <div className="lg:sticky lg:top-10">
              <h2 id="route-title" className="text-4xl font-semibold">
                Start from the level your route asks for
              </h2>
              <p className="mt-4 max-w-md text-muted-foreground">
                Choose why you&apos;re learning German. DeutschAI sets that level as your target,
                starts from the German you have now and plans each week towards it.
              </p>
            </div>
            <RouteChooser />
          </div>
        </section>

        <section
          id="features"
          aria-labelledby="features-title"
          className="mx-auto w-full max-w-6xl scroll-mt-6 px-5 py-20 sm:px-8"
        >
          <h2 id="features-title" className="max-w-2xl text-4xl font-semibold">
            Everything you practise, in one place
          </h2>
          <p className="mt-4 max-w-xl text-muted-foreground">
            Every exercise you get wrong is saved by type, such as noun gender, case or word order,
            so your reviews come from the mistakes you actually make.
          </p>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {practiceAreas.map((area) => (
              <li key={area.title} className="rounded-xl border bg-card p-5 shadow-card">
                <IconTile icon={area.icon} tone="sage" />
                <h3 className="mt-4 font-semibold">{area.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{area.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="levels"
          aria-labelledby="levels-title"
          className="scroll-mt-6 border-y bg-muted/50"
        >
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
            <h2 id="levels-title" className="max-w-2xl text-4xl font-semibold">
              Courses written for life in Germany
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Each course follows the CEFR level and prepares you for that level&apos;s Goethe and
              telc exams. B1 follows once our teachers have written and reviewed it.
            </p>
            <ul className="mt-12 grid gap-5 md:grid-cols-2">
              {courses.map((course) => (
                <li
                  key={course.level}
                  className="flex flex-col gap-5 rounded-xl border bg-card p-6 shadow-card sm:flex-row"
                >
                  <span
                    className="grid size-20 shrink-0 place-items-center rounded-2xl bg-sidebar font-heading text-3xl font-semibold text-sidebar-foreground"
                    aria-hidden
                  >
                    {course.level}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xl font-semibold">
                      <span className="sr-only">{course.level}: </span>
                      {course.name}
                    </h3>
                    <p className="mt-1.5 text-muted-foreground">{course.body}</p>
                    <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Some of its chapters">
                      {course.chapters.map((chapter) => (
                        <li
                          key={chapter}
                          lang="de"
                          className="rounded-full bg-secondary px-2.5 py-0.5 text-sm text-secondary-foreground"
                        >
                          {chapter}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="exams"
          aria-labelledby="exams-title"
          className="mx-auto w-full max-w-6xl scroll-mt-6 px-5 py-20 sm:px-8"
        >
          <div className="grid gap-10 rounded-3xl bg-sidebar p-8 text-sidebar-foreground shadow-raised sm:p-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
            <div>
              <h2 id="exams-title" className="text-4xl font-semibold">
                Sit the exam before the exam
              </h2>
              <p className="mt-4 max-w-lg text-sidebar-muted-foreground">
                Mock papers in the format of the Goethe-Zertifikat and telc Deutsch, timed like the
                real thing. Reading and listening are scored at once; writing and speaking are
                marked against the exam&apos;s criteria, so you know which part needs work.
              </p>
              <Button asChild variant="stamp" size="lg" className="mt-8 rounded-full px-6">
                <Link href="/sign-up">Try a mock exam</Link>
              </Button>
            </div>
            <ul className="grid gap-3" aria-label="Exam parts">
              {[
                ["Lesen", "Reading"],
                ["Hören", "Listening"],
                ["Schreiben", "Writing"],
                ["Sprechen", "Speaking"],
              ].map(([de, en]) => (
                <li
                  key={de}
                  className="flex items-baseline justify-between rounded-xl border border-sidebar-border bg-sidebar-accent/60 px-5 py-3.5"
                >
                  <span lang="de" className="font-heading text-xl font-semibold">
                    {de}
                  </span>
                  <span className="text-sm text-sidebar-muted-foreground">{en}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="free-access"
          aria-labelledby="free-access-title"
          className="scroll-mt-6 border-y bg-card"
        >
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
            <div className="grid gap-10 rounded-3xl border bg-background p-8 shadow-card sm:p-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                  <SparklesIcon className="size-3.5" aria-hidden />
                  Open Access · Zero Paywalls
                </span>
                <h2 id="free-access-title" className="mt-4 text-4xl font-semibold">
                  Completely free. Every level, every 3D world.
                </h2>
                <p className="mt-4 max-w-xl text-muted-foreground">
                  No subscriptions, no paid tiers, and no credit card required. DeutschAI gives
                  every learner full, unrestricted access to the entire A1–C1 German platform.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button asChild size="lg" className="rounded-full px-6">
                    <Link href="/sign-up">
                      Start learning free
                      <ArrowRightIcon aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
              <ul className="grid gap-3 text-sm" aria-label="Included for free">
                {[
                  "Full A1–C1 curriculum, quizzes, and downloadable Study Kits",
                  "Interactive 3D Learning Map, 3D Vocabulary Rooms, and 3D Knowledge Graph",
                  "GraphRAG AI German Tutor with corrections, role-plays, and drills",
                  "Speaking, listening, writing feedback, and timed Goethe & telc mock exams",
                  "German Reference Lab: der/die/das trainer, cases, verbs, and idioms",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 rounded-2xl border bg-card px-4 py-3 shadow-xs"
                  >
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                      <CheckIcon className="size-3.5" aria-hidden />
                    </span>
                    <span className="font-medium text-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="languages-title"
          className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8"
        >
          <h2 id="languages-title" className="max-w-2xl text-4xl font-semibold">
            Grammar explained in the language you think in. The German stays German.
          </h2>
          <ul className="mt-10 flex flex-wrap gap-x-10 gap-y-4" aria-label="Explanation languages">
            {explanationLanguages.map((language) => (
              <li key={language.id} className="flex flex-col">
                <span lang={language.id} className="text-3xl font-medium sm:text-4xl">
                  {language.native}
                </span>
                {language.id !== "en" && (
                  <span className="text-sm text-muted-foreground">{language.label}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl border bg-secondary px-8 py-10 sm:px-12">
            <p className="max-w-lg font-heading text-3xl font-semibold text-secondary-foreground">
              Know your route? Set your goal in two minutes.
            </p>
            <Button asChild size="lg" className="rounded-full px-6">
              <Link href="/sign-up">
                Start learning free
                <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
