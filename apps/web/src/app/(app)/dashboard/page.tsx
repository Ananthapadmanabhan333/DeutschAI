"use client";

import dynamic from "next/dynamic";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { useMe } from "@/lib/api/queries";

const HomeCityHub = dynamic(
  () => import("@/components/universe/home-city-hub").then((m) => m.HomeCityHub),
  { ssr: false, loading: () => <PageSkeleton /> },
);

/**
 * DeutschAI 3D Home Universe (`/dashboard`):
 * Pure full-viewport 100% 3D spatial interface — zero flat 2D dashboard cards —
 * dynamically streamed to keep initial JS well under budget.
 */
export default function DashboardPage() {
  const { data: me } = useMe();
  const profile = me?.profile;
  if (!profile) return <PageSkeleton />;
  return <HomeCityHub profile={profile} />;
}
