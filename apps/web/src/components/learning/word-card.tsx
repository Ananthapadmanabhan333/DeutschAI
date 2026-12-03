import type { Word } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export function wordWithArticle(word: Pick<Word, "lemma" | "article">) {
  return word.article ? `${word.article} ${word.lemma}` : word.lemma;
}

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
    <div className={cn("flex flex-col gap-1 rounded-lg border bg-card px-4 py-3", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p lang="de" className="text-lg font-semibold">
          {word.article && <span className="text-muted-foreground">{word.article} </span>}
          {word.lemma}
        </p>
        <span className="text-xs text-muted-foreground">{word.part_of_speech}</span>
      </div>
      {word.plural && (
        <p lang="de" className="text-sm text-muted-foreground">
          Plural: die {word.plural}
        </p>
      )}
      <p>{word.translations.en}</p>
      {word.example_de && (
        <p className="mt-1 text-sm">
          <span lang="de" className="italic">
            {word.example_de}
          </span>
          {word.example_translations.en && (
            <span className="block text-muted-foreground">{word.example_translations.en}</span>
          )}
        </p>
      )}
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
