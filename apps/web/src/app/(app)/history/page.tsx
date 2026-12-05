"use client";

import { formatDate, formatRelative } from "@deutschai/domain";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { HistoryIcon } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell/page-header";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { useHistory, useMotivation } from "@/lib/api/queries";

export default function HistoryPage() {
  const history = useHistory(30);
  const motivation = useMotivation();
  return (
    <>
      <PageHeader
        title="Learning history"
        description="What you did in the last 30 days, day by day."
      />
      {history.isPending ? (
        <ListSkeleton rows={4} label="Loading your history" />
      ) : history.isError ? (
        <ErrorState
          error={history.error}
          onRetry={() => void history.refetch()}
          retrying={history.isFetching}
        />
      ) : (
        <>
          <dl className="mb-10 grid max-w-xl grid-cols-3 gap-3">
            {[
              ["Day streak", motivation.data?.streak.current ?? "–"],
              ["Lessons completed", history.data.lessons_completed_total],
              ["Cards reviewed", history.data.cards_reviewed_total],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-card px-4 py-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-heading text-3xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {history.data.days.length === 0 ? (
            <EmptyState
              icon={HistoryIcon}
              title="No activity in the last 30 days"
              description="Lessons, quizzes and reviews you finish appear here."
            />
          ) : (
            <div className="grid gap-10 lg:grid-cols-2">
              <section aria-labelledby="days-title">
                <h2 id="days-title" className="mb-3 text-lg font-semibold">
                  By day
                </h2>
                <table className="w-full overflow-hidden rounded-lg border bg-card text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr className="border-b">
                      <th scope="col" className="px-4 py-2 font-medium">
                        Day
                      </th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">
                        Lessons
                      </th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">
                        Quizzes
                      </th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">
                        Cards
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {history.data.days.map((day) => (
                      <tr key={day.date}>
                        <th scope="row" className="px-4 py-2 text-left font-medium">
                          {formatDate(day.date)}
                        </th>
                        <td className="px-2 py-2 text-right">{day.lessons_completed}</td>
                        <td className="px-2 py-2 text-right">{day.exercises_submitted}</td>
                        <td className="px-4 py-2 text-right">{day.cards_reviewed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <section aria-labelledby="events-title">
                <h2 id="events-title" className="mb-3 text-lg font-semibold">
                  Recent
                </h2>
                <ul className="divide-y rounded-lg border bg-card">
                  {history.data.events.map((event) => (
                    <li key={`${event.type}-${event.at}`} className="px-4 py-3">
                      <p className="font-medium">
                        {event.type === "lesson_completed" && event.lesson_id ? (
                          <Link
                            href={`/lessons/${event.lesson_id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            Completed: {event.title}
                          </Link>
                        ) : (
                          <>
                            {event.title}: {Math.round(Number(event.score_percent ?? 0))}%
                            {event.passed === true
                              ? ", passed"
                              : event.passed === false
                                ? ", not passed"
                                : ""}
                          </>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">{formatRelative(event.at)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </>
      )}
    </>
  );
}
