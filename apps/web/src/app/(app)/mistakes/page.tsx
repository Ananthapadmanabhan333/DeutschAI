"use client";

import { CheckIcon, ListRestartIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { Label } from "@deutschai/ui/label";
import {
  useMistakeSummary,
  useMistakes,
  useResolveMistake,
  type Mistake,
  type MistakeCategory,
} from "@/lib/api/queries";
import { formatRelative, mistakeCategoryLabels } from "@deutschai/domain";
import { cn } from "@/lib/utils";

export default function MistakesPage() {
  return (
    <>
      <PageHeader
        title="Mistakes"
        description="Wrong answers from your exercises, grouped by type. Mark one as reviewed once you understand it."
      />
      <Suspense fallback={<ListSkeleton label="Loading mistakes" />}>
        <MistakesView />
      </Suspense>
    </>
  );
}

function MistakesView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const category = (params.get("category") as MistakeCategory | null) ?? undefined;
  const [includeReviewed, setIncludeReviewed] = useState(false);
  const summary = useMistakeSummary();
  const mistakes = useMistakes({ category, unresolved: includeReviewed ? undefined : true });
  const items = mistakes.data?.pages.flatMap((page) => page.items) ?? [];

  const choose = (next?: MistakeCategory) =>
    router.replace(next ? `${pathname}?category=${next}` : pathname, { scroll: false });

  return (
    <div className="space-y-6">
      {summary.data && summary.data.length > 0 && (
        <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
          <FilterChip active={!category} onClick={() => choose()}>
            All types
          </FilterChip>
          {[...summary.data]
            // A stable order, so chips don't jump around when counts change.
            .sort((a, b) => a.category.localeCompare(b.category))
            .map((item) => (
              <FilterChip
                key={item.category}
                active={category === item.category}
                onClick={() => choose(item.category)}
              >
                {mistakeCategoryLabels[item.category] ?? item.category}
                <span className="text-muted-foreground">{item.unresolved}</span>
              </FilterChip>
            ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <Checkbox
          id="include-reviewed"
          checked={includeReviewed}
          onCheckedChange={(v) => setIncludeReviewed(v === true)}
        />
        <Label htmlFor="include-reviewed">Include reviewed mistakes</Label>
      </div>

      {mistakes.isPending ? (
        <ListSkeleton label="Loading mistakes" />
      ) : mistakes.isError ? (
        <ErrorState
          error={mistakes.error}
          onRetry={() => void mistakes.refetch()}
          retrying={mistakes.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ListRestartIcon}
          title={
            category
              ? `No ${mistakeCategoryLabels[category]?.toLowerCase()} mistakes to review`
              : "No mistakes to review"
          }
          description="When you get an answer wrong in an exercise, it appears here with the correct answer."
          action={
            category ? (
              <Button variant="outline" size="sm" onClick={() => choose()}>
                Show all types
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-lg border bg-card">
            {items.map((mistake) => (
              <MistakeRow key={mistake.id} mistake={mistake} />
            ))}
          </ul>
          {mistakes.hasNextPage && (
            <Button
              variant="outline"
              onClick={() => void mistakes.fetchNextPage()}
              disabled={mistakes.isFetchingNextPage}
            >
              {mistakes.isFetchingNextPage && <Spinner label="Loading more" />}
              Load more
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border bg-card px-3.5 text-sm font-medium hover:bg-accent",
        active && "border-primary bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </button>
  );
}

function MistakeRow({ mistake }: { mistake: Mistake }) {
  const resolve = useResolveMistake();
  return (
    <li className="flex flex-wrap items-start gap-4 px-4 py-4 sm:px-5">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-medium text-muted-foreground">
          {mistakeCategoryLabels[mistake.category] ?? mistake.category}
          <span className="sr-only">,</span>{" "}
          <span className="font-normal">{formatRelative(mistake.occurred_at)}</span>
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-base">
          <dt className="text-muted-foreground">You wrote</dt>
          <dd lang="de" className="text-destructive line-through decoration-1">
            {mistake.learner_text || "No answer"}
          </dd>
          <dt className="text-muted-foreground">Correct</dt>
          <dd lang="de" className="font-medium">
            {mistake.expected_text || "See the exercise"}
          </dd>
        </dl>
      </div>
      {mistake.resolved_at ? (
        <span className="inline-flex items-center gap-1.5 text-sm text-success">
          <CheckIcon className="size-4" aria-hidden />
          Reviewed
        </span>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={resolve.isPending}
          onClick={() =>
            resolve.mutate(mistake.id, {
              onSuccess: () => toast.success("Marked as reviewed"),
              onError: (e) => toast.error(errorMessage(e)),
            })
          }
        >
          {resolve.isPending ? <Spinner label="Saving" /> : <CheckIcon aria-hidden />}
          Mark as reviewed
        </Button>
      )}
    </li>
  );
}
