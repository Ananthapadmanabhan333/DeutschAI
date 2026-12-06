import type { Word } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export function wordWithArticle(word: Pick<Word, "lemma" | "article">) {
  return word.article ? `${word.article} ${word.lemma}` : word.lemma;
}

const PARTS: Record<string, string> = {
  noun: "Noun",
  verb: "Verb",
  adjective: "Adjective",
  adverb: "Adverb",
  phrase: "Phrase",
};

/** A word with its article, plural, meaning and example sentence. */
export function WordCard({
  word,
  className,
  actions,
}: {
  word: Word;
  className?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-2xl border bg-card px-5 py-4 shadow-card",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p lang="de" className="font-heading text-xl font-semibold">
          {word.article && (
            <span className="font-normal text-muted-foreground">{word.article} </span>
          )}
          {word.lemma}
        </p>
        <span className="mt-1 shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
          {PARTS[word.part_of_speech] ?? word.part_of_speech}
        </span>
      </div>
      {word.plural && (
        <p lang="de" className="text-sm text-muted-foreground">
          Plural: die {word.plural}
        </p>
      )}
      <p className="font-medium">{word.translations.en}</p>
      {word.example_de && (
        <p className="mt-2 border-l-2 border-stamp pl-3 text-sm">
          <span lang="de" className="italic">
            {word.example_de}
          </span>
          {word.example_translations.en && (
            <span className="block text-muted-foreground">{word.example_translations.en}</span>
          )}
        </p>
      )}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
