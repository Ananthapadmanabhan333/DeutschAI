import { PublicWorldHero } from "@/components/marketing/public-world-hero";

/**
 * DeutschAI: German Open World (`/`):
 * Launches directly into the real, explorable, 3rd-person 3D German City (Brandenburg Gate,
 * Fernsehturm, 8 interconnected districts, animated traffic & tram, 10 living German NPCs,
 * enterable 3D interiors) paired with the 3D Academy, 3D Grammar Chamber, 3D Vocabulary
 * Apartment, and full ChatGPT/Gemini-grade 8-mode AI Tutor Workspace.
 */
export default function LandingPage() {
  return (
    <main id="main" className="h-dvh w-full overflow-hidden bg-[#10141D] text-[#F5F7FC]">
      <PublicWorldHero fullscreen initialRealm="city" />
    </main>
  );
}
