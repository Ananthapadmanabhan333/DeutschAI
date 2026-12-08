"use client";

import { UniversePlaygroundShell } from "@/components/universe/universe-playground-shell";
import {
  useInsights,
  useLessonProgress,
  useMistakeSummary,
  useMotivation,
  useReviewStats,
  type Profile,
} from "@/lib/api/queries";
import { ProgressManager } from "@/lib/universe";

/**
 * Signed-in 3D Home Universe (`/dashboard`):
 * Pure full-viewport 100% 3D spatial interface — zero stacked 2D cards — combining all 6
 * interactive 3D spatial realms (3D Academy Campus, 3D German City, 3D Grammar Room,
 * 3D Vocabulary Apartment, 3D AI Tutor Chamber, and 3D Progress Globe) wired to live user data.
 */
export function HomeCityHub({ profile }: { profile: Profile }) {
  const insights = useInsights();
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const mistakes = useMistakeSummary();

  const liveSnapshot = ProgressManager.buildSnapshot({
    insights: insights.data,
    motivation: motivation.data,
    lessonProgress: progress.data?.items,
    vocabTotal: reviews.data?.total_cards ?? 0,
    vocabDue: reviews.data?.due_now ?? 0,
    unresolvedMistakes: (mistakes.data ?? []).reduce((sum, m) => sum + m.unresolved, 0),
    currentLevel: profile.current_level ?? "A1",
    targetLevel: profile.target_level ?? "B1",
  });

  return (
    <UniversePlaygroundShell
      initialRealm="home"
      embedded
      liveSnapshot={liveSnapshot}
      showPublicAuth={false}
      learnerName={profile.display_name ?? undefined}
    />
  );
}
