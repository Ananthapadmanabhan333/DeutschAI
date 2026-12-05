import Link from "next/link";

import { LEGAL_PAGES } from "@/components/legal/legal-page";

import { Logo } from "@/components/brand/logo";
import { RouteChooser } from "@/components/marketing/route-chooser";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@deutschai/ui/button";
import { explanationLanguages } from "@deutschai/domain";

const steps = [
  {
    title: "Set your goal",
    body: "Choose your route, the level you have now and your exam date. DeutschAI sets the level you work towards.",
  },
  {
    title: "Practise at your level",
    body: "Lessons and exercises for each CEFR level, marked the moment you submit, with the correct answer shown.",
  },
  {
    title: "Fix what you repeat",
    body: "Every wrong answer is saved by type, such as noun gender, case or word order, so you review the mistakes you actually make.",
  },
];

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="mx-auto grid w-full max-w-6xl gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:pt-16">
          <div>
            <h1 className="text-4xl font-semibold sm:text-5xl">
              Pass the German exam your visa asks for.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg text-muted-foreground">
              DeutschAI prepares adults in India for Goethe, telc and ÖSD certificates, with grammar
              explained in English, Hindi, Malayalam, Tamil or Telugu.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/sign-up">Create account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          </div>
          <RouteChooser />
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className="scroll-mt-8 border-t bg-card"
        >
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
            <h2 id="how-title" className="text-3xl font-semibold">
              How it works
            </h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3">
              {steps.map((step, index) => (
                <li key={step.title} className="border-t-2 border-foreground pt-5">
                  <span className="font-heading text-sm font-semibold text-muted-foreground">
                    Step {index + 1}
                  </span>
                  <h3 className="mt-1 text-xl font-semibold">{step.title}</h3>
                  <p className="mt-2 text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          aria-labelledby="languages-title"
          className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8"
        >
          <h2 id="languages-title" className="max-w-2xl text-3xl font-semibold">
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

        <section className="border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14 sm:px-8">
            <p className="font-heading text-2xl font-semibold">
              Know your route? Set your goal in two minutes.
            </p>
            <Button asChild size="lg">
              <Link href="/sign-up">Create account</Link>
            </Button>
          </div>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-muted-foreground sm:px-8 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-md">
              Level requirements are based on published guidance from German missions in India and
              the Goethe-Institut. Always confirm with the authority handling your application.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-2 sm:flex sm:flex-wrap sm:gap-6"
          >
            <Link href="/sign-in" className="hover:text-foreground">
              Sign in
            </Link>
            <Link href="/sign-up" className="hover:text-foreground">
              Create account
            </Link>
            {LEGAL_PAGES.map((page) => (
              <Link key={page.href} href={page.href} className="hover:text-foreground">
                {page.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
