"use client";

import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  FlameIcon,
  FlaskConicalIcon,
  MessageCircleHeartIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  Table2Icon,
  XCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { useVocabulary, type CefrLevel } from "@/lib/api/queries";
import {
  DECLENSION_TABLES,
  FALSE_FRIENDS,
  GENDER_SUFFIX_RULES,
  GERMAN_IDIOMS,
  GERMAN_VERBS,
  MODAL_PARTICLES,
  detectGenderRule,
  type DeclensionMode,
  type GermanArticle,
  type GermanCase,
  type VerbEntry,
} from "@/lib/german-reference";
import { cn } from "@/lib/utils";

type LabTab = "articles" | "cases" | "verbs" | "particles" | "idioms";

interface DrillNoun {
  lemma: string;
  article: GermanArticle;
  plural: string | null;
  meaning: string;
  level: string;
}

const FALLBACK_NOUNS: readonly DrillNoun[] = [
  { lemma: "Wohnung", article: "die", plural: "die Wohnungen", meaning: "apartment", level: "A1" },
  {
    lemma: "Bahnhof",
    article: "der",
    plural: "die Bahnhöfe",
    meaning: "train station",
    level: "A1",
  },
  { lemma: "Brötchen", article: "das", plural: "die Brötchen", meaning: "bread roll", level: "A1" },
  { lemma: "Gesundheit", article: "die", plural: null, meaning: "health", level: "A2" },
  { lemma: "Termin", article: "der", plural: "die Termine", meaning: "appointment", level: "A1" },
  {
    lemma: "Medikament",
    article: "das",
    plural: "die Medikamente",
    meaning: "medication",
    level: "A2",
  },
  {
    lemma: "Möglichkeit",
    article: "die",
    plural: "die Möglichkeiten",
    meaning: "possibility",
    level: "B1",
  },
  {
    lemma: "Studium",
    article: "das",
    plural: "die Studien",
    meaning: "university studies",
    level: "B1",
  },
  { lemma: "Vertrag", article: "der", plural: "die Verträge", meaning: "contract", level: "B1" },
  {
    lemma: "Gesellschaft",
    article: "die",
    plural: "die Gesellschaften",
    meaning: "society / company",
    level: "B2",
  },
  { lemma: "Ergebnis", article: "das", plural: "die Ergebnisse", meaning: "result", level: "B1" },
  { lemma: "Optimismus", article: "der", plural: null, meaning: "optimism", level: "C1" },
];

const ARTICLE_STYLES: Record<GermanArticle, string> = {
  der: "border-primary/40 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground",
  die: "border-stamp/50 bg-stamp/15 text-foreground hover:bg-stamp hover:text-stamp-foreground",
  das: "border-[#B85C38]/40 bg-[#B85C38]/10 text-[#9A4A30] dark:text-[#E89B7B] hover:bg-[#B85C38] hover:text-white",
};

const TABS: { id: LabTab; label: string; badge: string; icon: typeof FlaskConicalIcon }[] = [
  { id: "articles", label: "Der · Die · Das Trainer", badge: "Speed drill", icon: SparklesIcon },
  { id: "cases", label: "Cases & Declension", badge: "4 cases", icon: Table2Icon },
  {
    id: "verbs",
    label: "Verb Conjugator",
    badge: `${GERMAN_VERBS.length} verbs`,
    icon: BookOpenCheckIcon,
  },
  { id: "particles", label: "Modal Particles", badge: "Native tone", icon: MessageCircleHeartIcon },
  { id: "idioms", label: "False Friends & Idioms", badge: "24 traps", icon: AlertTriangleIcon },
];

