import type { Lesson } from "@/lib/api/queries";

type Block = Lesson["contents"][number];

const PART_LABELS: Record<string, string> = {
  read: "Explanation",
  vocabulary_list: "Words",
  grammar_note: "Grammar",
  audio: "Listening",
  exercise: "Practice",
};

export interface Part {
  id: string;
  label: string;
  blocks: Block[];
  /** Exercises no block places are shown in the last practice part. */
  extra?: boolean;
}

/**
 * Splits the blocks into the parts the outline lists: runs of the same kind of block. The
 * opening explanation is the introduction.
 */
export function lessonParts(blocks: Block[], hasExtra: boolean): Part[] {
  const parts: Part[] = [];
  for (const block of blocks) {
    const kind = block.kind === "text" || block.kind === "example" ? "read" : block.kind;
    const label =
      parts.length === 0 && kind === "read" ? "Introduction" : (PART_LABELS[kind] ?? "More");
    const last = parts.at(-1);
    const sameRun =
      last && (last.label === label || (last.label === "Introduction" && kind === "read"));
    if (last && sameRun) last.blocks.push(block);
    else parts.push({ id: `part-${parts.length + 1}`, label, blocks: [block] });
  }
  if (hasExtra) {
    const last = parts.at(-1);
    if (last?.label === "Practice") last.extra = true;
    else parts.push({ id: `part-${parts.length + 1}`, label: "Practice", blocks: [], extra: true });
  }
  return parts;
}
