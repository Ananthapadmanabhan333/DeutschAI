"use client";

import { ArrowRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@deutschai/ui/button";

const FREE_HIGHLIGHTS = [
  "All A1–C1 German courses, quizzes, and Study Kits",
  "3D Learning Map, 3D Word Rooms, and 3D Knowledge Graph",
  "GraphRAG AI German Tutor, writing & speaking feedback",
  "Timed Goethe & telc mock exams with instant scoring",
];

/**
 * Open-access summary replacing legacy paid pricing tiers: DeutschAI is 100% free.
 */
export function PricingPreview() {
  return (
    <article
      aria-labelledby="free-tier-heading"
      className="flex flex-col gap-5 rounded-3xl border bg-background p-6 shadow-card sm:p-8"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h3 id="free-tier-heading" className="font-heading text-2xl font-semibold">
            Free Forever
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Every feature, every CEFR level, and every 3D world — completely free.
          </p>
        </div>
        <p className="font-heading text-3xl font-semibold text-primary">Free</p>
      </header>
      <ul className="grid gap-2.5 text-sm sm:grid-cols-2">
        {FREE_HIGHLIGHTS.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div className="pt-1">
        <Button asChild className="rounded-full px-6">
          <Link href="/sign-up">
            Create free account
            <ArrowRightIcon aria-hidden />
          </Link>
        </Button>
      </div>
    </article>
  );
}
