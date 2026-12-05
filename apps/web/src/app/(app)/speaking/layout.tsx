import type { Metadata } from "next";

import { FeaturePaused } from "@/components/feature-paused";

export const metadata: Metadata = { title: "Speaking" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <FeaturePaused feature="speaking" />
      {children}
    </>
  );
}
