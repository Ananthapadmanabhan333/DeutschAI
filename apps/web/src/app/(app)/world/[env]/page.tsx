"use client";

import { useParams } from "next/navigation";

import { PageHeader } from "@/components/app-shell/page-header";
import { WorldSimulator } from "@/components/world/world-simulator";
import { simulatorById } from "@/lib/simulators";

export default function WorldSimulatorEnvPage() {
  const { env } = useParams<{ env: string }>();
  const resolved = simulatorById(env);
  return (
    <>
      <PageHeader
        title={`${resolved.titleDe} — ${resolved.titleEn}`}
        description={resolved.subtitle}
      />
      <WorldSimulator envId={resolved.id} />
    </>
  );
}
