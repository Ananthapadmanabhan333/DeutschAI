/** Tutor helpers shared by web and mobile: correction diffs and practice-answer checks. */

export type DiffSegment = { kind: "same" | "removed" | "added"; text: string };

/** Words with their punctuation attached ("Berlin." is one token), so a diff reads naturally. */
function tokens(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/**
 * A word-level diff from what the learner wrote to the corrected text (longest common
 * subsequence). Adjacent changes are grouped: removed words first, then added ones.
 */
export function wordDiff(original: string, corrected: string): DiffSegment[] {
  const a = tokens(original);
  const b = tokens(corrected);
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i]![j] =
        a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    }
  }
  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      raw.push({ kind: "same", text: a[i]! });
      i++;
      j++;
    } else if (j < b.length && (i >= a.length || lcs[i]![j + 1]! >= lcs[i + 1]![j]!)) {
      raw.push({ kind: "added", text: b[j]! });
      j++;
    } else {
      raw.push({ kind: "removed", text: a[i]! });
      i++;
    }
  }
  // Group runs: within a run of changes, removed words come before added ones.
  const grouped: DiffSegment[] = [];
  let run: DiffSegment[] = [];
  const flush = () => {
    for (const kind of ["removed", "added"] as const) {
      const words = run.filter((s) => s.kind === kind).map((s) => s.text);
      if (words.length) grouped.push({ kind, text: words.join(" ") });
    }
    run = [];
  };
  for (const segment of raw) {
    if (segment.kind === "same") {
      flush();
      const last = grouped[grouped.length - 1];
      if (last?.kind === "same") last.text += ` ${segment.text}`;
      else grouped.push({ ...segment });
    } else {
      run.push(segment);
    }
  }
  flush();
  return grouped;
}

export type PracticeCheck = "correct" | "capitalisation" | "wrong";

function normaliseAnswer(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”„]/g, '"')
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
}

/**
 * Checks a practice answer against the expected one. Spacing and final punctuation don't
 * matter; capital letters do in German, so an answer that differs only in case is reported
 * as such rather than as wrong.
 */
export function checkPracticeAnswer(given: string, expected: string): PracticeCheck {
  const a = normaliseAnswer(given);
  const b = normaliseAnswer(expected);
  if (!a) return "wrong";
  if (a === b) return "correct";
  if (a.toLocaleLowerCase("de") === b.toLocaleLowerCase("de")) return "capitalisation";
  return "wrong";
}

const WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;

/** Words as the server counts them for writing tasks: "E-Mail" and "geht's" are one word. */
export function countWords(text: string): number {
  return text.match(WORD)?.length ?? 0;
}
