import { ArrowRightIcon, BoxIcon, CompassIcon, MapIcon, MessagesSquareIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell/page-header";
import { SIMULATOR_ENVIRONMENTS } from "@/lib/simulators";
import { Button } from "@deutschai/ui/button";

export const metadata: Metadata = { title: "DeutschAI 3D World & Simulators" };

/** Hub of the playable 8-district Open-World German City + all 6 3D interior simulators. */
export default function WorldSimulatorsIndexPage() {
  return (
    <>
      <PageHeader
        title="DeutschAI 3D World"
        description="Walk freely through an 8-district 3D German city with third-person controls and living AI residents, or step straight into any of our 6 playable 3D interior simulators."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild className="rounded-full">
              <Link href="/world/city">
                <CompassIcon aria-hidden />
                Launch Open-World City
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/courses/map">
                <MapIcon aria-hidden />
                A1–C1 World Map
              </Link>
            </Button>
          </div>
        }
      />

      {/* Featured Open-World German City Banner */}
      <Link
        href="/world/city"
        className="group mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-stamp/40 bg-sidebar p-6 text-sidebar-foreground shadow-raised transition-all hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-7"
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-stamp/20 px-3 py-0.5 font-heading text-xs font-semibold text-stamp">
            <CompassIcon className="size-3.5" aria-hidden />
            Playable Third-Person Open World · 8 Districts · 10 AI NPCs
          </span>
          <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
            Explore the Living 3D German City
          </h2>
          <p className="max-w-2xl text-sm text-sidebar-muted-foreground">
            Customize your avatar, walk or sprint with WASD or mobile joystick, follow GPS mission
            beacons, talk to AI waiters, doctors, professors & recruiters, and step right through
            glowing doorways into playable 3D interiors.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-stamp px-5 py-2.5 text-sm font-semibold text-stamp-foreground shadow-sm">
          Enter Open World
          <ArrowRightIcon
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
      </Link>

      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {SIMULATOR_ENVIRONMENTS.map((env) => (
          <li key={env.id}>
            <Link
              href={`/world/${env.id}`}
              className="group flex h-full flex-col justify-between gap-4 rounded-3xl border bg-card p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-sidebar px-3 py-0.5 font-heading text-xs font-semibold text-stamp">
                    {env.level} · 3D Live
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {env.objects.length} objects
                  </span>
                </div>
                <h2 lang="de" className="font-heading text-2xl font-semibold">
                  {env.titleDe}
                </h2>
                <p className="text-sm font-medium text-primary">{env.titleEn}</p>
                <p className="text-sm text-muted-foreground">{env.subtitle}</p>
              </div>
              <div className="flex items-center justify-between border-t pt-3 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <MessagesSquareIcon className="size-3.5 text-primary" aria-hidden />
                  {env.character.name} ({env.character.roleDe})
                </span>
                <span className="inline-flex items-center gap-1 text-primary">
                  <BoxIcon className="size-3.5" aria-hidden />
                  Enter 3D
                  <ArrowRightIcon
                    className="size-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
