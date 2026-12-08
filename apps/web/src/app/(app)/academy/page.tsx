import type { Metadata } from "next";

import { PageHeader } from "@/components/app-shell/page-header";
import { AcademyHub } from "@/components/academy/academy-hub";

export const metadata: Metadata = {
  title: "DeutschAI Academy & Intelligence (A1–C2)",
};

/**
 * Unified DeutschAI Academy & Intelligence route (`/academy`):
 * Structured A1–C2 curriculum (71 courses), 12-field deep Grammar Knowledge Base, curated
 * vocabulary & der/die/das trainer, live mistake-driven Adaptive AI, Goethe/telc/TestDaF/ÖSD
 * exam matrix, and automated content quality verification.
 */
export default function AcademyPage() {
  return (
    <>
      <PageHeader
        title="DeutschAI Academy & Intelligence"
        description="Complete A1–C2 German syllabus, deep 12-field grammar knowledge base, der/die/das & verb mastery, adaptive weakness prescriptions, and Goethe/telc/TestDaF/ÖSD preparation — connected directly to DeutschAI World."
      />
      <AcademyHub />
    </>
  );
}
