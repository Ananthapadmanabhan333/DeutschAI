import { PublicWorldHero } from "@/components/marketing/public-world-hero";

/**
 * DeutschAI Ultimate AAA 3D Home Universe (`/`):
 * Opens directly into the full-viewport 100dvh 3D Berlin Sunset-to-Night spatial home
 * with floating navigation, Next Lesson pod, live Progress Ring, 6 interactive 3D learning
 * destinations, Quick Access 4-skill shortcuts, real Skills Overview, and playable Daily Missions.
 */
export default function LandingPage() {
  return (
    <main id="main" className="h-dvh w-full overflow-hidden bg-[#0A1C16] text-[#F5F7F2]">
      <PublicWorldHero fullscreen initialRealm="home" />
    </main>
  );
}
