import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell/page-header";
import { LearningMap } from "@/components/world/learning-map";

export const metadata: Metadata = { title: "Your map" };

/** The learning map: one district per level, opened by the learner's own progress. */
export default function MapPage() {
  return (
    <>
      <PageHeader
        title="Your map"
        description="A district for each level, from the A1 village to the C1 university. Each opens as you finish most of the level before it."
      />
      <LearningMap />
    </>
  );
}
