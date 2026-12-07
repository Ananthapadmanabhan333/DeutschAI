import type { Metadata } from "next";

import { GermanReferenceLab } from "@/components/lab/german-reference-lab";

export const metadata: Metadata = {
  title: "German Reference & Drill Lab",
  description:
    "Der/Die/Das gender trainer, interactive case & adjective declension tables, German verb conjugator, modal particles tone lab, and false-friend traps.",
};

export default function ReferenceLabPage() {
  return <GermanReferenceLab />;
}
