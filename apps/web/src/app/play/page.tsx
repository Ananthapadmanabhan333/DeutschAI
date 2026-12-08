import type { Metadata } from "next";

import { UniversePlaygroundShell } from "@/components/universe/universe-playground-shell";

export const metadata: Metadata = {
  title: "DeutschAI 3D Universe — Interactive 3D German Learning Platform",
  description:
    "Explore the complete 100% 3D DeutschAI spatial universe: 3D German City, 6-building A1–C2 Academy Campus, 3D Grammar Chamber, 3D Vocabulary Apartment, 3D AI Tutor, and 3D Progress Globe.",
};

/** Full-viewport 100% 3D Spatial Universe (`/play` — zero login wall, zero flat 2D chrome). */
export default function PlayOpenWorldPage() {
  return <UniversePlaygroundShell initialRealm="academy" showPublicAuth />;
}
