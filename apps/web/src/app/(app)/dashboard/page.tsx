"use client";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { HomeCityHub } from "@/components/universe/home-city-hub";
import { useMe } from "@/lib/api/queries";

/**
 * DeutschAI 3D Home World (`/dashboard`):
 * Full-viewport 3D German City hub with floating holographic profile, active lesson beacon,
 * daily missions HUD, and spatial portals into all 3D Academy & Learning realms.
 */
export default function DashboardPage() {
  const { data: me } = useMe();
  const profile = me?.profile;
  if (!profile) return <PageSkeleton />;
  return <HomeCityHub profile={profile} />;
}
