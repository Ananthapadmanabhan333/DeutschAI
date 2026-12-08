"use client";

import { ArrowRightIcon, BoxIcon, CheckIcon, MapIcon, NetworkIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@deutschai/ui/button";
import { StudioHeader } from "@/components/app-shell/studio-header";

const INCLUDED_FEATURES = [
  "Complete A1–C1 curriculum, chapters, lessons, quizzes, and downloadable Study Kits",
  "Interactive 3D Learning Map from A1 Village to C1 University Hill",
  "Interactive 3D Vocabulary Rooms (Kitchen, Restaurant, and City Square)",
  "GraphRAG AI German Tutor with live 3D Knowledge Graph Constellation",
  "Speaking practice, listening recordings, writing rubric scoring, and timed mock exams",
  "German Reference & Drill Lab: der/die/das suffix trainer, 4-case tables, verbs, and idioms",
];

/**
 * DeutschAI is completely free with no paid tiers, paywalls, or subscriptions.
 */
export default function PlansPage() {
  return (
    <>
      <StudioHeader
        icon={SparklesIcon}
        title="100% Free Access"
        description="Every German level, AI tutor tool, mock exam, and interactive 3D world is completely free for all learners — with no price tiers or subscriptions."
      />
      <div className="space-y-6">
        <section
          aria-labelledby="open-access-heading"
          className="rounded-3xl border bg-card p-6 shadow-card sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
                Open Access · Always Free
              </span>
              <h2 id="open-access-heading" className="mt-3 font-heading text-3xl font-semibold">
                Full DeutschAI Platform
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No credit card, no subscriptions, and no locked tiers.
              </p>
            </div>
            <p className="font-heading text-4xl font-semibold text-primary">Free</p>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Included features">
            {INCLUDED_FEATURES.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2.5 rounded-2xl border bg-background/70 p-3.5 text-sm"
              >
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <CheckIcon className="size-3.5" aria-hidden />
                </span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild className="rounded-full px-6">
              <Link href="/dashboard">
                Go to Dashboard
                <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/courses/map">
                <MapIcon aria-hidden />
                3D World Map
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/vocabulary/rooms">
                <BoxIcon aria-hidden />
                3D Word Rooms
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/tutor">
                <NetworkIcon aria-hidden />
                3D Knowledge Graph
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
