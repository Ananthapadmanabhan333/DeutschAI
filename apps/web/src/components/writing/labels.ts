import type { WritingTask } from "@/lib/api/queries";

export const EXAM_LABELS: Record<WritingTask["exam"], string> = {
  general: "Everyday",
  goethe: "Goethe-style",
  telc: "telc-style",
  testdaf: "TestDaF-style",
  osd: "ÖSD-style",
};

export const ASSESSMENT_LABELS: Record<string, string> = {
  grammar: "Grammar",
  vocabulary: "Vocabulary",
  spelling: "Spelling",
  sentence_structure: "Sentence structure",
  task_completion: "Task completion",
  coherence: "Coherence",
  cefr_appropriateness: "Fit for the level",
};

export const FREE_TYPES = [
  { value: "informal_email", label: "Informal email" },
  { value: "formal_email", label: "Formal email" },
  { value: "short_text", label: "Short text" },
  { value: "opinion_text", label: "Opinion text" },
] as const;
