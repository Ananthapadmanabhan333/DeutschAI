"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BookOpenIcon,
  LanguagesIcon,
  ScrollTextIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@deutschai/ui/dialog";
import { Kbd } from "@deutschai/ui/kbd";
import { Spinner } from "@deutschai/ui/spinner";
import { useMounted } from "@deutschai/ui/theme-toggle";
import { browserApi, unwrap } from "@/lib/api/client";
import { useCourses, useGrammarTopics } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import { moreNavItems, navItems } from "./nav-items";

interface Result {
  id: string;
  group: "Pages" | "Courses" | "Grammar" | "Words";
  title: string;
  detail?: string;
  href: string;
  icon: LucideIcon;
}

/** Case- and umlaut-insensitive matching: "uber" finds "Über", "strasse" finds "Straße". */
export function fold(text: string) {
  return text.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const PAGES = [
  ...navItems,
  ...moreNavItems,
  {
    href: "/notifications",
    label: "Notifications",
    icon: SearchIcon,
    keywords: "alerts reminders",
  },
];

function useWordResults(q: string) {
  return useQuery({
    queryKey: ["search", "vocabulary", q],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/vocabulary", { params: { query: { q, limit: 6 } } })),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });
}

/**
 * Search across DeutschAI: pages, courses, grammar topics and words. Opens with the search
 * field in the top bar, Ctrl+K (⌘K on a Mac) or "/". Arrow keys move, Enter opens.
 */
export function AppSearch() {
  const [open, setOpen] = useState(false);
  // Shown after hydration only, since the server can't know the visitor's keyboard.
  const mac = useMounted() && /Mac|iPhone|iPad/.test(navigator.platform);

  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex size-10 items-center justify-center gap-2.5 rounded-full border bg-card text-left text-sm text-muted-foreground shadow-[0_1px_2px_rgb(16_43_35/0.05)] transition-colors hover:border-input/60 sm:h-10 sm:w-full sm:max-w-md sm:justify-start sm:px-4"
        aria-label="Search DeutschAI"
        aria-haspopup="dialog"
      >
        <SearchIcon className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 truncate sm:block">Search lessons, grammar and words</span>
        <Kbd className="hidden sm:inline-flex">{mac ? "⌘ K" : "Ctrl K"}</Kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">Search DeutschAI</DialogTitle>
          <DialogDescription className="sr-only">
            Type to find a page, course, grammar topic or word. Use the arrow keys to choose and
            Enter to open.
          </DialogDescription>
          {open && <SearchPanel onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function SearchPanel({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const q = useDeferredValue(text.trim());
  const needle = fold(q);
  const courses = useCourses(undefined, 50);
  const grammar = useGrammarTopics();
  const words = useWordResults(q);

  const results = useMemo<Result[]>(() => {
    const matches = (...fields: (string | undefined)[]) =>
      !needle || fields.some((f) => f && fold(f).includes(needle));
    const pages: Result[] = PAGES.filter((p) => matches(p.label, p.keywords)).map((p) => ({
      id: `page:${p.href}`,
      group: "Pages",
      title: p.label,
      href: p.href,
      icon: p.icon,
    }));
    if (!needle) return pages.slice(0, 8);
    const courseHits: Result[] = (courses.data?.items ?? [])
      .filter((c) => matches(c.title, c.cefr_level))
      .slice(0, 4)
      .map((c) => ({
        id: `course:${c.id}`,
        group: "Courses",
        title: c.title,
        detail: c.cefr_level,
        href: `/courses/${c.id}`,
        icon: BookOpenIcon,
      }));
    const grammarHits: Result[] = (grammar.data?.items ?? [])
      .filter((g) => matches(g.title, g.slug))
      .slice(0, 5)
      .map((g) => ({
        id: `grammar:${g.id}`,
        group: "Grammar",
        title: g.title,
        detail: g.cefr_level,
        href: `/grammar/${g.id}`,
        icon: ScrollTextIcon,
      }));
    const wordHits: Result[] = (words.data?.items ?? []).map((w) => ({
      id: `word:${w.id}`,
      group: "Words",
      title: [w.article, w.lemma].filter(Boolean).join(" "),
      detail: Object.values(w.translations ?? {})[0] as string | undefined,
      href: `/vocabulary?q=${encodeURIComponent(w.lemma)}`,
      icon: LanguagesIcon,
    }));
    return [...pages.slice(0, 5), ...courseHits, ...grammarHits, ...wordHits];
  }, [needle, courses.data, grammar.data, words.data]);

  const active = Math.min(cursor, Math.max(results.length - 1, 0));
  const searchingWords = q.length >= 2 && words.isFetching;

  function open(result: Result | undefined) {
    if (!result) return;
    onDone();
    router.push(result.href);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      open(results[active]);
    }
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-3 border-b px-4">
        <SearchIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-label="Search DeutschAI"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setCursor(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search lessons, grammar and words"
          className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        {searchingWords && <Spinner label="Searching words" />}
        <Kbd>Esc</Kbd>
      </div>
      <ul
        id={listId}
        role="listbox"
        aria-label="Results"
        className="max-h-[min(60vh,28rem)] overflow-x-hidden overflow-y-auto p-2"
      >
        {results.length === 0 && !searchingWords && (
          <li className="px-3 py-8 text-center text-sm text-muted-foreground" role="presentation">
            Nothing matches &ldquo;{q}&rdquo;. Try the German word or its meaning.
          </li>
        )}
        {results.map((r, i) => {
          const heading = r.group !== results[i - 1]?.group ? r.group : null;
          const Icon = r.icon;
          return (
            <li key={r.id} role="presentation">
              {heading && (
                <div
                  className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground"
                  role="presentation"
                >
                  {heading}
                </div>
              )}
              <div
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setCursor(i)}
                onClick={() => open(r)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm",
                  i === active && "bg-secondary text-secondary-foreground",
                )}
              >
                <Icon className="size-4 shrink-0 opacity-70" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                {r.detail && (
                  <span className="truncate text-xs text-muted-foreground">{r.detail}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
