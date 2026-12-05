import type { Metadata } from "next";

import { FeaturePaused } from "@/components/feature-paused";

export const metadata: Metadata = { title: "Writing" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <FeaturePaused feature="writing" />
      {children}
    </>
  );
}
