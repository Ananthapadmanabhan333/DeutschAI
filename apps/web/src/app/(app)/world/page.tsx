import { ArrowRightIcon, BoxIcon, MapIcon, MessagesSquareIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell/page-header";
import { SIMULATOR_ENVIRONMENTS } from "@/lib/simulators";
import { Button } from "@deutschai/ui/button";

export const metadata: Metadata = { title: "3D Simulator Worlds" };

/** Hub of playable 3D German learning environments (Café, Station, Supermarket, University, Office). */
export default function WorldSimulatorsIndexPage() {
  return (
    <>
      <PageHeader
        title="3D Simulator Worlds"
        description="Step inside five playable 3D German environments. Inspect real German objects, hear native pronunciation, and hold live AI-evaluated conversations with animated characters."
        actions={
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/courses/map">
              <MapIcon aria-hidden />
              A1–C1 World Map
            </Link>
          </Button>
        }
      />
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