export function GermanReferenceLab() {
  const [tab, setTab] = useState<LabTab>("articles");

  return (
    <>
      <StudioHeader
        icon={FlaskConicalIcon}
        title="German Reference & Drill Lab"
        description="Five high-impact German tools in one place: Der/Die/Das gender trainer, interactive case & adjective declension tables, verb conjugation & valency explorer, spoken modal particles, and false-friend traps."
      />

      {/* Tab navigation */}
      <div
        role="tablist"
        aria-label="German Reference Lab tools"
        className="mb-8 flex flex-wrap gap-2"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-card"
                  : "border-border bg-card text-foreground hover:border-primary/40",
              )}
            >
              <Icon className="size-4" aria-hidden />
              <span>{item.label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px]",
                  active ? "bg-white/15 text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {item.badge}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "articles" && <ArticleGenderTrainer />}
      {tab === "cases" && <CaseDeclensionExplorer />}
      {tab === "verbs" && <VerbConjugator />}
      {tab === "particles" && <ModalParticlesLab />}
      {tab === "idioms" && <FalseFriendsAndIdioms />}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Der · Die · Das Gender Speed Trainer + Suffix Rule Cheat Sheet          */
/* -------------------------------------------------------------------------- */

function ArticleGenderTrainer() {
  const [levelFilter, setLevelFilter] = useState<CefrLevel | "ALL">("ALL");
  const vocab = useVocabulary({
    part_of_speech: "noun",
    level: levelFilter === "ALL" ? undefined : levelFilter,
  });

  const nouns = useMemo<DrillNoun[]>(() => {
    const fromDb =
      vocab.data?.pages
        .flatMap((p) => p.items)
        .filter(
          (w): w is typeof w & { article: GermanArticle } =>
            w.article === "der" || w.article === "die" || w.article === "das",
        )
        .map((w) => ({
          lemma: w.lemma,
          article: w.article,
          plural: w.plural ?? null,
          meaning: w.translations.en ?? "",
          level: w.cefr_level,
        })) ?? [];
    if (fromDb.length > 0) return fromDb;
    return levelFilter === "ALL"
      ? [...FALLBACK_NOUNS]
      : FALLBACK_NOUNS.filter((n) => n.level === levelFilter);
  }, [vocab.data, levelFilter]);

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<GermanArticle | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [stats, setStats] = useState({ right: 0, total: 0 });
  const [showRules, setShowRules] = useState(false);

  const current = nouns[index % Math.max(nouns.length, 1)] ?? FALLBACK_NOUNS[0]!;
  const ruleHint = detectGenderRule(current.lemma, current.article);
  const isCorrect = picked === current.article;

  const nextWord = useCallback(() => {
    setPicked(null);
    setIndex((prev) => prev + 1);
  }, []);

  const choose = useCallback(
    (choice: GermanArticle) => {
      if (picked !== null) return;
      setPicked(choice);
      const ok = choice === current.article;
      setStats((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
      if (ok) {
        setStreak((st) => {
          const next = st + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
      } else {
        setStreak(0);
      }
    },
    [picked, current.article],
  );

  // Keyboard shortcuts: 1=der, 2=die, 3=das, Enter/Space=Next
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "1") choose("der");
      else if (e.key === "2") choose("die");
      else if (e.key === "3") choose("das");
      else if ((e.key === "Enter" || e.key === " ") && picked !== null) {
        e.preventDefault();
        nextWord();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, nextWord, picked]);

  const accuracy = stats.total > 0 ? Math.round((stats.right / stats.total) * 100) : 100;

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Active Speed-Drill Card */}
        <section className="flex flex-col justify-between rounded-3xl border bg-card p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter nouns by level">
              {(["ALL", "A1", "A2", "B1", "B2", "C1"] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevelFilter(lvl);
                    setIndex(0);
                    setPicked(null);
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    levelFilter === lvl
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {lvl === "ALL" ? "All A1–C1" : lvl}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1 rounded-full bg-stamp/20 px-2.5 py-1">
                <FlameIcon className="size-3.5 text-stamp-foreground" aria-hidden />
                Streak: {streak} (Best {bestStreak})
              </span>
              <span className="rounded-full bg-muted px-2.5 py-1">
                {stats.total > 0
                  ? `${accuracy}% (${stats.right}/${stats.total})`
                  : `${nouns.length} nouns loaded`}
              </span>
            </div>
          </div>

          {/* Noun Prompt */}
          <div className="my-8 text-center">
            <Badge variant="outline" className="mb-3">
              {current.level} · Noun
            </Badge>
            <p lang="de" className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
              {picked ? (
                <span>
                  <span className="text-primary">{current.article}</span> {current.lemma}
                </span>
              ) : (
                <span>___ {current.lemma}</span>
              )}
            </p>
            <p className="mt-2 text-base text-muted-foreground">{current.meaning}</p>
            {picked && current.plural && (
              <p lang="de" className="mt-1 text-sm text-muted-foreground">
                Plural: <span className="font-medium text-foreground">{current.plural}</span>
              </p>
            )}
          </div>

          {/* 3 Article Buttons */}
          <div className="grid grid-cols-3 gap-3">
            {(["der", "die", "das"] as const).map((art, i) => (
              <button
                key={art}
                type="button"
                disabled={picked !== null}
                onClick={() => choose(art)}
                className={cn(
                  "flex flex-col items-center justify-center rounded-2xl border-2 px-4 py-4 font-heading text-xl font-semibold transition-all",
                  picked === null
                    ? ARTICLE_STYLES[art]
                    : art === current.article
                      ? "border-primary bg-primary text-primary-foreground"
                      : picked === art
                        ? "border-destructive bg-destructive/15 text-destructive"
                        : "border-border bg-muted/40 text-muted-foreground opacity-60",
                )}
              >
                <span lang="de">{art}</span>
                <span className="mt-0.5 font-sans text-[11px] font-normal opacity-75">
                  {art === "der" ? "Masculine" : art === "die" ? "Feminine" : "Neuter"} · [{i + 1}]
                </span>
              </button>
            ))}
          </div>

          {/* Instant Feedback + Suffix Rule Insight */}
          <div className="mt-5 min-h-[76px]">
            {picked !== null ? (
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4",
                  isCorrect
                    ? "border-primary/30 bg-primary/5"
                    : "border-destructive/30 bg-destructive/5",
                )}
              >
                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    {isCorrect ? (
                      <>
                        <CheckCircle2Icon className="size-4 text-primary" aria-hidden />
                        Richtig!{" "}
                        <span lang="de">
                          {current.article} {current.lemma}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircleIcon className="size-4 text-destructive" aria-hidden />
                        Correct answer:{" "}
                        <span lang="de">
                          {current.article} {current.lemma}
                        </span>
                      </>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ruleHint ??
                      `Memorise the chunk "${current.article} ${current.lemma}" together with its plural.`}
                  </p>
                </div>
                <Button size="sm" className="rounded-full" onClick={nextWord}>
                  Next noun
                  <ArrowRightIcon className="ml-1.5 size-3.5" aria-hidden />
                </Button>
              </div>
            ) : (
              <p className="text-center text-xs text-muted-foreground">
                Tip: press <kbd className="rounded border px-1.5 py-0.5 font-mono">1</kbd> (der),{" "}
                <kbd className="rounded border px-1.5 py-0.5 font-mono">2</kbd> (die), or{" "}
                <kbd className="rounded border px-1.5 py-0.5 font-mono">3</kbd> (das) for rapid-fire
                drilling.
              </p>
            )}
          </div>
        </section>

        {/* High-Accuracy Suffix Pattern Guide */}
        <aside className="rounded-3xl border bg-card p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-xl font-semibold">Gender Suffix Hacks</h2>
              <p className="text-xs text-muted-foreground">
                Spot the ending to know der / die / das with 90–100% accuracy.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRules((v) => !v)}
              className="text-xs"
            >
              {showRules ? "Show top 8" : "Show all 16"}
            </Button>
          </div>
          <ul className="space-y-2">
            {(showRules ? GENDER_SUFFIX_RULES : GENDER_SUFFIX_RULES.slice(0, 8)).map((r) => (
              <li key={r.suffix} className="rounded-xl border bg-background/70 px-3 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-foreground">{r.suffix}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={r.article === "der" ? "default" : "outline"}
                      className="text-[11px]"
                    >
                      {r.article}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{r.accuracy}</span>
                  </div>
                </div>
                <p lang="de" className="mt-1 text-muted-foreground">
                  {r.examples.join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive Case & Adjective Declension Matrix                          */
/* -------------------------------------------------------------------------- */

function CaseDeclensionExplorer() {
  const [mode, setMode] = useState<DeclensionMode>("definite");
  const [activeCase, setActiveCase] = useState<GermanCase>("Akkusativ");
  const rows = DECLENSION_TABLES[mode];
  const selected = rows.find((r) => r.caseName === activeCase) ?? rows[0]!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-card p-6 shadow-card">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-semibold">
            Interactive Case &amp; Adjective Declension Chart
          </h2>
          <p className="text-sm text-muted-foreground">
            Switch between Definite (weak), Indefinite (mixed), and Zero-article (strong) endings,
            then click any case row or preposition trigger to see endings highlighted live.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Declension article type">
          {(
            [
              { id: "definite", label: "der / die / das (Weak)" },
              { id: "indefinite", label: "ein / kein / mein (Mixed)" },
              { id: "strong", label: "No article (Strong)" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                mode === m.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive interactive declension table */}
      <div className="overflow-x-auto rounded-3xl border bg-card shadow-card">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-5 py-3.5">Case &amp; Question</th>
              <th className="px-4 py-3.5">Masculine (der)</th>
              <th className="px-4 py-3.5">Feminine (die)</th>
              <th className="px-4 py-3.5">Neuter (das)</th>
              <th className="px-4 py-3.5">Plural (die)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => {
              const active = row.caseName === activeCase;
              return (
                <tr
                  key={row.caseName}
                  onClick={() => setActiveCase(row.caseName)}
                  className={cn(
                    "cursor-pointer transition-colors",
                    active ? "bg-primary/8" : "hover:bg-muted/30",
                  )}
                >
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setActiveCase(row.caseName)}
                      className="text-left"
                    >
                      <span className="block font-heading text-base font-semibold text-foreground">
                        {row.caseName}
                      </span>
                      <span className="text-xs text-muted-foreground">{row.question}</span>
                    </button>
                  </td>
                  {[row.masculine, row.feminine, row.neuter, row.plural].map((cell, idx) => (
                    <td key={idx} lang="de" className="px-4 py-4 font-medium">
                      <span className="text-muted-foreground">{cell.article} </span>
                      <span>{cell.adjective}</span>
                      <span className="rounded bg-stamp/35 px-1 font-bold text-foreground">
                        -{cell.ending}
                      </span>{" "}
                      <span>{cell.noun}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live Case Inspector + Preposition Triggers */}
      <div className="grid gap-4 rounded-3xl border bg-card p-6 shadow-card md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge>{selected.caseName}</Badge>
            <span className="text-xs font-medium text-muted-foreground">{selected.role}</span>
          </div>
          <p lang="de" className="font-heading text-xl font-semibold">
            „{selected.exampleDe}“
          </p>
          <p className="text-sm text-muted-foreground">{selected.exampleEn}</p>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Prepositions governing {selected.caseName}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {selected.prepositions.map((prep) => (
              <span
                key={prep}
                lang="de"
                className="rounded-full border bg-background px-3 py-1 text-xs font-medium"
              >
                {prep}
              </span>
            ))}
          </div>
          <p className="pt-1 text-xs text-muted-foreground">
            Two-way prepositions (
            <span lang="de">in, an, auf, unter, über, vor, hinter, neben, zwischen</span>):{" "}
            <strong>Wohin?</strong> → Akkusativ · <strong>Wo?</strong> → Dativ.
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Verb Conjugation & Valency Explorer (Verbformen style)                  */
/* -------------------------------------------------------------------------- */

const PRONOUNS = ["ich", "du", "er / sie / es", "wir", "ihr", "sie / Sie"] as const;

function VerbConjugator() {
  const [search, setSearch] = useState("");
  const [auxFilter, setAuxFilter] = useState<"all" | "haben" | "sein">("all");
  const [selectedVerb, setSelectedVerb] = useState<VerbEntry>(GERMAN_VERBS[9]!); // sprechen

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GERMAN_VERBS.filter((v) => {
      if (auxFilter !== "all" && v.auxiliary !== auxFilter) return false;
      if (!q) return true;
      return (
        v.infinitive.toLowerCase().includes(q) ||
        v.english.toLowerCase().includes(q) ||
        v.pattern.toLowerCase().includes(q) ||
        v.valency.toLowerCase().includes(q)
      );
    });
  }, [search, auxFilter]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
      {/* Searchable Verb List */}
      <div className="flex flex-col gap-3 rounded-3xl border bg-card p-5 shadow-card">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search verb, meaning, or pattern (e.g. fahren, modal, e → i)…"
            aria-label="Search German verbs"
            className="pl-9"
          />
        </div>
        <div className="flex gap-1.5">
          {(["all", "haben", "sein"] as const).map((aux) => (
            <button
              key={aux}
              type="button"
              onClick={() => setAuxFilter(aux)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                auxFilter === aux
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {aux === "all" ? `All (${GERMAN_VERBS.length})` : `Perfekt: ${aux}`}
            </button>
          ))}
        </div>

        <ul className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
          {filtered.map((verb) => {
            const active = verb.infinitive === selectedVerb.infinitive;
            return (
              <li key={verb.infinitive}>
                <button
                  type="button"
                  onClick={() => setSelectedVerb(verb)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/10"
                      : "border-transparent bg-background/60 hover:border-border",
                  )}
                >
                  <div>
                    <span lang="de" className="block font-heading text-base font-semibold">
                      {verb.infinitive}
                    </span>
                    <span className="text-xs text-muted-foreground">{verb.english}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">
                      {verb.level}
                    </span>
                    <span className="rounded-full bg-stamp/25 px-2 py-0.5 text-[10px] font-medium">
                      {verb.auxiliary}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Full Conjugation & Valency Card */}
      <div className="space-y-5 rounded-3xl border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 lang="de" className="font-heading text-3xl font-semibold">
                {selectedVerb.infinitive}
              </h2>
              <Badge>{selectedVerb.level}</Badge>
              <Badge variant="outline">{selectedVerb.pattern}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{selectedVerb.english}</p>
          </div>
          <div className="rounded-2xl border bg-background/80 px-3.5 py-2 text-right text-xs">
            <span className="block text-muted-foreground">Case / Valency</span>
            <span lang="de" className="font-semibold text-foreground">
              {selectedVerb.valency}
            </span>
          </div>
        </div>

        {/* Principal Parts (Stammformen) */}
        <div className="grid gap-2.5 sm:grid-cols-4">
          {[
            { label: "Präteritum (er/sie)", value: selectedVerb.praeteritum },
            { label: `Perfekt (${selectedVerb.auxiliary})`, value: selectedVerb.perfekt },
            { label: "Konjunktiv II", value: selectedVerb.konjunktiv2 },
            { label: "Imperativ", value: selectedVerb.imperativ },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border bg-background/70 p-3">
              <span className="block text-[11px] text-muted-foreground">{item.label}</span>
              <span lang="de" className="mt-0.5 block font-heading text-base font-semibold">
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {/* 6-person Präsens Table */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Präsens (Present Tense — Stem Changes Highlighted)
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {PRONOUNS.map((pronoun, idx) => {
              const form = selectedVerb.praesens[idx]!;
              const stemShift = idx === 1 || idx === 2;
              return (
                <div
                  key={pronoun}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm",
                    stemShift ? "border-stamp/50 bg-stamp/12" : "bg-background/70",
                  )}
                >
                  <span lang="de" className="text-muted-foreground">
                    {pronoun}
                  </span>
                  <span lang="de" className="font-heading text-base font-semibold">
                    {form}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Authentic German Example + AI Tutor Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/40 p-4">
          <div>
            <p lang="de" className="font-medium text-foreground">
              „{selectedVerb.exampleDe}“
            </p>
            <p className="text-xs text-muted-foreground">{selectedVerb.exampleEn}</p>
          </div>
          <Button asChild size="sm" variant="outline" className="rounded-full">
            <Link href="/tutor/ask?tool=sentence">Build sentences with AI Tutor →</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Spoken Modal Particles Tone Lab (Seedlang / Easy German style)          */
/* -------------------------------------------------------------------------- */

function ModalParticlesLab() {
  const [withParticle, setWithParticle] = useState(true);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-card p-6 shadow-card">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-semibold">
            Modal Particles (<span lang="de">Modalpartikeln</span>) Tone Lab
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Native speakers rarely translate these directly, yet they transform blunt textbook
            German into warm, natural everyday conversation. Flip the switch to hear the tone
            difference.
          </p>
        </div>
        <Button
          type="button"
          variant={withParticle ? "default" : "outline"}
          className="rounded-full"
          onClick={() => setWithParticle((v) => !v)}
        >
          <RefreshCwIcon className="mr-2 size-4" aria-hidden />
          {withParticle ? "Showing: Natural Native German" : "Showing: Bare Textbook German"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {MODAL_PARTICLES.map((item) => (
          <article
            key={item.particle}
            className="flex flex-col justify-between gap-3 rounded-3xl border bg-card p-5 shadow-card"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    lang="de"
                    className="rounded-full bg-primary px-3 py-0.5 font-heading text-base font-semibold text-primary-foreground"
                  >
                    {item.particle}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">{item.vibe}</span>
                </div>
                <Badge variant="outline">{item.level}</Badge>
              </div>

              <div
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  withParticle ? "border-stamp/50 bg-stamp/12" : "border-border bg-muted/40",
                )}
              >
                <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {withParticle ? "With modal particle (native)" : "Without particle (bare)"}
                </span>
                <p lang="de" className="mt-1 font-heading text-lg font-semibold">
                  „{withParticle ? item.withParticleDe : item.bareDe}“
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {withParticle ? item.withParticleEn : item.bareEn}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{item.tip}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. False Friends & Everyday German Idioms                                  */
/* -------------------------------------------------------------------------- */

function FalseFriendsAndIdioms() {
  const [view, setView] = useState<"false-friends" | "idioms">("false-friends");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const friends = FALSE_FRIENDS.filter(
    (f) =>
      !needle ||
      f.german.toLowerCase().includes(needle) ||
      f.looksLike.toLowerCase().includes(needle) ||
      f.actualMeaning.toLowerCase().includes(needle),
  );
  const idioms = GERMAN_IDIOMS.filter(
    (i) =>
      !needle || i.idiom.toLowerCase().includes(needle) || i.meaning.toLowerCase().includes(needle),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={view === "false-friends" ? "default" : "outline"}
            className="rounded-full"
            onClick={() => setView("false-friends")}
          >
            False Friends ({FALSE_FRIENDS.length})
          </Button>
          <Button
            size="sm"
            variant={view === "idioms" ? "default" : "outline"}
            className="rounded-full"
            onClick={() => setView("idioms")}
          >
            Everyday Idioms ({GERMAN_IDIOMS.length})
          </Button>
        </div>
        <div className="relative w-full sm:w-72">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter traps or idioms…"
            aria-label="Filter false friends and idioms"
            className="pl-9"
          />
        </div>
      </div>

      {view === "false-friends" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {friends.map((item) => (
            <article
              key={item.german}
              className="flex flex-col justify-between gap-3 rounded-3xl border bg-card p-5 shadow-card"
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 lang="de" className="font-heading text-xl font-semibold">
                    {item.german}
                  </h3>
                  <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-medium text-destructive">
                    ≠ {item.looksLike}
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  Actually means: <span className="text-primary">{item.actualMeaning}</span>
                </p>
                <p lang="de" className="text-xs text-muted-foreground">
                  Use instead: <strong>{item.realGermanForTrap}</strong>
                </p>
              </div>
              <div className="rounded-xl bg-muted/40 p-3 text-xs">
                <p lang="de" className="font-medium">
                  „{item.exampleDe}“
                </p>
                <p className="mt-0.5 text-muted-foreground">{item.exampleEn}</p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {idioms.map((item) => (
            <article
              key={item.idiom}
              className="flex flex-col justify-between gap-3 rounded-3xl border bg-card p-5 shadow-card"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 lang="de" className="font-heading text-lg font-semibold">
                    {item.idiom}
                  </h3>
                  <Badge variant="outline">{item.level}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Literally: <em>“{item.literal}”</em>
                </p>
                <p className="text-sm font-medium text-primary">{item.meaning}</p>
              </div>
              <p lang="de" className="rounded-xl bg-muted/40 p-3 text-xs">
                „{item.exampleDe}“
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
