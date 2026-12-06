"use client";

import { formatDate } from "@deutschai/domain";
import { ShuffleIcon, UsersIcon } from "lucide-react";

import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  useJoinLeaderboard,
  useLeaderboard,
  useLeaveLeaderboard,
  useRenameOnLeaderboard,
  type Leaderboard,
} from "@/lib/api/gamification";
import { cn } from "@/lib/utils";

/**
 * The weekly leaderboard (animation stage 6): off until the learner joins. Until then it says
 * what joining means; afterwards it shows their league by pseudonym, with a new name and
 * leaving one tap away.
 */
export function LeaderboardCard() {
  const board = useLeaderboard();
  const join = useJoinLeaderboard();
  const rename = useRenameOnLeaderboard();
  const leave = useLeaveLeaderboard();
  const busy = join.isPending || rename.isPending || leave.isPending;
  const failed = join.error ?? rename.error ?? leave.error;

  return (
    <section
      aria-labelledby="board-title"
      className="rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="board-title" className="text-2xl font-semibold">
            Weekly leaderboard
          </h2>
          {board.data?.joined && (
            <p className="mt-1 text-sm text-muted-foreground">
              {board.data.league} league, {formatDate(board.data.week_start)} to{" "}
              {formatDate(board.data.week_end)}. Each day counts for up to {board.data.daily_cap}{" "}
              XP.
            </p>
          )}
        </div>
        <UsersIcon className="size-6 text-muted-foreground max-sm:hidden" aria-hidden />
      </div>

      {board.isPending ? (
        <Skeleton className="mt-4 h-40 rounded-xl" />
      ) : board.isError ? (
        <ErrorState className="mt-4" error={board.error} onRetry={() => void board.refetch()} />
      ) : !board.data.joined ? (
        <div className="mt-4 space-y-3">
          <p className="max-w-prose text-sm">
            Compare this week&apos;s XP with learners at your level. It&apos;s off unless you join.
          </p>
          <ul className="max-w-prose list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              You appear under a made-up German name, such as <span lang="de">Mutige Eule 27</span>,
              never your own.
            </li>
            <li>Only your rank and this week&apos;s XP are shown.</li>
            <li>You can leave at any time, and your place is removed.</li>
          </ul>
          <Button onClick={() => join.mutate()} disabled={busy}>
            Join the weekly leaderboard
          </Button>
        </div>
      ) : (
        <Joined
          board={board.data}
          busy={busy}
          onRename={() => rename.mutate()}
          onLeave={() => leave.mutate()}
        />
      )}
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          That didn&apos;t work. Try again in a moment.
        </p>
      )}
    </section>
  );
}

function Joined({
  board,
  busy,
  onRename,
  onLeave,
}: {
  board: Leaderboard;
  busy: boolean;
  onRename: () => void;
  onLeave: () => void;
}) {
  const youShown = board.entries.some((e) => e.you);
  return (
    <div className="mt-4 space-y-4">
      <p className="text-sm">
        You&apos;re{" "}
        <span lang="de" className="font-semibold">
          {board.alias}
        </span>
        {board.you ? `, in place ${board.you.rank} with ${board.you.xp} XP this week.` : "."}
      </p>
      <ol className="divide-y rounded-xl border" aria-label={`${board.league} league this week`}>
        {board.entries.map((entry) => (
          <li
            key={entry.alias}
            className={cn(
              "flex items-center gap-3 px-3 py-2 text-sm",
              entry.you && "bg-stamp/15 font-medium",
            )}
          >
            <span className="w-6 text-right font-heading font-semibold tabular-nums text-muted-foreground">
              {entry.rank}
            </span>
            <span lang="de" className="min-w-0 flex-1 truncate">
              {entry.alias}
              {entry.you && <span className="ml-1 text-muted-foreground">(you)</span>}
            </span>
            <span className="tabular-nums">{entry.xp.toLocaleString("en")} XP</span>
          </li>
        ))}
        {!youShown && board.you && (
          <li className="flex items-center gap-3 bg-stamp/15 px-3 py-2 text-sm font-medium">
            <span className="w-6 text-right font-heading font-semibold tabular-nums">
              {board.you.rank}
            </span>
            <span lang="de" className="min-w-0 flex-1 truncate">
              {board.you.alias} <span className="text-muted-foreground">(you)</span>
            </span>
            <span className="tabular-nums">{board.you.xp.toLocaleString("en")} XP</span>
          </li>
        )}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onRename} disabled={busy}>
          <ShuffleIcon aria-hidden />
          New name
        </Button>
        <Button variant="ghost" size="sm" onClick={onLeave} disabled={busy}>
          Leave the leaderboard
        </Button>
      </div>
    </div>
  );
}
