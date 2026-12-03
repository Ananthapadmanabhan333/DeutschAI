/** Plain text from the curriculum: blank lines separate paragraphs; line breaks are kept. */
export function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((paragraph, i) => (
          <p key={i} className="mb-3 whitespace-pre-line last:mb-0">
            {paragraph}
          </p>
        ))}
    </div>
  );
}
