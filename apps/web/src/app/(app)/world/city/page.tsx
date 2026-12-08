import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell/page-header";
import { OpenWorldExplorer } from "@/components/world/open-world-explorer";

export const metadata: Metadata = { title: "Open-World German City" };

/**
 * Playable Third-Person 8-District Open-World German City Simulator (`/world/city`):
 * Explore Berlin/Munich/Hamburg/Frankfurt/Heidelberg-inspired districts, meet 10 living AI
 * NPCs, complete real German language missions, and step directly into all 6 3D interiors.
 */
export default function OpenWorldCityPage() {
  return (
    <>
      <PageHeader
        title="DeutschAI Open-World City"
        description="Explore 8 interconnected German city districts in third-person 3D, converse with 10 living AI residents, complete CEFR missions, and walk straight into playable interiors."
      />
      <OpenWorldExplorer />
    </>
  );
}
