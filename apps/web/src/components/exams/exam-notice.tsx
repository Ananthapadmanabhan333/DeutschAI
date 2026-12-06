import { InfoIcon } from "lucide-react";

export const NON_AFFILIATION =
  "DeutschAI is independent. It is not affiliated with the Goethe-Institut, telc gGmbH, ÖSD or the TestDaF-Institut, issues no certificates and cannot guarantee a pass.";

/** Shown on every exam screen (PRD EXM-FR-12). The server sends the same statement with every
 * exam response; this keeps it visible while data loads. */
export function ExamNotice({ className }: { className?: string }) {
  return (
    <p
      className={`flex items-start gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground ${className ?? ""}`}
    >
      <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {NON_AFFILIATION} Exam names only describe which format a practice paper follows. Scores are
        practice estimates.
      </span>
    </p>
  );
}

/** The server's notes on a result or attempt, as a plain list. */
export function Notes({
  notes,
  title = "About these scores",
}: {
  notes: string[];
  title?: string;
}) {
  if (notes.length === 0) return null;
  return (
    <section
      aria-label={title}
      className="space-y-2 rounded-2xl border bg-card p-5 shadow-card text-sm"
    >
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  );
}
